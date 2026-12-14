import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Texture } from 'three'
import { photoUrl } from '../api'
import { cap } from '../dom'

// A real print. The shader changes the crop as it comes out of a circular
// bezel. The original image is never resized into a different aspect ratio.
export function photograph(id: number, refresh: () => void, failed: () => void) {
  const group = new Group()
  const uniforms = {
    image: { value: null as Texture | null },
    aspect: { value: 1 },
    frame: { value: 1 },
    round: { value: 0 },
  }
  const face = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      uniforms,
      vertexShader: `varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `varying vec2 coord;
      uniform sampler2D image;
      uniform float aspect,frame,round;
      void main(){
        if(length(coord-.5)>.7072-.2072*round)discard;
        vec2 uv=.5+(coord-.5)*min(vec2(1.),vec2(frame/aspect,aspect/frame));
        vec3 color=texture2D(image,uv).rgb;
        gl_FragColor=vec4(color*(.99+.013*coord.y),1.);
      }`,
    }),
  )
  const card = new Mesh(new BoxGeometry(1, 1, 0.014), new MeshBasicMaterial({ color: 0xffefce }))
  card.position.z = -0.009
  face.visible = false
  group.add(card, face)
  let disposed = false
  const large = new Image(),
    thumb = new Image()
  const load = (image: HTMLImageElement) => {
    const current = uniforms.image.value
    if (disposed || current?.image === large) return
    // A thumbnail may already have immutable GPU storage at a smaller size.
    const texture = new Texture(image)
    texture.anisotropy = 4
    texture.needsUpdate = true
    uniforms.image.value = texture
    current?.dispose()
    uniforms.aspect.value = image.naturalWidth / image.naturalHeight
    face.visible = true
    refresh()
  }
  thumb.onload = () => load(thumb)
  large.onload = () => load(large)
  large.onerror = () => {
    if (!disposed) failed()
  }
  thumb.src = photoUrl(id, true)
  large.src = photoUrl(id)
  return {
    group,
    size(width: number, height: number, round: number, border: number, matteWidth: number) {
      face.scale.set(width, height, 1)
      card.visible = border > 0.001
      card.scale.set(Math.max(width + border * 2, matteWidth), height + border * 2, 1)
      uniforms.frame.value = height ? width / height : 1
      uniforms.round.value = round
    },
    fit(w: number, h: number) {
      const aspect = cap(uniforms.aspect.value, 0.001, 1000)
      return { w: Math.min(w, h * aspect), h: Math.min(h, w / aspect) }
    },
    dispose() {
      disposed = true
      for (const part of [card, face]) {
        part.geometry.dispose()
        part.material.dispose()
      }
      uniforms.image.value?.dispose()
    },
  }
}
