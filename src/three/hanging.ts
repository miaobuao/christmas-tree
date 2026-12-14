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
import { kinds, hangingScale, isCharm } from '../model'
import { pendant } from '../ornament'
import { inscription } from '../inscription'
import { $, cap } from '../dom'
import type { SheetImages } from '../sheets'
import { Model, polar, V, finish, type Vec } from './geometry'
import { closeups } from './focus'
import { radius, crown } from './tree'
import { keepsake } from './keepsake'

// Seven staggered tiers, spread across the projected width, with a second
// set of positions facing away from the opening camera.
const front = [
  [-0.54, 6.37],
  [0.59, 6.07],
  [-0.72, 5.51],
  [0.23, 5.31],
  [-0.99, 4.65],
  [-0.22, 4.74],
  [0.85, 4.64],
  [-1.03, 3.82],
  [-0.36, 3.87],
  [0.22, 4.02],
  [1, 3.77],
  [-0.97, 3.06],
  [-0.22, 3.13],
  [0.405, 3.27],
  [1.063, 2.97],
  [-1.044, 2.247],
  [-0.37, 2.37],
  [0.271, 2.452],
  [0.977, 2.181],
  [-1.027, 1.416],
  [-0.505, 1.532],
  [-0.033, 1.657],
  [0.472, 1.512],
  [0.989, 1.318],
]
const order = [9, 4, 14, 16, 1, 22, 7, 6, 12, 3, 18, 20, 0, 17, 11, 10, 5, 23, 2, 15, 8, 21, 13, 19]
const branches = [...front, ...front.map(([a, y]) => [a + Math.PI, y])]
const priority = [...order, ...order.map((i) => i + front.length)]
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
  const shape = pendant(wish)
  const { mesh, mount } = keepsake(wish, material)
  const prints: Mesh<BufferGeometry, MeshBasicMaterial>[] = []
  if (wish.kind === 'photo' && (!shape || !isCharm(shape))) {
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
    mount,
    button,
    point: V(),
    slot: 0,
    dispose() {
      button.remove()
      pivot.removeFromParent()
      thread.geometry.dispose()
      mesh.geometry.dispose()
      ;(mesh.getObjectByName('hinge') as Mesh | undefined)?.geometry.dispose()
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
      const scale = hangingScale(wish.shape, wish.kind) * (y > 5 ? 0.92 : 1)
      item.pivot.position.copy(polar(a, y + scale * 0.661, radius(y) + 0.365))
      item.pivot.rotation.y = a
      item.pivot.scale.setScalar(scale)
    }
    redraw()
  }

  const focus = closeups(camera)
  function lift(wish: Wish, fromTree: boolean) {
    const item = fromTree ? objects.get(wish.id) : undefined
    const subject = focus(wish, item)
    if (!item) return subject
    item.pivot.visible = false
    redraw()
    return {
      ...subject,
      restore() {
        item.pivot.visible = true
        subject.restore()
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
        pivot.scale.x *
          (button.dataset.shape !== 'classic' ? 1.02 : button.dataset.kind === 'photo' ? 0.99 : 0.92),
        facing,
      )
    }
    project(star, tip, camera, 1.12, true)
  }
  return { star, place, draw, lift }
}
