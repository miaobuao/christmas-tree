import {
  CanvasTexture,
  CircleGeometry,
  type BufferGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  PlaneGeometry,
  TextureLoader,
  type PerspectiveCamera,
  type Material,
  type Scene,
} from 'three'
import type { Wish } from '../model'
import type { Pin } from '../branches'
import { kinds, hangingScale, isCharm } from '../model'
import { pendant } from '../ornament'
import { inscription } from '../inscription'
import { $, cap, toast } from '../dom'
import { api, photoUrl } from '../api'
import { Model, polar, V, finish, type Vec } from './geometry'
import { closeups } from './focus'
import type { AdaptiveQuality } from './quality'
import { radius, crown, sprig, type Bough } from './tree'
import { keepsake } from './keepsake'

import { instances } from './instances'
import { branchFor } from './placement'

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
  button.style.zIndex = String(Math.round(10000 * (1 - scratch.z)))
  button.style.left = (scratch.x + 1) * 50 + '%'
  button.style.top = (1 - scratch.y) * 50 + '%'
  button.style.width = button.style.height = size + 'px'
}

// Pick a point on the actual casting once per design, including the candy
// cane's curved top and the photo clip. The ornament turns about this point.
function rig(wish: Pin, material: Material) {
  const base = keepsake(wish, material)
  const shape = pendant(wish)
  const letter = !shape && wish.kind === 'message'
  const start = V(shape === 'candy' ? 0.1 : 0, 1, letter ? -0.045 : 0)
  base.mesh.updateMatrixWorld(true)
  const ray = new Raycaster(start, V(0, -1, 0))
  const eye = ray.intersectObject(base.mesh, true)[0]?.point ?? V()
  const length = 0.735 - eye.y
  const thread = new Model()
  const knot = V(0, -length, 0)
  thread.rod(V(), knot, 0.008, 0xffcd77, finish.gilt)
  thread.ball(knot, 0.018, 0xffc457, finish.gilt)
  thread.ring(V(0, -length + 0.027, 0), 0.028, 0xf5b446)
  return { ...base, eye, length, thread: thread.mesh(material).geometry }
}

