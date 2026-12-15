import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial } from 'three'
import { V, random, turn, type Bulb } from './geometry'

// Photographic halation, dust, foreground snow and highlights share one point
// stream. Depth testing keeps lights on the far side of the fir occluded.
export function glows(lights: Bulb[]) {
  const positions: number[] = [],
    colors: number[] = [],
    params: number[] = []
  for (const { p, color, size, type, phase } of lights) {
    positions.push(p.x, p.y, p.z)
    colors.push(((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255)
    params.push(size, type, phase)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('hue', new Float32BufferAttribute(colors, 3))
  geo.setAttribute('settings', new Float32BufferAttribute(params, 3))
  const pts = new Points(
    geo,
    new ShaderMaterial({
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      uniforms: {
        daylight: { value: 0 },
        clock: { value: 0 },
        height: { value: 800 },
        opacity: { value: 1 },
      },
      vertexShader: `
      attribute vec3 hue,settings;
      varying vec3 color;
      flat varying float kind;
      varying float pulse;
      uniform float clock,height;
      void main(){
        vec3 p=position;
        float phase=settings.z;
        float size=settings.x;
        kind=settings.y;
        float twinkle=.5+.5*sin(phase*3.+clock*(1.6+.9*sin(phase)));
        pulse=.69+.31*twinkle;
        if(kind==3.){
          p.y=mod(position.y-clock*(.49+.27*cos(phase)),15.)-1.;
          p.x+=sin(phase+clock*.66)*.32+sin(.28*clock+p.y*.61)*.39;
          p.z+=.36*cos(phase+.7*clock);
        }
        if(kind==4.){
          float t=fract(p.x-clock*(.016+.005*fract(phase)));
          float a=19.35*t+clock*.113-.39+p.y*.6;
          float r=(3.37*t+.23)+p.z;
          p=vec3(r*sin(a),8.04-7.21*t+p.y,r*cos(a));
          pulse=twinkle*.76+.19;
          if(fract(phase)>.983) {
            size*=10.;
            kind=2.;
          }
        }
        vec4 v=modelViewMatrix*vec4(p,1.);
        if(kind==1.) v.z+=min(size*.14,.5);
        if(kind==0.) v.z+=.042;
        float scale=.5*height*projectionMatrix[1][1]/max(.001,-v.z);
        gl_PointSize=clamp(size*scale,1.25,530.);
        if(kind==3.){
          pulse*=smoothstep(.7,2.,-v.z)*(1.-smoothstep(29.,48.,-v.z));
          if(-v.z<4.) {
            kind=5.;
            pulse*=.33;
            gl_PointSize=min(gl_PointSize*1.5,55.);
          }
        }
        color=hue;
        gl_Position=projectionMatrix*v;
      }`,
      fragmentShader: `
      uniform float opacity,daylight;
      varying vec3 color;
      flat varying float kind;
      varying float pulse;
      void main(){
        vec2 p=abs(gl_PointCoord*2.-1.);
        float r=dot(p,p);
        if(r>1.)discard;
        vec3 c=color;
        if(kind==0.){
          c*=.132*exp(-5.*r)+.36*exp(-28.*r)+1.42*exp(-267.*r);
          c+=vec3(1.,.93,.7)*(1.-smoothstep(.001,.014,r));
        } else if(kind==1.) c*=.123*exp(-4.5*r)+.206*exp(-13.*r)+.28*exp(-53.*r);
        else if(kind==2.){
          float beam=exp(-min(p.x,p.y)*129.)*pow(1.-sqrt(r),2.);
          c*= (2.42*beam+exp(-r*139.)+.17*exp(-13.*r))*pulse*pulse;
        } else if(kind==3.) c*=.81*exp(-3.95*r)+.2*exp(-26.*r);
        else if(kind==4.) c*=1.-smoothstep(.0,1.,r);
        else if(kind==7.) c*=.037*exp(-3.5*r);
        else c*=1.-smoothstep(.4,1.,r);
        float energy=kind==3.||kind==5.?.57:kind==4.?.34:.45;
        gl_FragColor=vec4(c*pulse*opacity*mix(1.,energy,daylight),1.);
      }`,
    }),
  )
  pts.frustumCulled = false
  return pts
}

export function snowfall() {
  const rnd = random(983),
    lights: Bulb[] = []
  for (let i = 0; i < 4900; i++) {
    const a = rnd() * turn,
      r = Math.sqrt(rnd()) * 28
    lights.push({
      p: V(r * Math.cos(a), rnd() * 15, r * Math.sin(a)),
      color: i % 5 ? 0xcfe6ff : 0xfff1d3,
      size: 0.017 + 0.075 * rnd() ** 2,
      type: 3,
      phase: rnd() * turn,
    })
  }
  for (let i = 0; i < 1940; i++)
    lights.push({
      p: V(rnd(), (rnd() + rnd() - 1) * 0.28, (rnd() + rnd() - 1) * 0.35),
      color: i % 4 ? 0xffc04d : 0xfff0a8,
      size: 0.011 + 0.037 * rnd() ** 4,
      type: 4,
      phase: rnd() * turn,
    })
  // Interleave flakes and glitter so shortening the draw range keeps both.
  for (let i = lights.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    const point = lights[i]
    lights[i] = lights[j]
    lights[j] = point
  }
  return glows(lights)
}
