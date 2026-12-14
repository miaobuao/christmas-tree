import { PerspectiveCamera } from 'three'
import { $, cap, reduced } from '../dom'
import { icon } from '../icons'
import { turn } from './geometry'
import { radius } from './tree'

// Pointer events are shared by the stage and the projected button targets.
// Keep clicks distinct from drags even if a moving branch crosses a finger.
export function orbit(
  stage: HTMLElement,
  redraw: () => void,
  scatter: (x: number, y: number, trail: boolean) => void,
) {
  const camera = new PerspectiveCamera(39, 1, 0.1, 180)
  const spin = $('#spin')
  const sheet = $<HTMLDialogElement>('#sheet')
  const minus = $<HTMLButtonElement>('#minus'),
    plus = $<HTMLButtonElement>('#plus')
  let maxZoom = 5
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
    zoom = cap(value, 1, maxZoom)
    minus.disabled = zoom <= 1
    plus.disabled = zoom >= maxZoom
    document.body.classList.toggle('zoomed', zoom > 1.1)
    redraw()
  }
  const frameHeight = () => Math.max(innerHeight < 560 ? 12.1 : 11.16, (7.53 * innerHeight) / innerWidth)
  const center = () => 3.76 - Math.max(0, 0.8 - innerWidth / innerHeight) * 1.24
  const vertical = (z: number) => 0.46 + Math.min(3.45, (z - 1) * 2.12)
  function zoomAt(value: number, x: number, y: number) {
    const old = zoom
    setZoom(value)
    if (old === zoom) return
    // Move the viewing axis towards the branch under the pinch midpoint.
    // Approximate its depth using the local radius of the cone.
    const h = center() + lift * vertical(old)
    const dy = (0.5 - y / innerHeight) * frameHeight()
    const r = Math.max(0.8, radius(h + dy / old) + 0.36)
    const shift = (1 / old - 1 / zoom) * (1 - r / 15.85)
    angle += (((x - innerWidth / 2) / innerHeight) * frameHeight() * shift) / r
    lift = zoom === 1 ? 0 : cap((h - center() + dy * shift) / vertical(zoom), -1, 1)
  }
  function range(limit: number) {
    if (maxZoom === limit) return
    maxZoom = limit
    setZoom(zoom)
  }
  function home() {
    rotate(false)
    angle = Math.round(yaw / turn) * turn
    lift = 0
    setZoom(1)
  }
  function reveal({ angle: azimuth, y, depth }: { angle: number; y: number; depth: number }) {
    rotate(false)
    const delta = azimuth - yaw
    if (maxZoom > 5 || Math.cos(delta) < 0.4) angle = yaw + Math.atan2(Math.sin(delta), Math.cos(delta))
    lift = 0
    if (maxZoom > 5) {
      // Centre a new wish even on a densely populated tree. The point is
      // on the near surface, in front of the camera's usual look-at axis.
      const t = (radius(y) + depth) / 15.85
      const dy = y - center() * (1 - t) - 2.64 * t
      lift = cap(dy / (vertical(maxZoom) * (1 - t) + (dy > 0 ? 3.86 : 0.84) * t), -1, 1)
    }
    setZoom(maxZoom > 5 ? maxZoom : 1)
  }
  minus.onclick = () => setZoom(zoom / 1.32)
  plus.onclick = () => setZoom(zoom * 1.32)
  $('#reset').onclick = home
  setZoom(1)
  stage.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoomAt(zoom * Math.exp(-e.deltaY * 0.00158), e.clientX, e.clientY)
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
    if (auto && !(e.target as Element).closest('.pendant')) rotate(false)
  }
  stage.onpointermove = (e) => {
    const prev = points.get(e.pointerId)
    if (!prev) {
      if (e.pointerType === 'mouse') scatter(e.clientX, e.clientY, true)
      return
    }
    if (auto) rotate(false)
    const span = points.size === 2 ? distance() : 0
    points.set(e.pointerId, e)
    if (span > 3) {
      dragged = true
      const [a, b] = [...points.values()]
      zoomAt((zoom * distance()) / span, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2)
      return
    }
    if (!dragged && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 5) return
    dragged = true
    stage.classList.add('dragging')
    document.body.classList.add('explored')
    angle -=
      ((e.clientX - prev.clientX) * 4.85) /
      (Math.max(innerWidth, 400) * Math.max(Math.sqrt(scale), scale / 2.24))
    lift = cap(
      lift + ((e.clientY - prev.clientY) * 2.4) / (innerHeight * Math.max(Math.sqrt(scale), scale / 2.24)),
      -1,
      1,
    )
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
      angle += (e.key === 'ArrowLeft' ? -0.41 : 0.41) / Math.max(1, zoom / 5)
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      lift = cap(lift + (e.key === 'ArrowUp' ? 0.21 : -0.21) / Math.max(1, zoom / 5), -1, 1)
      redraw()
    } else if (e.key === '+' || e.key === '=') setZoom(zoom * 1.32)
    else if (e.key === '-') setZoom(zoom / 1.32)
    else if (e.key === 'Home') home()
  })
  sheet.addEventListener('close', redraw)
  function update(dt: number) {
    const rotating = auto && !(sheet.open && reduced.matches)
    if (rotating) angle += (dt * (sheet.open ? 0.048 : 0.119)) / Math.max(1, scale / 5)
    const k = reduced.matches || (dragged && points.size > 0) ? 1 : 1 - Math.exp(-dt * 12)
    const damp = (a: number, b: number) => (Math.abs(b - a) < 0.00031 ? b : a + (b - a) * k)
    yaw = damp(yaw, angle)
    pitch = damp(pitch, lift)
    scale = damp(scale, zoom)
    const aspect = innerWidth / innerHeight
    camera.aspect = aspect
    const frame = frameHeight()
    const distance = 15.85
    // Vary focal length to keep the tree inside a portrait frame without
    // walking the camera through the village behind the viewer.
    camera.fov = (2 * Math.atan((frame * 0.5) / distance / scale) * 180) / Math.PI
    const target = center() + pitch * vertical(scale)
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
  function printFrame() {
    // Preserve the live azimuth, tilt and zoom, even on a tall phone.
    camera.aspect = 1
    camera.fov = (2 * Math.atan(5.36 / 15.85 / scale) * 180) / Math.PI
    camera.lookAt(0, 3.95 + pitch * vertical(scale), 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  return { camera, home, reveal, range, update, printFrame }
}
