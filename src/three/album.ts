import { PerspectiveCamera, Scene, type WebGLRenderer } from 'three'
import { photoUrl } from '../api'
import type { SheetImages } from '../sheets'
import { Model } from './geometry'
import { trinket } from './trinkets'
import { surfaces } from './surface'

// Render the matching miniature only when the book or reader first needs
// that icon. Uploaded photos always use the same URL in both frontends.
export function album(renderer: WebGLRenderer, renderTree: () => void): SheetImages {
  const icons = new Map<string, string>()
  function shoot(subject: 'message' | 'ruby' | 'gold') {
    const cached = icons.get(subject)
    if (cached) return cached
    const model = new Model()
    const scene = new Scene()
    const camera = new PerspectiveCamera(34, 1, 0.04, 50)
    const letter = subject === 'message'
    trinket(model, letter ? 'message' : 'gift', subject === 'ruby')
    camera.position.set(letter ? 0.075 : 0.83, letter ? 0.069 : 0.69, 1.58)
    camera.lookAt(0, 0, 0)
    const surface = surfaces(true)
    const mesh = model.mesh(surface)
    scene.add(mesh)
    const { width, height } = renderer.domElement
    try {
      renderer.setSize(256, 256, false)
      renderer.setClearColor(0, 0)
      renderer.render(scene, camera)
      const url = renderer.domElement.toDataURL()
      icons.set(subject, url)
      return url
    } finally {
      mesh.geometry.dispose()
      surface.dispose()
      renderer.setSize(width, height, false)
      renderTree()
    }
  }
  return {
    art(wish) {
      if (wish.kind === 'photo') return photoUrl(wish.id, true)
      return shoot(wish.kind === 'message' ? 'message' : wish.gift === 'firework' ? 'gold' : 'ruby')
    },
    postcard() {
      renderTree()
      return renderer.domElement.toDataURL('image/jpeg', 0.9)
    },
  }
}
