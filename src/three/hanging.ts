import {
  CanvasTexture,
  CircleGeometry,
  type BufferGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  TextureLoader,
  type PerspectiveCamera,
  type Material,
  type Scene,
} from 'three'
import type { Wish } from '../model'
import { kinds } from '../model'
import { pendant } from '../ornament'
import { inscription } from '../inscription'
import { $, cap } from '../dom'
import type { SheetImages } from '../sheets'
import { Model, polar, V, finish, type Vec } from './geometry'
import { closeups } from './focus'
import { radius, crown } from './tree'
import { trinket, pendantModel } from './trinkets'

const branches = [
  [-0.64, 5.94],
  [0.58, 5.18],
  [-0.91, 4.39],
  [0.014, 3.99],
  [1.02, 3.69],
  [-0.94, 2.75],
  [0.577, 2.161],
  [-0.257, 2.34],
  [1.12, 1.45],
  [1.81, 4.81],
  [2.75, 5.95],
  [-2.31, 5.15],
  [-1.61, 3.61],
  [2.32, 3.65],
  [3.12, 4.03],
  [-2.47, 3.32],
  [1.72, 2.62],
  [2.66, 2.44],
  [-2.97, 1.78],
  [-1.76, 1.95],
]
// Keep a new visitor's first contributions in the opening view. Older
// messages wrap around the back, the complete archive stays in the book.
const priority = [3, 2, 4, 6, 0, 1, 5, 7, 8, 12, 9, 11, 10, 14, 13, 15, 18, 17, 16, 19]
const scratch = V()
function project(
  button: HTMLButtonElement,
  point: Vec,
  camera: PerspectiveCamera,
  diameter: number,
  show: boolean,
) {
  scratch.copy(point).project(camera)
  const hidden =
    !show || Math.abs(scratch.x) > 1.035 || Math.abs(scratch.y) > 1.035 || Math.abs(scratch.z) > 1
  if (button.hidden !== hidden) button.hidden = hidden
  if (hidden) return
  const size = cap(
    (diameter * innerHeight * camera.projectionMatrix.elements[5] * 0.5) / camera.position.distanceTo(point),
    36,
    184,
  )
  button.style.left = (scratch.x + 1) * 50 + '%'
  button.style.top = (1 - scratch.y) * 50 + '%'
  button.style.width = button.style.height = size + 'px'
}

function ornament(wish: Wish, material: Material, images: SheetImages, onLoad: () => void) {
  const b = new Model()
  const shape = pendant(wish)
  const mount = shape ? pendantModel(b, shape, wish.kind === 'message') : undefined
  if (!mount) trinket(b, wish.kind, wish.gift !== 'firework')
  const mesh = b.mesh(material)
  const prints: Mesh<BufferGeometry, MeshBasicMaterial>[] = []
  if (wish.kind === 'photo') {
    const tex = new TextureLoader().load(images.art(wish), (texture) => {
      const ratio = texture.image.width / texture.image.height
      texture.repeat.set(Math.min(1, 1 / ratio), Math.min(1, ratio))
      texture.offset.set((1 - texture.repeat.x) / 2, (1 - texture.repeat.y) / 2)
      onLoad()
    })
    // RGB bytes stay in display space throughout the lens pass.
    const imageMaterial = new MeshBasicMaterial({ map: tex })
    const face = mount ? new CircleGeometry(mount.radius, 48) : new PlaneGeometry(0.652, 0.652)
    const image = new Mesh(face, imageMaterial)
    image.position.set(0, mount ? 0 : 0.041, mount?.z ?? 0.045)
    prints.push(image)
    if (!mount && wish.text) {
      const ink = new CanvasTexture(
        inscription(wish.text, () => {
          ink.needsUpdate = true
          onLoad()
        }),
      )
      const caption = new Mesh(
        new PlaneGeometry(0.678, 0.1695),
        new MeshBasicMaterial({ map: ink, transparent: true, depthWrite: false }),
      )
      caption.position.set(0, -0.386, 0.029)
      prints.push(caption)
    }
    mesh.add(...prints)
  }
  const cord = new Model()
  cord.rod(V(0, -0.042, 0), V(0, 0.24, -0.51), 0.021, 0x644423)
  cord.rod(V(0, 0, 0), V(0, -0.41, 0), 0.011, 0xffca61, finish.gilt)
  cord.ball(V(), 0.039, 0xffda82, finish.light)
  const thread = cord.mesh(material)
  const pivot = new Group()
  pivot.add(thread, mesh)
  mesh.position.y = -0.661
  const button = document.createElement('button')
  const desc = wish.author + '的' + kinds[wish.kind]
  button.dataset.id = String(wish.id)
  button.dataset.kind = wish.kind
  button.dataset.shape = shape ?? 'classic'
  button.className = 'pendant'
  button.setAttribute('aria-label', desc)
  if (wish.kind === 'photo' && wish.text) button.setAttribute('aria-description', wish.text)
  const label = document.createElement('span')
  label.textContent = desc
  button.append(label)
  $('#targets').append(button)
  return {
    pivot,
    mesh,
    button,
    point: V(),
    slot: 0,
    dispose() {
      button.remove()
      pivot.removeFromParent()
      thread.geometry.dispose()
      mesh.geometry.dispose()
      for (const print of prints) {
        print.geometry.dispose()
        print.material.map?.dispose()
        print.material.dispose()
      }
    },
  }
}

