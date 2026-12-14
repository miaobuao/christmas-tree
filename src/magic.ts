import { $, cap, reduced, portrait } from './dom'
import { Bokeh, Glow, particles, Snow, Star, type RGB } from './particles'
import type { Show } from './model'
import type { View } from './scene'

const amber: RGB = [1, 0.48, 0.105]
const gold: RGB = [1, 0.76, 0.32]
const silk: RGB = [1, 0.92, 0.68]
const ice: RGB = [0.71, 0.86, 1]
const mint: RGB = [0.24, 1, 0.88]
const pink: RGB = [1, 0.3, 0.48]
const tau = Math.PI * 2
const rnd = Math.random
const fract = (x: number) => x - Math.floor(x)
const wave = (x: number) => Math.sin(x) * 0.5 + 0.5
const scatter = () => rnd() + rnd() + rnd() - 1.5

type Light = { x: number; y: number; phase: number; size: number }

// Find actual warm highlights, independent of the screen crop or zoom level.
// Brightest first with non-max suppression so every bulb has one halo.
function sampleLights(img: HTMLImageElement) {
  const thumb = document.createElement('canvas')
  const w = (thumb.width = Math.ceil(img.naturalWidth / 2))
  const h = (thumb.height = Math.ceil(img.naturalHeight / 2))
  const ctx = thumb.getContext('2d')!
  ctx.drawImage(img, 0, 0, w, h)
  const data = ctx.getImageData(0, 0, w, h).data
  const points: { x: number; y: number; intensity: number }[] = []
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = 4 * (x + y * w)
      if (data[i] > 248 && data[i + 1] > 188 && data[i + 2] < 248) {
        points.push({ x, y, intensity: data[i + 1] + data[i + 2] })
      }
    }
  const occupied = new Uint8Array(w * h)
  const lights: Light[] = []
  for (const { x, y, intensity } of points.sort((a, b) => b.intensity - a.intensity)) {
    if (occupied[x + w * y]) continue
    const spread = intensity > 430 ? 13 : 9
    for (let row = Math.max(y - spread, 0); row < Math.min(h, y + spread + 1); row++) {
      occupied.fill(1, row * w + Math.max(x - spread, 0), row * w + Math.min(x + spread + 1, w))
    }
    lights.push({
      x: (x + 0.5) / w,
      y: (y + 0.5) / h,
      phase: rnd() * tau,
      size: 12 + Math.max(0, intensity - 300) * 0.14,
    })
    if (lights.length === 520) break
  }
  return lights
}

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  start: number
  rgb: RGB
  size: number
  drag: number
  gravity: number
  glint: boolean
}

