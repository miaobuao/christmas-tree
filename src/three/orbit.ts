import { PerspectiveCamera } from 'three'
import { $, cap, reduced } from '../dom'
import { icon } from '../icons'
import { turn } from './geometry'

// Pointer events are shared by the stage and the projected button targets.
// Keep clicks distinct from drags even if a moving branch crosses a finger.
export function orbit(
  stage: HTMLElement,
  redraw: () => void,
  scatter: (x: number, y: number, trail: boolean) => void,
) {
  const camera = new PerspectiveCamera(39, 1, 0.1, 180)
  const spin = $('#spin')
  const minus = $<HTMLButtonElement>('#minus'),
    plus = $<HTMLButtonElement>('#plus')
  let angle = 0,
    lift = 0,
    zoom = 1
  let yaw = 0,
    pitch = 0,
    scale = 1
  let auto = false
  function rotate(on: boolean) {
    auto = on
    spin.innerHTML = icon(on ? 'pause' : 'spin')
    spin.title = on ? '暂停环绕' : '自动环绕'
    spin.setAttribute('aria-label', spin.title)
    spin.setAttribute('aria-pressed', String(on))
    redraw()
  }
  spin.onclick = () => rotate(!auto)
  function setZoom(value: number) {
    zoom = cap(value, 1, 2.24)
    minus.disabled = zoom <= 1
    plus.disabled = zoom >= 2.24
    document.body.classList.toggle('zoomed', zoom > 1.1)
    redraw()
  }
  function home() {
    rotate(false)
    angle = Math.round(yaw / turn) * turn
    lift = 0
    setZoom(1)
  }
  minus.onclick = () => setZoom(zoom - 0.32)
  plus.onclick = () => setZoom(zoom + 0.32)
  $('#reset').onclick = home
  setZoom(1)
  stage.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      setZoom(zoom * Math.exp(-e.deltaY * 0.00158))
    },
    { passive: false },
  )
  const points = new Map<number, PointerEvent>()
  let dragged = false,
    down: PointerEvent
  const distance = () => {
    const [a, b] = [...points.values()]
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
  }
  // Cancel the browser's fling gesture as well as native panning. A fast
  // swipe can otherwise consume the first tap on a control after the drag.
  stage.addEventListener(
    'touchmove',
    (e) => {
      if (e.cancelable) e.preventDefault()
    },
    { passive: false },
  )
  stage.onpointerdown = (e) => {
    if (e.button !== 0) return
    if (points.size === 0) {
      dragged = false
      down = e
    }
    points.set(e.pointerId, e)
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    if (auto) rotate(false)
  }
  stage.onpointermove = (e) => {
    const prev = points.get(e.pointerId)
    if (!prev) {
      if (e.pointerType === 'mouse') scatter(e.clientX, e.clientY, true)
      return
    }
    const span = points.size === 2 ? distance() : 0
    points.set(e.pointerId, e)
    if (span > 3) {
      dragged = true
      setZoom((zoom * distance()) / span)
      return
    }
    if (!dragged && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 5) return
    dragged = true
    stage.classList.add('dragging')
    document.body.classList.add('explored')
    angle -= ((e.clientX - prev.clientX) * 4.85) / Math.max(innerWidth, 400)
    lift = cap(lift + ((e.clientY - prev.clientY) * 2.4) / innerHeight, -1, 1)
    redraw()
  }
  stage.onlostpointercapture =
    stage.onpointerup =
    stage.onpointercancel =
      (e) => {
        points.delete(e.pointerId)
        if (!points.size) stage.classList.remove('dragging')
      }
  stage.addEventListener(
    'click',
    (e) => {
      if (dragged && e.detail > 0) {
        e.stopImmediatePropagation()
        return
      }
      if (!(e.target as HTMLElement).closest('button')) scatter(e.clientX, e.clientY, false)
    },
    true,
  )
  window.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]') || e.ctrlKey || e.altKey || e.metaKey) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      rotate(false)
      angle += e.key === 'ArrowLeft' ? -0.41 : 0.41
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      lift = cap(lift + (e.key === 'ArrowUp' ? 0.21 : -0.21), -1, 1)
      redraw()
    } else if (e.key === '+' || e.key === '=') setZoom(zoom + 0.32)
    else if (e.key === '-') setZoom(zoom - 0.32)
    else if (e.key === 'Home') home()
  })
  $('#sheet').addEventListener('close', redraw)
  function update(dt: number) {
    const rotating = auto && !document.querySelector('dialog[open]')
    if (rotating) angle += dt * 0.119
    const k = reduced.matches || (dragged && points.size > 0) ? 1 : 1 - Math.exp(-dt * 12)
    const damp = (a: number, b: number) => (Math.abs(b - a) < 0.00031 ? b : a + (b - a) * k)
    yaw = damp(yaw, angle)
    pitch = damp(pitch, lift)
    scale = damp(scale, zoom)
    const aspect = innerWidth / innerHeight
    camera.aspect = aspect
    const frame = Math.max(innerHeight < 560 ? 12.1 : 11.16, 7.53 / aspect)
    const distance = 15.85
    // Vary focal length to keep the tree inside a portrait frame without
    // walking the camera through the village behind the viewer.
    camera.fov = (2 * Math.atan((frame * 0.5) / distance / scale) * 180) / Math.PI
    const target = 3.76 - Math.max(0, 0.8 - aspect) * 1.24 + pitch * (0.46 + (scale - 1) * 2.12)
    camera.position.set(
      Math.sin(yaw) * distance,
      2.64 + pitch * (pitch > 0 ? 3.86 : 0.84),
      Math.cos(yaw) * distance,
    )
    camera.lookAt(0, target, 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return { yaw, active: rotating || yaw !== angle || pitch !== lift || scale !== zoom }
  }
  return { camera, home, update }
}
