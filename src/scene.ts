import { photoUrl } from './api'
import { pendant, ornamentArt } from './ornament'
import { inscription } from './inscription'
import { $, portrait, reduced, cap } from './dom'
import { kinds, hangingScale, type Wish } from './model'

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
  [796, 227, 428, 632, -9, 0.88],
  [875, 253, 512, 659, 9, 0.87],
  [756, 307, 386, 715, -12, 0.9],
  [857, 332, 493, 747, 6, 0.93],
  [710, 381, 341, 798, -10, 0.94],
  [810, 396, 442, 821, 7, 0.91],
  [947, 385, 585, 803, 10, 0.93],
  [675, 465, 302, 883, 6, 0.98],
  [775, 468, 402, 897, -13, 1],
  [875, 451, 513, 873, -9, 1],
  [986, 475, 630, 902, 13, 0.98],
  [651, 545, 275, 985, -11, 0.98],
  [792, 546, 427, 985, 6, 1],
  [919, 532, 558, 965, 14, 0.99],
  [1029, 547, 673, 981, 8, 1],
  [616, 615, 239, 1055, -9, 0.98],
  [752, 616, 379, 1056, 6, 1],
  [889, 603, 535, 1043, -7, 1],
  [1037, 626, 685, 1060, -8, 0.98],
  [585, 695, 205, 1148, -11, 0.98],
  [702, 682, 332, 1131, 6, 1],
  [832, 675, 470, 1122, -7, 1],
  [956, 694, 596, 1142, 9, 1],
  [1082, 700, 726, 1153, 13, 0.98],
]
const order = [9, 4, 14, 16, 1, 22, 7, 6, 12, 3, 18, 20, 0, 17, 11, 10, 5, 23, 2, 15, 8, 21, 13, 19]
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
    const scale = hangingScale(wish.shape, wish.kind) * (shape ? 9.9 : wish.kind === 'gift' ? 7.9 : 8.3)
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
