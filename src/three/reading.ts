import { Group, type Material, type Mesh } from 'three'
import { isCharm, type Wish } from '../model'
import { pendant } from '../ornament'
import { $, cap } from '../dom'
import { Model, V, finish } from './geometry'
import { keepsake } from './keepsake'
import { stationery } from './paper'
import { photograph } from './photograph'

export const mix = (a: number, b: number, f: number) => a + (b - a) * f
export function ease(t: number) {
  const x = cap(t, 0, 1)
  return x * x * (3 - 2 * x)
}

type Base = ReturnType<typeof keepsake>

// Clone just the rigid parts. The new camera shares their geometry with the
// branch. For book entries that have aged off the tree, use the same builder.
function shell(wish: Wish, material: Material, source?: Base) {
  if (!source) return keepsake(wish, material)
  const mesh = source.mesh.clone(false)
  const hinge = source.mesh.getObjectByName('hinge') as Mesh | undefined
  mesh.material = material
  if (hinge) {
    const joint = hinge.clone(false)
    joint.material = material
    mesh.add(joint)
  }
  mesh.position.set(0, 0, 0)
  mesh.rotation.set(0, 0, 0)
  mesh.scale.setScalar(1)
  return { mesh, mount: source.mount }
}

export function reading(wish: Wish, material: Material, source: Base | undefined, refresh: () => void) {
  const { mesh, mount } = shell(wish, material, source)
  const hinge = mesh.getObjectByName('hinge') as Mesh | undefined
  const group = new Group()
  group.add(mesh)
  const shape = pendant(wish)
  const sealed = shape && isCharm(shape)
  const gift = wish.kind === 'gift'
  const letter = wish.kind === 'message' && !shape
  const photo = wish.kind === 'photo'
  const print = photo && !shape
  const note =
    !gift && wish.text
      ? stationery(
          wish.text,
          letter ? 'letter' : print || (sealed && photo) ? 'caption' : 'tag',
          $('#sheet .pages'),
          refresh,
        )
      : undefined
  if (note) (letter ? mesh : group).add(note.mesh)
  const picture = photo
    ? photograph(wish.id, refresh, () => {
        $('#sheet .error').textContent = '大图未能加载，可能已经被摘下了。'
      })
    : undefined
  if (picture) group.add(picture.group)

  const suspended = !!shape && (!!note || (sealed && photo))
  const chain = new Model()
  if (suspended)
    for (const s of [-1, 1]) {
      const pin = V(s * 0.237, -0.113, 0.069)
      chain.rod(V(shape === 'candy' ? -0.048 : 0, 0.318, -0.006), pin, 0.0047, 0xffd173, finish.gilt)
      chain.ring(pin, 0.013, 0xf2b14b)
    }
  const cord = suspended ? chain.mesh(material) : undefined
  if (cord) group.add(cord)

  function pose(t: number, zoom: number, unbox: number, sway: number) {
    const open = ease((t - 0.5) / 0.5)
    const float = Math.sin(open * Math.PI)
    if (gift && hinge) {
      const pop = ease((unbox - 0.2) / 0.8)
      hinge.position.set(-0.085 * pop, 0.215 + 0.414 * pop, 0.072 * pop)
      hinge.rotation.set(-0.55 * pop, 0.23 * pop, 0.36 * pop)
      mesh.position.y = -0.065 * t - 0.15 * pop
      mesh.scale.setScalar(1 - 0.065 * Math.sin(unbox * Math.PI * 2))
      return
    }
    if (letter && hinge && note) {
      const lid = ease((t - 0.32) / 0.32)
      // Slip the flap behind the stock before the latter rises past the lip.
      hinge.rotation.x = -3.42 * lid
      hinge.position.z = 0.041 - 0.066 * lid
      mesh.position.y = -0.242 * open
      mesh.rotation.x = 0.07 * open
      note.mesh.visible = lid > 0.045
      note.mesh.scale.set(0.803, 0.19 + 0.39 * open, 1)
      note.mesh.position.set(0.01 * open, 0.014 + 0.488 * open + 0.013 * float, -0.004)
      note.mesh.rotation.set(-0.009 * open, 0.016 * open, 0.027 * open + 0.024 * float)
      return
    }
    const show = suspended ? open : 0
    const shrink = sealed && photo ? 0.463 : 0.547
    const lift = sealed && photo ? 0.359 : 0.301
    const scale = mix(1, shrink, show) * (1 - 0.9 * zoom)
    mesh.scale.setScalar(scale)
    mesh.position.set(0, lift * show * (1 - zoom), -0.14 * zoom)
    mesh.rotation.y = shape ? 0.14 * Math.sin(Math.PI * t) + sway * 0.6 : 0
    const tucked = picture?.fit(0.84, note ? 0.438 : 0.553)
    const photoY = note ? -0.14 : -0.219
    if (cord) {
      cord.visible = show > 0.03 && zoom < 0.17
      const top = sealed && tucked ? photoY + tucked.h / 2 : -0.075
      cord.position.set(0, 0, 0)
      cord.scale.set((sealed && tucked && !note ? Math.min(1, tucked.w / 0.54) : 1) * show, show, show)
      cord.position.y = show * (top + 0.087)
      cord.rotation.z = sway * 0.25
    }
    if (note) {
      const tag = note.mesh
      tag.visible = !shape || show > 0.025
      if (print) {
        tag.scale.set(0.701, 0.17, 1)
        tag.position.set(0, -0.388, 0.033)
      } else if (sealed && photo) {
        tag.scale.set(Math.max(0.68, tucked!.w + 0.054) * show, 0.167 * show, 1)
        tag.position.set(0, (photoY - tucked!.h / 2 - 0.081) * show, 0.043)
      } else {
        tag.scale.set(0.924 * show, 0.416 * show, 1)
        tag.position.set(0, -0.287 * show - 0.026 * float, 0.053)
        tag.rotation.set(-0.1 * float, 0.043, 0.027 + sway * 0.18)
      }
      tag.scale.multiplyScalar(1 - 0.98 * zoom)
      tag.visible = tag.visible && zoom < 0.95
    }
    if (!picture || !tucked) return
    const slide = picture.group
    const big = picture.fit(0.932, 0.947)
    const round = mount ? 1 - zoom : 0
    const w = mount ? 2 * mount.radius * scale : sealed ? tucked.w * show : 0.652
    const h = mount ? 2 * mount.radius * scale : sealed ? tucked.h * show : 0.652
    const y = mount ? mesh.position.y : sealed ? photoY * show : 0.041
    const z = mount ? mesh.position.z + mount.z * scale : 0.047
    slide.visible = !sealed || show > 0.01
    slide.position.set(0, mix(y, 0, zoom), mix(z, 0.391, zoom))
    if (mount) {
      // Keep the print tangent to its rim, even when the casting swings.
      slide.position.x = Math.sin(mesh.rotation.y) * mount.z * scale * (1 - zoom)
      slide.position.z -= (1 - Math.cos(mesh.rotation.y)) * mount.z * scale * (1 - zoom)
      slide.rotation.y = mesh.rotation.y * (1 - zoom)
    }
    picture.size(
      mix(w, big.w, zoom),
      mix(h, big.h, zoom),
      round,
      mix(sealed ? 0.027 * show : 0, 0.026, zoom),
      sealed && note ? 0.68 * show * (1 - zoom) : 0,
    )
  }
  return {
    group,
    pose,
    dispose() {
      if (!source) {
        mesh.geometry.dispose()
        hinge?.geometry.dispose()
      }
      note?.dispose()
      picture?.dispose()
      cord?.geometry.dispose()
      group.removeFromParent()
    },
  }
}
