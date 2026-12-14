import { photoUrl } from './api'
import { pendant, ornamentArt } from './ornament'
import { inscription } from './inscription'
import { $, portrait, reduced, cap } from './dom'
import { kinds, type Wish } from './model'

function art(wish: Wish) {
  if (wish.kind === 'photo') return photoUrl(wish.id, true)
  const variant = wish.id % 2
  const file =
    wish.kind === 'gift' ? (wish.gift === 'firework' ? 'champagne' : 'ruby') : variant ? 'letter' : 'wish'
  return `/art/${file}.webp`
}

export const illustrations = { art, postcard: () => '/art/noel-lights.webp' }

// Anchors measured on each plate, in its own coordinate system. Last two
// values are base angle in degrees and relative size.
const branches = [
  [786, 281, 422, 692, -12, 0.9],
  [899, 356, 534, 776, 9, 0.93],
  [704, 426, 335, 845, -11, 1],
  [832, 492, 468, 916, 8, 1],
  [976, 501, 609, 928, 11, 1.04],
  [638, 609, 271, 1039, -8, 1.05],
  [935, 667, 577, 1116, 9, 1.05],
  [779, 634, 414, 1065, -7, 1],
  [1082, 681, 713, 1123, 13, 0.95],
]
const order = [8, 3, 2, 4, 6, 7, 0, 1, 5]
const frame = $('#frame')
const world = $('#world')
const layer = $('#ornaments')

export function hang(items: Wish[], open: (wish: Wish, branch: HTMLElement) => void) {
  const used = new Set<number>()
  const existing = new Map(Array.from(layer.children, (el) => [Number((el as HTMLElement).dataset.id), el]))
  const assigned = new Map<number, number>()
  for (const { id } of items.slice(0, branches.length)) {
    const start = (id - 1) % order.length
    let slot = start
    while (used.has(order[slot])) slot = (slot + 1) % order.length
    used.add(order[slot])
    assigned.set(id, order[slot])
  }
  for (const wish of items) {
    const index = assigned.get(wish.id)
    if (index === undefined) continue
    const [x, y, px, py, angle, size] = branches[index]
    const shape = pendant(wish)
    const item = (existing.get(wish.id) as HTMLButtonElement) || document.createElement('button')
    if (!existing.has(wish.id)) {
      item.className = 'ornament'
      item.dataset.id = String(wish.id)
      item.dataset.kind = wish.kind
      item.dataset.shape = shape ?? 'classic'
      const label = `${wish.author}的${kinds[wish.kind]}`
      item.setAttribute('aria-label', label)
      const img = `<img class="${wish.kind === 'photo' ? '' : 'item'}" draggable="false" alt="" src="${art(wish)}">`
      item.innerHTML = `<span class="hang">${
        shape
          ? ornamentArt(shape, wish.kind === 'photo' ? art(wish) : undefined, 'item')
          : wish.kind === 'photo'
            ? `<span class="item instant">${img}</span>`
            : img
      }</span><span class="caption"></span>`
      if (wish.kind === 'photo' && wish.text) {
        if (!shape) $('.instant', item).append(inscription(wish.text))
        item.setAttribute('aria-description', wish.text)
      }
      $('.caption', item).textContent = label
      layer.append(item)
    }
    item.onclick = () => open(wish, item)
    existing.delete(wish.id)
    const scale = shape ? 9.8 : { message: 8.3, gift: 7.5, photo: 7.6 }[wish.kind]
    item.style.cssText = `left:${100 * (portrait.matches ? px / 941 : x / 1672)}%;
      top:${100 * (portrait.matches ? py / 1672 : y / 941)}%; --angle:${angle}deg;
      --size:${scale * size}; --period:${2.5 + (index % 4) * 0.36}s; --delay:${-index * 0.84}s`
  }
  existing.forEach((item) => item.remove())
}

export interface View {
  x: number
  y: number
  w: number
  h: number
  zoom: number
}

