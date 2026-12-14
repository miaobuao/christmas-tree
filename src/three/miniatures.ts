import { PerspectiveCamera, Scene, type WebGLRenderer } from 'three'
import { charms, type Charm } from '../model'
import { Model } from './geometry'
import { charm } from './charms'
import { surfaces } from './surface'

// Render the picker from the same models used on the branches.
export function miniatures(renderer: WebGLRenderer) {
  const scene = new Scene()
  const lens = new PerspectiveCamera(23, 1, 0.05, 10)
  lens.position.set(0.464, 0.264, 2.85)
  lens.lookAt(0, 0, 0)
  const material = surfaces(true)
  const icons = {} as Record<Charm, string>
  for (const key of Object.keys(charms) as Charm[]) {
    const b = new Model()
    charm(b, key)
    const mesh = b.mesh(material)
    scene.add(mesh)
    renderer.render(scene, lens)
    icons[key] = renderer.domElement.toDataURL('image/webp', 0.96)
    scene.remove(mesh)
    mesh.geometry.dispose()
  }
  material.dispose()
  return icons
}