export function magic(view: View) {
  const canvas = $<HTMLCanvasElement>('#magic')
  const { put, flush, hasGPU } = particles(canvas)
  const img = $<HTMLImageElement>('#village')
  let lights: Light[] = []
  function sample() {
    if (img.naturalWidth) lights = sampleLights(img)
  }
  img.addEventListener('load', sample)
  sample()

  const snow = Array.from({ length: 1700 }, () => ({
    x: rnd(),
    y: rnd(),
    phase: rnd() * tau,
    z: rnd() ** 3,
    speed: 0.7 + rnd() * 0.6,
  }))
  const dust = Array.from({ length: 2300 }, () => ({
    t: rnd(),
    offset: scatter(),
    height: scatter(),
    speed: rnd(),
    phase: rnd() * tau,
    size: rnd() ** 4,
  }))
  const stars = Array.from({ length: 96 }, () => ({ x: rnd(), y: rnd() * 0.47, phase: rnd() * tau }))
  const sparks: Spark[] = []
  let time = 5,
    last = 0,
    raf = 0,
    quality = 1,
    slow = 0
  let show: Show | undefined,
    showStart = 0,
    nextBurst = 0
  // Time, screen coordinates, relative spread and tint of each blossom.
  const finale: [number, number, number, number, RGB][] = [
    [0.18, 0.24, 0.24, 1.05, gold],
    [0.71, 0.76, 0.3, 0.94, pink],
    [1.77, 0.66, 0.17, 0.87, ice],
    [2.3, 0.19, 0.29, 0.8, mint],
    [2.52, 0.34, 0.22, 0.91, gold],
    [3.47, 0.81, 0.22, 1.18, gold],
    [4.43, 0.3, 0.27, 1.1, pink],
    [4.95, 0.73, 0.22, 1.12, ice],
    [5.84, 0.18, 0.19, 0.76, gold],
    [6.13, 0.78, 0.31, 0.88, mint],
    [6.81, 0.35, 0.21, 0.84, ice],
    [7.28, 0.65, 0.2, 0.9, pink],
    [7.82, 0.19, 0.27, 1.22, gold],
    [7.98, 0.8, 0.27, 1.22, gold],
  ]
  let mx = 0,
    my = 0,
    drift = 0,
    lastX = 0,
    lastY = 0

  function flurries(w: number, h: number) {
    const n = Math.min(snow.length, (290 + w * h * 0.00086) * quality)
    for (let i = 0; i < n; i++) {
      const s = snow[i],
        z = s.z
      const wind =
        (Math.sin(time * 0.55 + s.phase) * 16 + Math.sin(time * 0.2 + s.x * 7) * 56 + drift * 26) * (0.2 + z)
      const x = fract(s.x + (time * (3 + 8 * z) + wind) / (w + 90)) * (w + 90) - 45
      const y = fract(s.y + (time * (10 + z * 72) * s.speed) / (h + 80)) * (h + 80) - 40
      const sparkle = wave(time * 1.7 + s.phase)
      if (z > 0.95) {
        put(x, y, 12 + 490 * (z - 0.95), ice, 0.125 + 0.22 * sparkle, Bokeh)
      } else {
        put(x, y, 1.5 + z * 7.8, ice, (0.43 + sparkle * 0.58) * (1 - z * 0.42), Snow)
      }
    }
    for (const s of stars) {
      const shine = wave(time * 0.92 + s.phase) ** 12
      put(s.x * w, s.y * h, 5 + shine * 18, ice, shine * 0.76, Star)
    }
  }

  function illuminate() {
    const k = Math.min(1.4, view.h / 900)
    for (let i = 0; i < lights.length; i++) {
      const bulb = lights[i]
      const x = view.x + bulb.x * view.w,
        y = view.y + bulb.y * view.h
      const pulse = wave(time * 1.6 + bulb.phase + wave(time * 0.56) * 4) ** 3
      const size = k * bulb.size
      put(x, y, size * 1.75, amber, 0.14 + pulse * 0.35, Glow)
      put(x, y, size * 0.32, silk, 0.08 + pulse * 0.72, Snow)
      if (i % 4 === 0 && pulse > 0.3) put(x, y, size * 1.6, gold, pulse * 0.85, Star)
    }
    const top = portrait.matches ? 0.308 : 0.114
    const x = view.x + view.w * 0.5,
      y = view.y + view.h * top
    const radius = view.h * (portrait.matches ? 0.105 : 0.158)
    const shimmer = wave(time * 1.9)
    put(x, y, radius * 1.42, amber, 0.24 + shimmer * 0.14, Glow)
    put(x, y, radius * 0.34, silk, 0.6, Glow)
    put(x, y, radius * (1.2 + 0.45 * shimmer), silk, 0.87, Star)
    // A projected helix. Hide particles behind the boughs while letting the
    // outer edges of each turn peek out on both sides of the silhouette.
    const bottom = portrait.matches ? 0.747 : 0.803
    const spread = portrait.matches ? 0.479 : 0.26
    // Narrow, drifting filaments under the individual flecks of gold.
    const steps = hasGPU ? 2400 : 1100
    for (let i = 0; i < steps; i++) {
      const p = i / steps
      const a = p * 3.15 * tau + time * 0.095 - 0.45
      const z = Math.cos(a)
      if (z < -0.66) continue
      const r = (p * 0.9 + 0.12) * spread
      const px = x + Math.sin(a) * r * view.w
      const py = y + (p + 0.026 * z * p) * view.h * (bottom - top)
      const wavelet = wave(p * 27 + time * 2.3)
      const strength =
        Math.min(1, p * 15, (1 - p) * 11, (z + 0.66) * 3) * (0.12 + wavelet * 0.24) * (1 - 0.48 * Math.abs(z))
      put(px, py, 2.85 * k, gold, strength)
      put(px, py + k * (5 + 4 * Math.sin(a * 2.5 + time)), 1.7 * k, silk, strength * 0.55)
      if (i % 4 === 0) put(px, py, 18 * k, amber, strength * 0.38, Glow)
    }
    const n = dust.length * quality
    for (let i = 0; i < n; i++) {
      const d = dust[i]
      const p = fract(d.t - time * (0.014 + d.speed * 0.004))
      const angle = p * 3.15 * tau + time * 0.095 - 0.45
      const z = Math.cos(angle)
      const edge = Math.sin(angle)
      if (z < -0.12 && Math.abs(edge) < 0.84) continue
      const radius = (p * 0.9 + 0.12) * spread
      const ox = (edge * radius + d.offset * 0.049 * spread) * view.w
      const oy = (p + 0.026 * z * p + d.height * 0.026) * view.h * (bottom - top)
      const glint = wave(time * (2 + d.speed * 2) + d.phase)
      const strength = Math.min(1, p * 20, (1 - p) * 10) * (0.24 + 0.76 * glint) * (z < 0 ? 0.68 : 1)
      put(x + ox, y + oy, (1.35 + d.size * 3.25) * k, d.speed < 0.55 ? gold : silk, strength * 0.97)
      if (d.size > 0.78) put(x + ox, y + oy, 12 * k, amber, strength * 0.47, Glow)
      if (d.size > 0.91 && glint > 0.74) put(x + ox, y + oy, 27 * k, silk, strength, Star)
    }
  }
  function meteor(x: number, y: number, age: number, size: number, color: RGB) {
    if (age < 0 || age > 1) return
    const intensity = Math.sin(age * Math.PI)
    const dist = size * (1 - (1 - age) ** 1.5)
    x -= dist
    y += dist * 0.41
    const steps = Math.min(310, Math.ceil(size * 0.5))
    for (let j = 0; j < steps; j++) {
      const k = j / steps
      const dx = k * size * 0.45
      put(x + dx, y - dx * 0.41, 3.25 - k * 2, color, (1 - k) ** 3 * intensity)
      if (j % 3 === 0) put(x + dx, y - dx * 0.41, 13, color, (1 - k) ** 4 * intensity * 0.27, Glow)
    }
    put(x, y, 34, silk, intensity, Star)
    put(x, y, 21, color, intensity, Glow)
  }

  function burst(x: number, y: number, power = 1, color: RGB = gold) {
    const speed = power * Math.min(innerWidth, innerHeight) * 0.385
    const many = power > 0.7
    const count = Math.round((many ? 188 : 78) * quality)
    for (let i = 0; i < count; i++) {
      const a = ((i + scatter() * 0.55) * tau) / count
      const v = speed * (i % 3 === 0 ? 0.99 + rnd() * 0.1 : Math.sqrt(1 - rnd() ** 2) * (0.4 + 0.52 * rnd()))
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        start: time + rnd() * 0.06,
        life: (0.9 + rnd() * 1.32) * (many ? 1 : 0.65),
        rgb: i % 5 === 0 ? silk : color,
        size: 1.8 + rnd() * 3,
        drag: 1.67,
        gravity: many ? 57 : 126,
        glint: i % 11 === 0,
      })
    }
    if (sparks.length > 2300) sparks.splice(0, sparks.length - 2300)
  }

  function renderSparks() {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]
      const t = time - s.start
      if (t < 0) continue
      if (t > s.life) {
        sparks.splice(i, 1)
        continue
      }
      const life = 1 - t / s.life
      // Analytic drag and fall keep the trajectories stable at any frame rate.
      const travel = (1 - Math.exp(-t * s.drag)) / s.drag
      const x = s.x + s.vx * travel,
        y = s.y + s.vy * travel + s.gravity * t * t * 0.5
      const strength = Math.min(1, life * 1.6) * (0.72 + 0.34 * wave(t * 17 + s.vy))
      put(x, y, s.size, s.rgb, strength)
      put(x, y, s.size * 4, s.rgb, strength * 0.5, Glow)
      if (s.glint) put(x, y, s.size * 7, silk, strength * 0.9, Star)
      if (s.drag < 2) {
        const segments = hasGPU ? 23 : 9
        for (let j = 1; j <= segments; j++) {
          const fraction = j / segments
          const past = t - fraction * Math.min(0.38, t)
          const distance = (1 - Math.exp(-past * s.drag)) / s.drag
          put(
            s.x + s.vx * distance,
            s.y + s.vy * distance + s.gravity * past * past * 0.5,
            s.size * (1 - 0.55 * fraction),
            fraction < 0.67 ? s.rgb : gold,
            strength * 0.69 * (1 - fraction),
          )
        }
      }
    }
  }

  function spectacle(w: number, h: number) {
    const t = time - showStart
    const size = Math.min(w * 0.55, h * 0.74)
    if (show === 'meteor') {
      for (let i = 0; i < 38; i++) {
        meteor(
          (0.12 + fract(i * 0.382) * 1.15) * w,
          (i % 6) * h * 0.072 - 0.12 * h,
          (t - i * 0.194) * (0.5 + (i % 5) * 0.12),
          size * (0.7 + (i % 3) * 0.2),
          i % 4 === 0 ? gold : ice,
        )
      }
    } else if (show === 'firework') {
      if (nextBurst < finale.length && t >= finale[nextBurst][0]) {
        const [, x, y, power, rgb] = finale[nextBurst++]
        burst(x * w, y * h, power, rgb)
      }
      for (const [start, x, y, , rgb] of finale) {
        const age = t - start
        if (age >= 0 && age < 0.7) {
          put(x * w, y * h, size * 0.56, rgb, 0.42 * Math.exp(-age * 6), Glow)
          put(x * w, y * h, 147, silk, Math.exp(-age * 9), Star)
        }
      }
    } else if (show === 'aurora') {
      for (let i = 0; i < 540 * quality; i++) {
        const d = dust[i]
        const p = fract(d.t - t * 0.035)
        const y =
          (0.18 + 0.044 * Math.sin(p * 7 + t * 0.9) + 0.03 * Math.sin(p * 15 - t) + d.height * 0.09) * h
        const a = Math.sin((t * Math.PI) / 10) * wave(d.phase + t * 1.9)
        put(p * w, y, 5 + d.size * 33, i % 2 ? mint : ice, a * 0.4, Glow)
        put(p * w, y, d.size * 3, i % 2 ? mint : ice, a)
      }
    } else if (!show) {
      // A lone shooting star passes the moon every few seconds.
      meteor(0.76 * w, 0.054 * h, ((time + 8.03) % 13) / 2.15, Math.min(size * 0.65, w * 0.31), silk)
    }
  }

  function draw(now: number) {
    const dt = last ? now - last : 16
    last = now
    time += Math.min(dt, 64) * 0.001
    if (dt > 32) slow++
    else slow = Math.max(0, slow - 1)
    if (slow > 18 && quality > 0.52) {
      quality *= 0.78
      slow = 0
    }
    drift += (mx - drift) * 0.04
    const w = innerWidth,
      h = innerHeight
    illuminate()
    flurries(w, h)
    spectacle(w, h)
    renderSparks()
    flush(view, show === 'aurora' ? time - showStart : -1)
    if (!document.hidden && !reduced.matches) raf = requestAnimationFrame(draw)
  }

  function restart() {
    cancelAnimationFrame(raf)
    last = 0
    if (!document.hidden) raf = requestAnimationFrame(draw)
  }
  if (!hasGPU) quality = 0.65
  restart()
  document.addEventListener('visibilitychange', restart)
  reduced.addEventListener('change', restart)
  window.addEventListener('resize', restart)
  img.addEventListener('load', restart)
  $('#frame').addEventListener('viewchange', restart)
  $('#world').addEventListener('pointermove', (e) => {
    mx = (e.clientX / innerWidth - 0.5) * 2
    my = (e.clientY / innerHeight - 0.5) * 2
    if (reduced.matches || sparks.length > 1950 || Math.hypot(e.clientX - lastX, e.clientY - lastY) < 5)
      return
    lastX = e.clientX
    lastY = e.clientY
    for (let i = 0; i < 3; i++) {
      sparks.push({
        x: lastX + scatter() * 9,
        y: lastY + scatter() * 8,
        vx: scatter() * 45 - mx * 18,
        vy: scatter() * 57 - my * 16,
        size: 2 + rnd() * 2,
        start: time,
        life: 0.4 + rnd() * 0.6,
        drag: 2.2,
        gravity: 72,
        rgb: gold,
        glint: i === 0,
      })
    }
  })

  let endTimer = 0
  function play(kind: Show) {
    show = kind
    canvas.dataset.show = kind
    showStart = time
    nextBurst = 0
    sparks.length = 0
    const sky = $('#aurora')
    sky.hidden = true
    if (kind === 'aurora' && !hasGPU) {
      void sky.offsetWidth
      sky.hidden = false
    }
    document.body.classList.add('showing')
    if (reduced.matches) {
      if (kind === 'firework') {
        burst(0.26 * innerWidth, 0.25 * innerHeight, 1)
        nextBurst = finale.length
        time += 0.6
      } else time += 1.7
      restart()
    }
    clearTimeout(endTimer)
    endTimer = window.setTimeout(() => {
      show = undefined
      delete canvas.dataset.show
      sky.hidden = true
      document.body.classList.remove('showing')
      if (reduced.matches) {
        sparks.length = 0
        restart()
      }
    }, 10000)
  }
  return {
    play,
    glitter(x: number, y: number) {
      if (!reduced.matches) burst(x, y, cap(420 / innerHeight, 0.28, 0.48))
    },
  }
}
