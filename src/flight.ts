import { $, cap, reduced } from './dom'
import { ornamentArt, pendant } from './ornament'
import type { Wish } from './model'
import { inscription } from './inscription'
import { photoUrl } from './api'

export interface Lift {
  element: HTMLElement
  pose?: (progress: number) => void
  restore?: () => void
}

export interface LiveObject extends Lift {
  element: HTMLCanvasElement
  pose(progress: number): void
  rest(): void
  expand(value: boolean): void
  open(): void
  restore(): void
}

function copySubject(wish: Wish, source: HTMLElement): Lift {
  const shape = pendant(wish)
  if (shape) {
    const wrapper = document.createElement('div')
    wrapper.innerHTML = ornamentArt(shape, wish.kind === 'photo' ? photoUrl(wish.id, true) : undefined)
    return { element: wrapper }
  }
  return { element: source.cloneNode(true) as HTMLElement }
}

// Widen the square crop into the actual photo, keeping object-fit: cover
// throughout. A panoramic or portrait shot must never stretch or double up.
function develop(wish: Wish, print: HTMLElement): Lift {
  const sheet = document.createElement('div')
  sheet.className = 'instant'
  const full = $<HTMLImageElement>('.portrait img', print)
  const image = document.createElement('img')
  image.src = photoUrl(wish.id, true)
  image.alt = ''
  sheet.append(image)
  const ink = wish.text ? inscription(wish.text) : undefined
  if (ink) sheet.append(ink)
  const wrap = document.createElement('div')
  wrap.append(sheet)
  return {
    element: wrap,
    pose(t) {
      const open = smooth((t - 0.32) / 0.42)
      if (full.naturalWidth && image.src !== full.src) image.src = full.src
      const w = print.offsetWidth
      const margin = mix(0.06, (w - full.offsetWidth) / (2 * w), open)
      const top = mix(0.06, parseFloat(getComputedStyle(print).paddingTop) / w, open)
      const aspect = full.offsetHeight ? full.offsetWidth / full.offsetHeight : 1
      const endBottom = Math.min((print.offsetHeight - full.offsetHeight) / w - top, 0.46)
      const bottom = mix(ink ? 0.25 : 0.17, endBottom, open)
      sheet.style.padding = `${top * 100}% ${margin * 100}% ${bottom * 100}%`
      sheet.style.setProperty('--clip', String(1 - open))
      image.style.aspectRatio = String(mix(1, aspect, open))
      if (ink) {
        ink.style.opacity = String(1 - smooth((t - 0.42) / 0.26))
        ink.style.scale = String(1 - open * 0.63)
      }
    },
  }
}
const mix = (from: number, to: number, t: number) => from + (to - from) * t
function smooth(t: number) {
  const x = cap(t, 0, 1)
  return x * x * (3 - 2 * x)
}

