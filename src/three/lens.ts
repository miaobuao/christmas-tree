import {
  DepthTexture,
  Mesh,
  Matrix4,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three'

const vertexShader = `
  varying vec2 coord;
  void main(){
    coord=uv;
    gl_Position=vec4(position.xy,0.,1.);
  }
`

// Extract a soft, low-resolution light field. Keep the threshold above
// snow in shade, so the lamps glow without bleaching the entire scene.
const diffuse = `
  uniform sampler2D frame;
  uniform vec2 stepSize;
  varying vec2 coord;
  vec3 light(vec2 uv){
    vec3 c=texture2D(frame,uv).rgb;
    return c*c*smoothstep(.52,.96,dot(c,vec3(.42,.45,.13)));
  }
  void main(){
    vec2 d=stepSize;
    vec3 c=light(coord)*2.;
    c+=light(coord+d)+light(coord-d);
    d.x=-d.x;
    c+=light(coord+d)+light(coord-d);
    gl_FragColor=vec4(c/6.,1.);
  }
`
const lens = `
  uniform sampler2D frame,depth,lights;
  uniform vec2 planes, stepSize;
  uniform float aperture,macroFocus,daylight;
  uniform mat4 unproject;
  varying vec2 coord;
  vec3 halation(vec2 uv){
    vec2 d=stepSize*8.;
    vec3 c=texture2D(lights,uv).rgb*3.;
    c+=texture2D(lights,uv+vec2(d.x,0.)).rgb+texture2D(lights,uv-vec2(d.x,0.)).rgb;
    c+=texture2D(lights,uv+vec2(0.,d.y)).rgb+texture2D(lights,uv-vec2(0.,d.y)).rgb;
    c+=texture2D(lights,uv+d).rgb+texture2D(lights,uv-d).rgb;
    d.x=-d.x;
    c+=texture2D(lights,uv+d).rgb+texture2D(lights,uv-d).rgb;
    return c/11.;
  }
  void main(){
    float z=texture2D(depth,coord).r;
    float distance=planes.x*planes.y / (planes.y-z*(planes.y-planes.x));
    // Focus spans the whole tree. Soften the foreground rail and distant
    // buildings, protecting the star field and the silhouettes of needles.
    float circle=1.7*(1.-smoothstep(6.,12.,distance))+1.72*smoothstep(18.,41.,distance);
    if(macroFocus>0. && z<.99999) {
      // Keep the outer ring of ornaments sharp, soften the large needles
      // behind it when the camera is looking into a tiny patch of the tree.
      vec4 world=unproject*vec4(vec3(coord,z)*2.-1.,1.);
      vec3 p=world.xyz/world.w;
      float layer=length(p.xz)-(.12+.421*(7.53-p.y));
      circle+=macroFocus*(1.-smoothstep(.12,.29,layer));
    }
    if(z>=.99999)circle=.14;
    vec3 c=texture2D(frame,coord).rgb;
    if(circle>.18){
      vec2 delta=stepSize*aperture*circle;
      vec3 sum=c;
      float weight=1.;
      for(int i=0;i<12;i++){
        float a=float(i)*2.39996;
        vec2 samplePoint=coord+delta*sqrt((float(i)+.5)/12.)*vec2(cos(a),sin(a));
        vec3 v=texture2D(frame,samplePoint).rgb;
        float w=.7+dot(v,v);
        sum+=v*w;
        weight+=w;
      }
      c=sum/weight;
    }
    vec3 glow=halation(coord);
    c+=glow*(1.-c*.86)*vec3(.48,.385,.31)*(1.-daylight*.86);
    c=mix(c, c*c*(3.-2.*c),vec3(.22,.17,.13));
    c*=vec3(1.024,1.,.985);
    vec2 centre=coord-.5;
    c*=1.-.26*dot(centre,centre);
    gl_FragColor=vec4(c,1.);
  }
`

export function optics(renderer: WebGLRenderer, camera: PerspectiveCamera) {
  const depth = new DepthTexture(1, 1)
  const frame = new WebGLRenderTarget(1, 1, { depthTexture: depth, samples: devicePixelRatio > 1.35 ? 0 : 2 })
  const lights = new WebGLRenderTarget(1, 1, { depthBuffer: false })
  const stepSize = new Vector2()
  const day = { value: 0 }
  const aperture = { value: 1 }
  const unproject = { value: new Matrix4() }
  const macroFocus = { value: 0 }
  const common = { frame: { value: frame.texture }, stepSize: { value: stepSize } }
  const blur = new ShaderMaterial({ vertexShader, fragmentShader: diffuse, uniforms: common })
  const finish = new ShaderMaterial({
    vertexShader,
    fragmentShader: lens,
    uniforms: {
      ...common,
      depth: { value: depth },
      lights: { value: lights.texture },
      daylight: day,
      aperture,
      unproject,
      macroFocus,
      planes: { value: new Vector2(camera.near, camera.far) },
    },
  })
  const view = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const stage = new Scene()
  const screen = new Mesh(new PlaneGeometry(2, 2), blur)
  stage.add(screen)
  function resize(w: number, h: number) {
    frame.setSize(w, h)
    lights.setSize(Math.ceil(w / 5), Math.ceil(h / 5))
    stepSize.set(1 / w, 1 / h)
    aperture.value = Math.max(1.25, Math.min(w, h) * 0.0027)
  }
  function render(scene: Scene) {
    macroFocus.value = Math.min(3.5, Math.max(0, (camera.projectionMatrix.elements[5] - 45) * 0.032))
    if (macroFocus.value > 0)
      unproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
    renderer.setRenderTarget(frame)
    renderer.render(scene, camera)
    renderer.setRenderTarget(lights)
    screen.material = blur
    renderer.render(stage, view)
    renderer.setRenderTarget(null)
    screen.material = finish
    renderer.render(stage, view)
  }
  return { resize, render, day }
}
