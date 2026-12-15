const original = {
  snow: 1,
  shadows: 1,
  skySamples: 9,
  optics: 'full',
  sparseForest: false,
  thinNeedles: false,
} as const
const levels = [
  { ...original, name: 'full', scale: 1 },
  { ...original, name: 'balanced', scale: 0.85 },
  {
    name: 'light',
    scale: 0.72,
    snow: 0.57,
    shadows: 0.5,
    skySamples: 6,
    optics: 'soft',
    sparseForest: true,
    thinNeedles: false,
  },
  {
    name: 'minimal',
    scale: 0.6,
    snow: 0.32,
    shadows: 0,
    skySamples: 4,
    optics: 'off',
    sparseForest: true,
    thinNeedles: true,
  },
] as const
export type Quality = (typeof levels)[number]

// Only a lost context survives a manual reload, briefly and in this tab.
// A slow frame, a small screen or a low core count never affects the next visit.
const light = 2
const lowest = levels.length - 1
const key = 'winter:context-loss'
const lifetime = 120_000
export function retryLevel(): number {
  try {
    const { expires, level } = JSON.parse(sessionStorage.getItem(key) || '{}')
    const remaining = expires - Date.now()
    if (remaining > 0 && remaining <= lifetime && (level === light || level === lowest)) return level
    if (expires) sessionStorage.removeItem(key)
  } catch {
    // Storage may be blocked in an embedded browser.
  }
  return 0
}
export function rememberLoss(level: number) {
  try {
    if (level) sessionStorage.setItem(key, JSON.stringify({ level, expires: Date.now() + lifetime }))
    else sessionStorage.removeItem(key)
  } catch {
    // In-place recovery still works without storage.
  }
}

// Only feed consecutive frames of active animation. Count in two-second
// windows and drop each window's worst frame (shader compile, photo decode).
export class AdaptiveQuality {
  private warmup = 2000
  private elapsed = 0
  private worst = 0
  private frames = 0
  private slow = 0
  private stable = 0
  private probeWindows = 0
  private delay = levels.map(() => 8)

  constructor(private level = 0) {
    if (level) this.delay[level] = 30
  }
  get current() {
    return levels[this.level]
  }
  reset() {
    this.warmup = 2000
    this.elapsed = this.worst = this.frames = this.slow = this.stable = 0
  }
  lost() {
    this.level = Math.min(lowest, Math.max(light, this.level + 1))
    this.delay[this.level] = Math.min(120, Math.max(30, this.delay[this.level] * 2))
    this.reset()
    this.probeWindows = 0
    return this.level
  }
  frame(ms: number) {
    const interval = Math.min(ms, 1000)
    if (interval <= 0) return false
    if (this.warmup > 0) {
      this.warmup -= interval
      return false
    }
    this.elapsed += interval
    this.worst = Math.max(this.worst, interval)
    this.frames++
    if (this.elapsed < 2000 || this.frames < 3) return false
    const fps = ((this.frames - 1) * 1000) / (this.elapsed - this.worst)
    this.frames = this.elapsed = this.worst = 0
    this.slow = fps < 18 ? this.slow + 1 : 0
    // A steady 24/30 Hz display should also get to try the higher settings.
    this.stable = fps >= 28 ? this.stable + 1 : fps >= 22 ? this.stable + 0.25 : 0
    if (this.slow >= 2 && this.level < lowest) {
      this.level++
      // If a recent upgrade did not hold, wait longer before trying it again.
      if (this.probeWindows) this.delay[this.level] = Math.min(120, this.delay[this.level] * 2)
      this.probeWindows = 0
    } else if (this.level && this.stable >= this.delay[this.level]) {
      this.level--
      this.probeWindows = 5
    } else {
      if (this.probeWindows && --this.probeWindows === 0) this.delay[this.level + 1] = 8
      return false
    }
    this.reset()
    return true
  }
}
