import { LinearSRGBColorSpace, PerspectiveCamera, Quaternion, Scene, WebGLRenderer, type Mesh } from 'three'
import type { Lift } from '../flight'
import type { Wish } from '../model'
import { surfaces } from './surface'

// The tree is behind the translucent veil. Render only the lifted mesh in
// front of it, with its original print, caption, depth and specular highlights.
// A single small transparent drawing buffer is shared by all transitions.
export function closeups(camera: PerspectiveCamera) {
  const studio = new Scene()
  const light = surfaces(true)
  const lens = new PerspectiveCamera(20, 1, 0.04, 50)
  const front = new Quaternion()
  let renderer: WebGLRenderer | undefined

  return (wish: Wish, source: Mesh): Lift | undefined => {
    if (!renderer) {
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
      if (!context) return
      renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
      renderer.outputColorSpace = LinearSRGBColorSpace
      renderer.setSize(512, 512, false)
      renderer.setClearColor(0, 0)
    }
    const target = renderer
    if (target.getContext().isContextLost()) return
    const model = source.clone()
    model.position.set(0, 0, 0)
    model.scale.setScalar(1)
    model.material = light
    studio.add(model)
    const start = camera.quaternion.clone().invert().multiply(source.getWorldQuaternion(new Quaternion()))
    // End on the same three-quarter view as the large gift in the reader.
    const gift = wish.kind === 'gift'
    const end = gift ? new PerspectiveCamera() : undefined
    if (end) {
      end.position.set(0.83, 0.69, 1.58)
      end.lookAt(0, 0, 0)
    }
    const turn = end?.quaternion.invert() ?? front
    const distance = end?.position.length() ?? 3.1
    const span = gift ? 1.17 : wish.kind === 'photo' && wish.shape === 'classic' ? 1.03 : 1.08
    lens.position.z = distance
    lens.fov = (2 * Math.atan(span / (2 * distance)) * 180) / Math.PI
    lens.updateProjectionMatrix()
    return {
      element: target.domElement,
      pose(p) {
        if (!source.parent) return
        model.quaternion.slerpQuaternions(start, turn, p)
        model.rotateY(0.45 * Math.sin(Math.PI * p))
        model.rotateX(-0.14 * Math.sin(Math.PI * p))
        target.render(studio, lens)
      },
      restore() {
        model.removeFromParent()
      },
    }
  }
}
