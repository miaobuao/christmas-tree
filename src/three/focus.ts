import { Euler, LinearSRGBColorSpace, PerspectiveCamera, Quaternion, Scene, WebGLRenderer } from 'three'
import type { LiveObject } from '../flight'
import type { Wish } from '../model'
import { $, cap, reduced } from '../dom'
import { surfaces } from './surface'
import type { AdaptiveQuality } from './quality'
import type { keepsake } from './keepsake'
import { reading, ease } from './reading'

// One clear drawing buffer follows the object in front of the defocused
// scene. It stays mounted, lit and interactive while the wish is being read.
export function closeups(camera: PerspectiveCamera, quality: AdaptiveQuality) {
  const studio = new Scene()
  const light = surfaces(true)
  const lens = new PerspectiveCamera(20, 1, 0.04, 30)
  lens.position.z = 3.55
  let renderer: WebGLRenderer | undefined

  return (wish: Wish, source?: ReturnType<typeof keepsake>): LiveObject => {
    if (!renderer) {
      renderer = new WebGLRenderer({ alpha: true, antialias: true })
      renderer.outputColorSpace = LinearSRGBColorSpace
      renderer.setClearColor(0, 0)
    }
    const target = renderer
    const element = target.domElement
    const hero = $('#sheet .hero')
    element.className = 'sculpture'
    element.setAttribute('aria-hidden', 'true')
    const gift = wish.kind === 'gift'
    const letter = wish.kind === 'message' && (!wish.shape || wish.shape === 'classic')
    const start = source
      ? camera.quaternion.clone().invert().multiply(source.mesh.getWorldQuaternion(new Quaternion()))
      : new Quaternion()
    const end = new Quaternion().setFromEuler(
      gift ? new Euler(0.282, -0.46, -0.074) : new Euler(0.076, letter ? -0.247 : -0.17, -0.068),
    )
    const span = gift ? 1.23 : letter ? 1.238 : 1.205
    lens.fov = (2 * Math.atan(span / (2 * lens.position.z)) * 180) / Math.PI
    lens.updateProjectionMatrix()
    let t = 0,
      frame = 0,
      last = 0,
      phase = 0,
      hold = false,
      stopped = false
    let dx = 0,
      dy = 0,
      x = 0,
      y = 0,
      zoom = 0,
      goal = 0,
      opening = 0
    function refresh() {
      if (!frame && !stopped && !document.hidden) frame = requestAnimationFrame(update)
    }
    const model = reading(wish, light, source, refresh)
    studio.add(model.group)
    let scale = quality.current.scale
    function paint() {
      if (scale !== quality.current.scale) resize()
      const p = ease(t / 0.83)
      const wave = reduced.matches ? 0 : Math.sin(phase * 0.97)
      const sway = 0.043 * wave
      const q = 1 - 0.93 * zoom
      const root = model.group
      root.position.y = p * wave * 0.009
      root.quaternion.slerpQuaternions(start, end, p)
      root.rotateY(0.44 * Math.sin(Math.PI * p) + p * (x + sway) * q)
      root.rotateX(-0.14 * Math.sin(Math.PI * p) + p * (y + 0.023 * wave) * q)
      root.rotateZ(0.014 * wave * p)
      // Leave space for the nearer corners at steep viewing angles.
      const margin = 0.06 * ease((Math.abs(x) - 0.35) / 0.8) * p * q
      root.scale.setScalar(1 + 0.17 * (1 - p) - margin)
      model.pose(t, zoom, opening, sway)
      target.render(studio, lens)
    }
    function update(now: number) {
      frame = 0
      if (stopped || document.hidden) return
      const dt = last ? cap((now - last) / 1000, 0, 0.066) : 0.016
      last = now
      if (hold) {
        if (!reduced.matches) phase += dt
        const f = reduced.matches ? 1 : 1 - Math.exp(-dt * 10)
        x += (dx - x) * f
        y += (dy - y) * f
        zoom += cap(goal - zoom, -dt * 3, dt * 3)
        if (opening) opening = Math.min(1, opening + dt / 0.46)
      }
      paint()
      if (hold && !reduced.matches) refresh()
    }
    function resize() {
      scale = quality.current.scale
      const resolution = cap(
        Math.round(hero.clientWidth * Math.max(1.65, devicePixelRatio)),
        576,
        Math.round(1280 * scale),
      )
      if (element.width !== resolution) target.setSize(resolution, resolution, false)
      refresh()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(hero)
    resize()
    let drag: PointerEvent | undefined
    let moved = false
    const abort = new AbortController()
    const { signal } = abort
    hero.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0) return
        drag = e
        moved = false
        hero.setPointerCapture(e.pointerId)
      },
      { signal },
    )
    hero.addEventListener(
      'pointermove',
      (e) => {
        if (!hold) return
        const box = hero.getBoundingClientRect()
        if (drag) {
          const mx = e.clientX - drag.clientX,
            my = e.clientY - drag.clientY
          if (Math.hypot(mx, my) > 5) moved = true
          dx = cap((mx / box.width) * 3.75, -1.18, 1.18)
          dy = cap((my / box.height) * 2.1, -0.64, 0.64)
        } else if (!reduced.matches && e.pointerType === 'mouse') {
          dx = ((e.clientX - box.left) / box.width - 0.5) * 0.53
          dy = ((e.clientY - box.top) / box.height - 0.5) * 0.32
        }
        refresh()
      },
      { signal },
    )
    const center = () => {
      drag = undefined
      dx = dy = 0
      refresh()
    }
    for (const event of ['pointerup', 'pointercancel', 'pointerleave'])
      hero.addEventListener(event, center, { signal })
    hero.addEventListener(
      'click',
      (e) => {
        if (moved && e.detail) {
          e.stopImmediatePropagation()
          moved = false
        }
      },
      { capture: true, signal },
    )
    document.addEventListener('visibilitychange', refresh, { signal })
    reduced.addEventListener('change', refresh, { signal })
    element.addEventListener('webglcontextrestored', refresh, { signal })
    return {
      element,
      pose(progress) {
        hold = false
        t = progress
        if (progress < 1) zoom = Math.min(zoom, ease((progress - 0.66) / 0.34))
        paint()
      },
      rest() {
        t = 1
        hold = true
        paint()
        refresh()
      },
      expand(value) {
        goal = value ? 1 : 0
        if (reduced.matches) zoom = goal
        refresh()
      },
      open() {
        opening = 0.001
        refresh()
      },
      restore() {
        stopped = true
        abort.abort()
        observer.disconnect()
        cancelAnimationFrame(frame)
        model.dispose()
        element.remove()
        // Retain the shared renderer, release the large multisampled buffer.
        target.setSize(1, 1, false)
      },
    }
  }
}
