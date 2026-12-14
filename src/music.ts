import { $, toast } from './dom'
import { icon } from './icons'

// Small music-box score in D major. Schedule short phrases ahead on the
// audio clock so visual frame rates don't affect tempo.
const tune = [
  [62, 69, 74, 78, 81, 78, 76, 74, 69],
  [59, 66, 71, 74, 78, 81, 78, 76, 74],
  [55, 62, 67, 71, 74, 79, 78, 74, 71],
  [57, 64, 69, 73, 76, 81, 0, 76, 73],
  [54, 61, 66, 69, 74, 78, 81, 85, 86],
  [55, 62, 67, 71, 78, 79, 0, 76, 74],
  [52, 59, 64, 67, 71, 74, 73, 71, 69],
  [57, 64, 69, 73, 76, 0, 73, 69, 0],
]

export function music() {
  const button = $('#music')
  let ctx: AudioContext | undefined
  let master: GainNode
  let enabled = false
  let next = 0,
    beat = 0

  function note(midi: number, at: number, length: number, gain: number) {
    if (!ctx || !midi || !enabled) return
    const freq = 440 * 2 ** ((midi - 69) / 12)
    for (const [ratio, volume, sustain] of [
      [1, 1, 1],
      [2.002, 0.24, 0.65],
      [3.99, 0.065, 0.18],
    ]) {
      const source = ctx.createOscillator()
      const env = ctx.createGain()
      source.frequency.value = freq * ratio
      env.gain.setValueAtTime(0, at)
      env.gain.linearRampToValueAtTime(gain * volume, at + 0.016)
      env.gain.exponentialRampToValueAtTime(0.0001, at + sustain * length)
      source.connect(env).connect(master)
      source.start(at)
      source.stop(at + sustain * length + 0.025)
    }
  }

  function chime(celebrate = false) {
    if (!enabled || !ctx) return
    const now = ctx.currentTime
    const keys = celebrate ? [74, 78, 81, 86, 90, 93, 98] : [81, 86, 90]
    keys.forEach((key, i) => note(key, now + i * 0.107, 2.6, 0.085))
  }

  function schedule() {
    if (!ctx || !enabled || document.hidden) return
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05
    while (next < ctx.currentTime + 0.38) {
      const bar = tune[Math.floor(beat / 8) % tune.length]
      const index = beat % 8
      if (index === 0) {
        note(bar[0], next, 5, 0.094)
        note(bar[0] - 12, next, 4, 0.038)
      }
      note(bar[index + 1], next, 3.7, index % 2 ? 0.051 : 0.078)
      if (index === 3 || index === 7) note(bar[2] + 12, next + 0.24, 2.6, 0.026)
      beat++
      next += 0.425
    }
  }

  function update() {
    if (!ctx) return
    const active = enabled && !document.hidden
    const now = ctx.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setTargetAtTime(active ? 0.56 : 0, now, 0.065)
    if (active) {
      void ctx.resume()
      next = now + 0.05
      schedule()
    }
  }
  button.onclick = async () => {
    try {
      if (!ctx) {
        ctx = new AudioContext()
        master = ctx.createGain()
        master.gain.value = 0
        master.connect(ctx.destination)
        const echo = ctx.createDelay()
        const decay = ctx.createGain()
        echo.delayTime.value = 0.319
        decay.gain.value = 0.18
        master.connect(echo).connect(decay).connect(ctx.destination)
        decay.connect(echo)
        window.setInterval(schedule, 180)
      }
      if (!enabled) await ctx.resume()
      enabled = !enabled
      button.innerHTML = icon(enabled ? 'music' : 'musicOff')
      button.setAttribute('aria-pressed', String(enabled))
      button.title = enabled ? '关闭音乐' : '开启音乐'
      button.setAttribute('aria-label', button.title)
      update()
    } catch {
      toast('没能播放音乐，请检查浏览器的音频设置。')
    }
  }
  document.addEventListener('visibilitychange', update)
  return chime
}