export function hanging(
  scene: Scene,
  material: Material,
  images: SheetImages,
  redraw: () => void,
  camera: PerspectiveCamera,
) {
  const star = document.createElement('button')
  star.id = 'tip'
  star.title = '点亮流星雨'
  star.setAttribute('aria-label', star.title)
  $('#targets').append(star)
  const tip = V(0, crown, 0)
  const objects = new Map<number, ReturnType<typeof ornament>>()
  function place(items: Wish[], open: (wish: Wish, branch: HTMLElement) => void) {
    const ordered = items.slice(0, priority.length)
    const ids = new Set(ordered.map((item) => item.id))
    objects.forEach((item, id) => {
      if (!ids.has(id)) {
        item.dispose()
        objects.delete(id)
      }
    })
    for (const [index, wish] of ordered.entries()) {
      const slot = priority[index]
      let item = objects.get(wish.id)
      if (!item) {
        item = ornament(wish, material, images, redraw)
        objects.set(wish.id, item)
        scene.add(item.pivot)
        item.button.onmouseenter = item.button.onmouseleave = redraw
      }
      item.button.onclick = () => open(wish, item.button)
      item.slot = slot
      const [a, y] = branches[slot]
      const scale = y > 5 ? 0.86 : 0.936
      item.pivot.position.copy(polar(a, y + scale * 0.661, radius(y) + 0.365))
      item.pivot.rotation.y = a
      item.pivot.scale.setScalar(scale)
    }
    redraw()
  }

  const focus = closeups(camera)
  function lift(wish: Wish) {
    const item = objects.get(wish.id)
    if (!item) return
    const subject = focus(wish, item.mesh)
    if (!subject) return
    item.pivot.visible = false
    redraw()
    return {
      ...subject,
      restore() {
        item.pivot.visible = true
        subject.restore?.()
        redraw()
      },
    }
  }

  function draw(azimuth: number, t: number) {
    for (const { slot, pivot, mesh, point, button } of objects.values()) {
      const [a] = branches[slot]
      const diff = azimuth - a
      mesh.rotation.y = 0.75 * Math.sin(diff) + (slot % 2 ? 0.102 : -0.116)
      mesh.rotation.z = (slot % 2 ? -0.135 : 0.154) + 0.046 * Math.sin(t * 1.33 + slot * 3)
      pivot.rotation.z = 0.024 * Math.sin(t + slot * 2.47)
      mesh.scale.setScalar(button.matches(':hover,:focus-visible') ? 1.144 : 1)
      mesh.getWorldPosition(point)
      const facing = Math.cos(diff) > 0.28
      project(
        button,
        point,
        camera,
        button.dataset.shape !== 'classic' ? 1.01 : button.dataset.kind === 'photo' ? 0.935 : 0.84,
        facing,
      )
    }
    project(star, tip, camera, 1.12, true)
  }
  return { star, place, draw, lift }
}