export function camera() {
  const view: View = { x: 0, y: 0, w: 1, h: 1, zoom: 1 }
  const minus = $<HTMLButtonElement>('#minus')
  const plus = $<HTMLButtonElement>('#plus')
  const maxZoom = 2.5
  let ox = 0,
    oy = 0,
    scale = 1,
    raf = 0
  function render(x: number, y: number, zoom: number) {
    scale = zoom
    // Limit panning to the magnified area so the whole tree is centered at 1x.
    ox = cap(x, -innerWidth * 0.34 * (zoom - 1), innerWidth * 0.34 * (zoom - 1))
    oy = cap(y, -innerHeight * 0.5 * (zoom - 1), innerHeight * 0.5 * (zoom - 1))
    frame.style.transform = `translate(-50%, -50%) translate(${ox}px, ${oy}px) scale(${scale})`
    const rect = frame.getBoundingClientRect()
    Object.assign(view, { x: rect.x, y: rect.y, w: rect.width, h: rect.height, zoom })
    if (reduced.matches) frame.dispatchEvent(new Event('viewchange'))
    document.body.classList.toggle('zoomed', zoom > 1.05)
    minus.disabled = scale <= 1
    plus.disabled = scale >= maxZoom
  }
  function move(to: number, cx = 0, cy = 0, animate = true) {
    cancelAnimationFrame(raf)
    const start = performance.now()
    const from = scale,
      x = ox,
      y = oy
    const target = cap(to, 1, maxZoom)
    function ease(t: number) {
      const p = reduced.matches || !animate ? 1 : cap((t - start) / 530, 0, 1)
      const z = target + (from - target) * (1 - p) ** 4
      render(cx + ((x - cx) * z) / from, cy + ((y - cy) * z) / from, z)
      if (p < 1) raf = requestAnimationFrame(ease)
    }
    ease(start)
  }
  const reset = () => move(1)
  $('#reset').onclick = reset
  minus.onclick = () => move(scale - 0.5)
  plus.onclick = () => move(scale + 0.5)
  world.onwheel = (e) => {
    if (e.ctrlKey) return
    e.preventDefault()
    move(scale * Math.exp(-e.deltaY * 0.0016), e.clientX - innerWidth / 2, e.clientY - innerHeight / 2, false)
  }
  const points = new Map<number, PointerEvent>()
  const span = () => {
    const [a, b] = [...points.values()]
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
  }
  let dragged = false
  let down: PointerEvent
  world.onpointerdown = (e) => {
    if (e.button !== 0) return
    cancelAnimationFrame(raf)
    if (!points.size) {
      dragged = false
      down = e
    }
    points.set(e.pointerId, e)
    ;(e.target as Element).setPointerCapture(e.pointerId)
  }
  world.onpointermove = (e) => {
    const prev = points.get(e.pointerId)
    if (!prev) return
    const pinch = points.size === 2
    const oldSpan = pinch ? span() : 0
    points.set(e.pointerId, e)
    if (pinch && oldSpan > 3) {
      dragged = true
      move((scale * span()) / oldSpan, 0, 0, false)
    } else if (scale > 1 && (dragged || Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 4)) {
      dragged = true
      world.classList.add('drag')
      render(ox + e.clientX - prev.clientX, oy + e.clientY - prev.clientY, scale)
    }
  }
  world.onlostpointercapture =
    world.onpointercancel =
    world.onpointerup =
      (e) => {
        points.delete(e.pointerId)
        if (!points.size) world.classList.remove('drag')
      }
  world.addEventListener(
    'click',
    (e) => {
      if (dragged && e.detail > 0) e.stopImmediatePropagation()
    },
    true,
  )
  new ResizeObserver(() => render(ox, oy, scale)).observe(frame)
  window.addEventListener('resize', () => render(ox, oy, scale))
  render(0, 0, 1)
  return { view, reset }
}
