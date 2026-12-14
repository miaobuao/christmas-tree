import { $, cap, reduced } from './dom'

export interface LiveObject {
  element: HTMLCanvasElement
  pose(progress: number): void
  rest(): void
  expand(value: boolean): void
  open(): void
  restore(): void
}

const mix = (from: number, to: number, t: number) => from + (to - from) * t
function smooth(t: number) {
  const x = cap(t, 0, 1)
  return x * x * (3 - 2 * x)
}

// One canvas travels from the projected branch into the reader and back.
// Escape during takeoff reverses the same timeline from the current frame.
export function takeFlight(
  dialog: HTMLDialogElement,
  model: LiveObject,
  branch: HTMLElement | undefined,
  resumed = false,
) {
  const hero = $('.hero', dialog)
  function settle() {
    hero.append(model.element)
    model.rest()
  }
  if (reduced.matches || !branch?.isConnected || branch.hidden) {
    settle()
    return { dispose: () => model.restore(), returnToTree: () => dialog.close() }
  }
  const anchor = branch
  const flyer = document.createElement('div')
  flyer.className = 'flight'
  flyer.setAttribute('aria-hidden', 'true')
  flyer.append(model.element)
  dialog.append(flyer)
  anchor.dataset.lifted = ''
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
    const from = anchor.getBoundingClientRect()
    const to = hero.getBoundingClientRect()
    const p = progress
    const travel = 1 - (1 - p) ** 3
    const size = smooth(p / 0.78)
    const reveal = smooth((p - 0.56) / 0.44)
    const arc = Math.sin(Math.PI * travel)
    const x = mix(from.x + from.width / 2, to.x + to.width / 2, travel)
    const y =
      mix(from.y + from.height / 2, to.y + to.height / 2, travel) - arc * Math.min(innerHeight * 0.073, 65)
    const width = mix(from.width, to.width, size)
    const spin = Math.sin(p * Math.PI * 2) * 5 * (1 - p)
    flyer.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) rotate(${spin}deg) scale(${width / 384})`
    model.pose(p)
    for (const [i, spark] of sparks.entries()) {
      const life = cap((p - 0.1 - (i % 4) * 0.048) / 0.72, 0, 1)
      spark.style.transform = `rotate(var(--angle)) translateY(${-(110 + ((i * 17) % 100)) * (1.6 - life * 0.73)}px) scale(${Math.sin(life * Math.PI)})`
    }
    dialog.style.setProperty('--veil', String(smooth(p / 0.78)))
    dialog.style.setProperty('--ink', String(reveal))
    dialog.style.setProperty('--settle', String(1 - 0.15 * (1 - size) + Math.sin(reveal * Math.PI) * 0.024))
  }
  function tick(now: number) {
    const dt = last ? cap(now - last, 0, 65) : 0
    last = now
    progress = cap(progress + dt / (returning ? -770 : 1160), 0, 1)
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
    model.restore()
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
      if (reduced.matches || !anchor.isConnected || anchor.hidden) {
        dialog.close()
        return
      }
      dialog.classList.remove('expanded')
      $('#content', dialog).scrollTop = 0
      dialog.classList.add('flying')
      flyer.prepend(model.element)
      flyer.hidden = false
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(tick)
    },
  }
}
