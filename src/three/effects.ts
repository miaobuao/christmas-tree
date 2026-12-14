import { BufferAttribute, Color, Plane, Raycaster, Vector2, type PerspectiveCamera } from 'three'
import type { Show } from '../model'
import { $, reduced } from '../dom'
import { V, turn, type Vec } from './geometry'
import { glows } from './glow'

interface Ember {
  p: Vec
  velocity: Vec
  age: number
  life: number
  tint: number
  power: number
}
const warm = 0xffbf57,
  white = 0xffefbd
export function effects(camera: PerspectiveCamera, redraw: () => void) {
  const points = glows(
    Array.from({ length: 11000 }, () => ({ p: V(), color: 0, size: 0, type: 0, phase: 0 })),
  )
  const geo = points.geometry
  const positions = geo.getAttribute('position'),
    colors = geo.getAttribute('hue'),
    settings = geo.getAttribute('settings')
  let show: Show | undefined,
    elapsed = 0,
    next = 0,
    count = 0
  const color = new Color()
  const embers: Ember[] = []
  const raycast = new Raycaster()
  const point = V()
  const plane = new Plane()
  const forward = V()
  function project(x: number, y: number, depth: number) {
    camera.getWorldDirection(forward)
    plane.setFromNormalAndCoplanarPoint(forward, point.copy(camera.position).addScaledVector(forward, depth))
    raycast.setFromCamera(new Vector2(x * 2 - 1, 1 - y * 2), camera)
    return raycast.ray.intersectPlane(plane, V())!
  }
  function emit(p: Vec, size: number, tint: number, kind: number, strength: number) {
    if (count >= positions.count || strength < 0.006) return
    color.setHex(tint).convertLinearToSRGB().multiplyScalar(strength)
    positions.setXYZ(count, p.x, p.y, p.z)
    colors.setXYZ(count, color.r, color.g, color.b)
    settings.setXYZ(count, size, kind, count % 87)
    count++
  }
  function burst(p: Vec, tint: number, power: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = (turn * (i + Math.random() * 0.2)) / n
      const v = 0.5 + Math.random() * 0.5
      const velocity = V(Math.sin(a) * v, Math.cos(a) * v, Math.random() - 0.5)
      velocity.applyAxisAngle(V(0, 1, 0), camera.rotation.y)
      velocity.multiplyScalar(power)
      embers.push({
        p,
        velocity,
        tint: i % 7 === 0 ? white : tint,
        age: 0,
        life: (0.79 + Math.random() * 0.71) * (power > 4 ? 1.4 : 0.65),
        power,
      })
    }
  }
  let lastX = 0,
    lastY = 0
  function scatter(x: number, y: number, trail = false) {
    if (reduced.matches || (trail && Math.hypot(x - lastX, y - lastY) < 8) || embers.length > 850) return
    lastX = x
    lastY = y
    burst(project(x / innerWidth, y / innerHeight, 7), warm, trail ? 0.37 : 1.76, trail ? 3 : 57)
    redraw()
  }
  let timeout = 0
  function play(kind: Show) {
    next = elapsed = 0
    embers.length = 0
    show = kind
    $('#winter').dataset.show = kind
    document.body.classList.add('showing')
    clearTimeout(timeout)
    timeout = window.setTimeout(() => {
      document.body.classList.remove('showing')
      show = undefined
      delete $('#winter').dataset.show
      embers.length = 0
      redraw()
    }, 10000)
    redraw()
  }
  const fire = [0.27, 0.86, 1.71, 2.36, 2.6, 3.6, 4.4, 4.87, 5.67, 6.02, 6.78, 7.19, 7.78, 7.91]
  function draw(t: number, dt: number) {
    count = 0
    if (show) elapsed += dt
    const age = reduced.matches ? 1.43 : elapsed
    while (show === 'firework' && next < fire.length && age > fire[next]) {
      const x = next % 2 ? 0.76 : 0.24
      const y = 0.2 + 0.046 * Math.sin(1.6 * next)
      burst(
        project(x, y, 20),
        [warm, 0xff5577, 0x72e8ff, 0x98ffcb][next % 4],
        4.87 + 0.7 * Math.sin(next),
        142,
      )
      next++
    }
    const moving = show === 'meteor'
    for (let i = 0; i < (moving ? 36 : 1); i++) {
      const f = moving ? (age - i * 0.209) * (0.65 + (i % 6) * 0.124) : ((t + 0.43) % 12) / 1.83
      if (f < 0 || f > 1) continue
      const x = (moving ? 0.07 + ((i * 0.379) % 1) : 0.37) - f * 0.32
      const y = (moving ? -0.02 + (i % 5) * 0.064 : 0.023) + f * 0.189
      const from = project(x, y, 22),
        delta = project(x + 0.117, y - 0.069, 22).sub(from)
      const strength = Math.sin(f * Math.PI)
      emit(from, 0.735, white, 2, strength)
      emit(from, 0.353, warm, 0, strength)
      for (let j = 0; j < 123; j++) {
        const s = j / 123
        emit(
          point.copy(from).addScaledVector(delta, s),
          0.046 * (1 - s * 0.75),
          i % 3 === 1 ? 0x9edaff : white,
          6,
          (1 - s) ** 2 * strength * 0.93,
        )
      }
    }
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i]
      e.age = reduced.matches ? 0.62 : e.age + dt
      if (e.age >= e.life) {
        embers.splice(i, 1)
        continue
      }
      const big = e.power > 4
      const brightness = Math.min(1, (e.life - e.age) * 2)
      const size = big ? 0.079 : 0.028
      const n = big ? 17 : 2
      for (let j = 0; j < n; j++) {
        const f = j / n,
          at = e.age * (1 - f * 0.5)
        point.copy(e.p).addScaledVector(e.velocity, (1 - Math.exp(-at * 1.66)) / 1.66)
        point.y -= at * at * (big ? 0.511 : 0.374)
        emit(point, size * (1 - 0.57 * f), e.tint, 6, (1 - f) * brightness)
        if (j === 0) {
          emit(point, size * 3, e.tint, 0, 0.52 * brightness)
          if (i % 11 === 0) emit(point, size * 8, white, 2, brightness)
        }
      }
    }
    if (count)
      for (const a of [positions, colors, settings]) {
        if (!(a instanceof BufferAttribute)) continue
        a.clearUpdateRanges()
        a.addUpdateRange(0, count * 3)
        a.needsUpdate = true
      }
    geo.setDrawRange(0, count)
    return show === 'aurora' ? Math.min(1, age / 1.4, (10 - age) / 1.9) : 0
  }
  return { points, play, scatter, draw }
}
