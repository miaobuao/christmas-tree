import { failed, loading } from './welcome'
import { $ } from './dom'

// This small entry paints before the 3D engine has finished downloading.
function winterNight() {
  const dial = $('.spruce')
  for (const path of document.querySelectorAll('.brand .seal path')) dial.append(path.cloneNode())
  const snow = $('.flurry')
  for (let i = 0; i < 72; i++) {
    const mote = document.createElement('i')
    mote.style.left = Math.random() * 100 + '%'
    mote.style.top = Math.random() * 100 + '%'
    mote.style.setProperty('--size', 0.8 + Math.random() ** 3 * 3 + 'px')
    mote.style.animationDelay = -Math.random() * 12 + 's'
    mote.style.animationDuration = 5 + Math.random() * 8 + 's'
    snow.append(mote)
  }
  // Draw three layers of evergreens, with the pass centred under the dial.
  const woods = $('.woods')
  const trees = ['#294367', '#142e50', '#06162f'].map((color, i) => {
    let line = ''
    const slopeLine = ['M-130 310']
    for (let x = -80; x < 1720; x += 9 + Math.random() * 16) {
      const slope = Math.abs(800 - x) / 800
      const y = 194 + 46 * i - 107 * slope ** 2 - 23 * Math.sin(x / 116 + i) - 19 * Math.cos(x / 79 - i)
      const h = (0.36 + slope * 0.95) * (0.4 + Math.random() * 0.94) * (56 + i * 21)
      slopeLine.push(`L${Math.round(x)} ${Math.round(y - h * 0.18)}`)
      line += `<use href="#sapling" transform="translate(${Math.round(x)} ${Math.round(y)}) scale(${(h / 100).toFixed(2)})"/>`
    }
    return `<g fill="${color}"><path d="${slopeLine.join(' ')}L1740 310Z"/>${line}</g>`
  })
  woods.innerHTML = `<defs><path id="sapling" d="M0-100l-14 41 6-3-16 34 11-4-18 37 17-5v20h28V0l17 5-18-37 11 4-16-34 6 3Z"/></defs>${trees.join('')}`
}
winterNight()
void loading(1)
const slow = window.setTimeout(() => failed('雪夜还在路上，请稍候或重新加载。'), 20000)
void import('./three/main')
  .then(({ start }) =>
    start().catch((err) => {
      console.error(err)
      failed('无法启动 3D 场景，请开启硬件加速或换用支持 WebGL 2 的浏览器。')
    }),
  )
  .catch(() => failed('未能载入雪夜，请检查网络后重试。'))
  .finally(() => clearTimeout(slow))