function ornament(
  wish: Pin | Wish,
  template: ReturnType<typeof rig>,
  scene: Scene,
  onLoad: () => void,
  diameter?: number,
) {
  const shape = pendant(wish)
  const { eye, length, thread, mount } = template
  const mesh = template.mesh.clone()
  const hinge = mesh.getObjectByName('hinge') as Mesh | undefined
  const pivot = new Group()
  const knot = new Group()
  const { angle, y, size, depth } = branchFor(wish.id)
  const scale = diameter ? diameter * 0.91 : hangingScale(wish.shape, wish.kind) * size * (y > 5 ? 0.92 : 1)
  pivot.position.copy(polar(angle, y + scale * 0.735, radius(y) + depth))
  pivot.rotation.y = angle
  pivot.scale.setScalar(scale)
  knot.position.y = -length
  mesh.position.copy(eye).negate()
  pivot.add(knot)
  knot.add(mesh)
  // The skeleton is kept outside the scene. Only its instance transforms
  // and, for a photo, the individual textured surfaces go to the renderer.
  let photo: Group | undefined
  let captionTimer = 0
  const prints: Mesh<BufferGeometry, MeshBasicMaterial>[] = []
  if (wish.kind === 'photo' && (!shape || !isCharm(shape))) {
    const tex = new TextureLoader().load(photoUrl(wish.id, true), (texture) => {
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
    photo = new Group()
    photo.matrixAutoUpdate = false
    photo.add(image)
    scene.add(photo)
    function printCaption(text: string) {
      const ink = new CanvasTexture(
        inscription(text, () => {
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
      photo!.add(caption)
    }
    if (!mount && wish.text) printCaption(wish.text)
    if (!mount && !('created' in wish)) {
      // Dense pages omit messages. Wait until a print stays in view before
      // loading its inscription to avoid fetching every photo while panning.
      captionTimer = window.setTimeout(async () => {
        try {
          const { text } = await api<Wish>('/' + wish.id)
          if (!text || !button.isConnected) return
          button.setAttribute('aria-description', text)
          printCaption(text)
          onLoad()
        } catch {
          // Tapping the print retries the complete wish.
        }
      }, 250)
    }
  }
  const button = document.createElement('button')
  const desc = wish.author ? wish.author + '的' + kinds[wish.kind] : '打开' + kinds[wish.kind]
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
    wish,
    angle,
    pivot,
    knot,
    mesh,
    mount,
    thread,
    hinge,
    photo,
    button,
    // A steady hit area follows the camera, independent of hover scaling
    // and the small hanging animation underneath the loop.
    point: polar(angle, y, radius(y) + depth).add(
      V(-eye.x * scale, 0, -eye.z * scale).applyAxisAngle(V(0, 1, 0), angle),
    ),
    dispose() {
      clearTimeout(captionTimer)
      button.remove()
      photo?.removeFromParent()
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
  redraw: () => void,
  camera: PerspectiveCamera,
  boughs: Bough[],
  quality: AdaptiveQuality,
) {
  const star = document.createElement('button')
  star.id = 'tip'
  star.title = '点亮流星雨'
  star.setAttribute('aria-label', star.title)
  $('#targets').append(star)
  const tip = V(0, crown, 0)
  const objects = new Map<number, ReturnType<typeof ornament>>()
  const designs = new Map<string, ReturnType<typeof rig>>()
  const parts = instances(scene, material)
  let shoots: Mesh | undefined

  let tap = 0
  function place(items: (Wish | Pin)[], open: (wish: Wish, branch: HTMLElement) => void, diameter?: number) {
    const ids = new Set(items.map((item) => item.id))
    let changed = false
    objects.forEach((item, id) => {
      if (!ids.has(id)) {
        item.dispose()
        objects.delete(id)
        changed = true
      }
    })
    for (const wish of items) {
      const existing = objects.get(wish.id)
      if (existing) {
        existing.wish = wish
        continue
      }
      const shape = pendant(wish)
      const key =
        shape && isCharm(shape)
          ? shape
          : wish.kind === 'gift'
            ? wish.gift === 'firework'
              ? 'gold'
              : 'ruby'
            : wish.kind + '/' + (shape ?? '')
      let template = designs.get(key)
      if (!template) {
        template = rig(wish, material)
        designs.set(key, template)
      }
      const item = ornament(wish, template, scene, redraw, diameter)
      objects.set(wish.id, item)
      changed = true
      item.button.onmouseenter = item.button.onmouseleave = redraw
      item.button.onclick = async (event) => {
        const ticket = ++tap
        let picked = item
        // Overlapping touch targets must not block the centre of a neighbour.
        if (event.detail) {
          let best = Infinity
          for (const el of document.elementsFromPoint(event.clientX, event.clientY)) {
            if (!(el instanceof HTMLButtonElement) || !el.dataset.id) continue
            const candidate = objects.get(Number(el.dataset.id))
            if (!candidate) continue
            const box = el.getBoundingClientRect()
            const d = Math.hypot(
              box.x + box.width / 2 - event.clientX,
              box.y + box.height / 2 - event.clientY,
            )
            if (d < best) {
              best = d
              picked = candidate
            }
          }
        }
        try {
          const data = 'created' in picked.wish ? picked.wish : await api<Wish>('/' + picked.wish.id)
          if (ticket === tap && picked.button.isConnected && !document.querySelector('dialog[open]'))
            open(data, picked.button)
        } catch (err) {
          if (ticket === tap) toast(err instanceof Error ? err.message : '无法读取这份心愿')
        }
      }
    }
    if (changed) {
      shoots?.removeFromParent()
      shoots?.geometry.dispose()
      shoots = undefined
      if (objects.size) {
        const wood = new Model()
        for (const [id, item] of objects)
          sprig(wood, boughs, item.pivot.position, item.angle, id, diameter ? diameter / 0.64 : 1)
        shoots = wood.mesh(material)
        scene.add(shoots)
      }
      redraw()
    }
  }
  const focus = closeups(camera, quality)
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
    parts.begin()
    for (const [id, item] of objects) {
      const { angle, pivot, knot, mesh, hinge, point, button, thread, photo } = item
      const diff = azimuth - angle
      knot.rotation.y = 0.75 * Math.sin(diff) + (id % 2 ? 0.102 : -0.116)
      knot.rotation.z = (id % 2 ? -0.08 : 0.082) + 0.035 * Math.sin(t * 1.33 + id * 3)
      pivot.rotation.z = 0.024 * Math.sin(t + id * 2.47)
      knot.scale.setScalar(button.matches(':hover,:focus-visible') ? 1.12 : 1)
      pivot.updateMatrixWorld(true)
      if (photo) {
        photo.visible = pivot.visible
        photo.matrix.copy(mesh.matrixWorld)
        photo.matrixWorldNeedsUpdate = true
      }
      if (pivot.visible) {
        parts.add(thread, pivot.matrixWorld)
        parts.add(mesh.geometry, mesh.matrixWorld)
        if (hinge) parts.add(hinge.geometry, hinge.matrixWorld)
      }
      project(
        button,
        point,
        camera,
        pivot.scale.x *
          (button.dataset.shape !== 'classic' ? 1.02 : button.dataset.kind === 'photo' ? 0.99 : 0.92),
        Math.cos(diff) > 0.28,
      )
    }
    parts.end()
    project(star, tip, camera, 1.12, true)
  }
  return { star, place, draw, lift }
}