// Keep one reversible timeline. Escape during takeoff reverses at that very
// frame. The anchor is measured again for a return after a resize or live post.
export function takeFlight(
  dialog: HTMLDialogElement,
  wish: Wish,
  branch: HTMLElement | undefined,
  model?: LiveObject,
  resumed = false,
) {
  const hero = $('.hero', dialog)
  function settle() {
    if (model) {
      hero.append(model.element)
      model.rest()
    }
  }
  if (reduced.matches || !branch?.isConnected || branch.hidden) {
    if (!model) return
    settle()
    return { dispose: () => model.restore(), returnToTree: () => dialog.close() }
  }
  const anchor = branch
  const source = $('.item', branch) ?? branch
  const print = hero.classList.contains('print')
  const letter = $('.letter', hero)
  const subject = print
    ? develop(wish, hero)
    : (model ?? copySubject(wish, source === branch ? $('img', hero) : source))
  const flyer = document.createElement('div')
  flyer.className = 'flight'
  flyer.setAttribute('aria-hidden', 'true')
  flyer.append(subject.element)
  dialog.append(flyer)
  branch.dataset.lifted = ''
  const sparks = Array.from({ length: 12 }, (_, i) => {
    const spark = document.createElement('i')
    spark.style.setProperty('--angle', i * 30 + 'deg')
    flyer.append(spark)
    return spark
  })
  let frame = 0,
    progress = resumed ? 1 : 0,
    returning = false,
    last = 0
  function draw() {
    const from = source.getBoundingClientRect()
    const to = hero.getBoundingClientRect()
    const p = progress
    const travel = 1 - (1 - p) ** 3
    const size = smooth(p / (letter ? 0.52 : 0.78))
    const reveal = print ? smooth((p - 0.7) / 0.25) : smooth((p - 0.56) / 0.44)
    const unfold = letter ? smooth((p - 0.49) / 0.43) : 0
    const seal = letter?.getBoundingClientRect()
    const cx = to.x + to.width / 2
    const cy = to.y + Math.min(to.height, Math.max(to.width * 0.85, innerHeight * 0.74)) / 2
    const endX = seal ? mix(cx, seal.x + seal.width / 2, unfold) : cx
    const endY = seal ? mix(cy, seal.y + seal.height / 2, unfold) : cy
    const arc = Math.sin(Math.PI * travel)
    const x = mix(from.x + from.width / 2, endX, travel)
    const y = mix(from.y + from.height / 2, endY, travel) - arc * Math.min(innerHeight * 0.073, 65)
    const tilt = Number.parseFloat(anchor.style.getPropertyValue('--angle')) || 0
    const width = mix(
      from.width,
      seal ? mix(Math.min(to.width, 340), seal.width, unfold) : print ? hero.offsetWidth : to.width,
      size,
    )
    const spin = tilt * (1 - travel) + Math.sin(p * Math.PI * 2) * 5 * (1 - p) - unfold * 8 - (print ? p : 0)
    flyer.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) rotate(${spin}deg) scale(${width / 384})`
    const fade = letter ? smooth((p - 0.83) / 0.16) : reveal
    if (!model) subject.element.style.opacity = String(1 - fade)
    if (letter) letter.style.opacity = String(fade)
    subject.pose?.(model || print ? p : size)
    for (const [i, spark] of sparks.entries()) {
      const life = cap((p - 0.1 - (i % 4) * 0.048) / 0.72, 0, 1)
      spark.style.transform = `rotate(var(--angle)) translateY(${-(110 + ((i * 17) % 100)) * (1.6 - life * 0.73)}px) scale(${Math.sin(life * Math.PI)})`
    }
    dialog.style.setProperty('--veil', String(smooth(p / 0.78)))
    dialog.style.setProperty('--ink', String(reveal))
    dialog.style.setProperty(
      '--settle',
      String(print ? 1 : 1 - 0.15 * (1 - size) + Math.sin(reveal * Math.PI) * 0.024),
    )
  }
  function tick(now: number) {
    const dt = last ? cap(now - last, 0, 65) : 0
    last = now
    progress = cap(progress + dt / (returning ? (model ? -770 : -510) : model ? 1160 : 820), 0, 1)
    if (returning && (progress === 0 || !anchor.isConnected || anchor.hidden)) {
      dialog.close()
      return
    }
    draw()
    if (progress === 1 && !returning) {
      settle()
      flyer.hidden = true
      dialog.classList.remove('flying')
      return
    }
    frame = requestAnimationFrame(tick)
  }
  function dispose() {
    cancelAnimationFrame(frame)
    delete anchor.dataset.lifted
    flyer.remove()
    subject.restore?.()
    dialog.classList.remove('flying')
    for (const prop of ['--ink', '--veil', '--settle']) dialog.style.removeProperty(prop)
  }
  if (resumed) {
    settle()
    flyer.hidden = true
  } else {
    dialog.classList.add('flying')
    draw()
    frame = requestAnimationFrame(tick)
  }
  return {
    dispose,
    returnToTree() {
      if (returning) return
      returning = true
      last = 0
      if (reduced.matches || !branch.isConnected || branch.hidden) {
        dialog.close()
        return
      }
      // The original shape and its frame must be visible before landing.
      dialog.classList.remove('expanded')
      $('#content', dialog).scrollTop = 0
      dialog.classList.add('flying')
      if (model) flyer.prepend(model.element)
      flyer.hidden = false
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(tick)
    },
  }
}
