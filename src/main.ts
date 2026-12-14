import { examples, list, listen } from './api'
import { $, portrait, toast } from './dom'
import { initIcons, icon } from './icons'
import { magic } from './magic'
import type { Show, Wish } from './model'
import { music } from './music'
import { camera, hang } from './scene'
import { sheets } from './sheets'

initIcons()
const { view, reset } = camera()
const chime = music()
const fx = magic(view)

function play(effect: Show) {
  reset()
  fx.play(effect)
  chime(true)
}
const open = sheets({ refresh, play, chime })
let items: Wish[] = examples
let request = 0
let wasOffline = false
let pending: Wish | undefined

function showTree() {
  hang(items, (wish) => {
    document.body.classList.add('explored')
    chime()
    open(wish)
  })
  if (pending) {
    const branch = $<HTMLButtonElement>(`.ornament[data-id="${pending.id}"]`)
    if (!branch) return
    pending = undefined
    branch.classList.add('fresh')
    window.setTimeout(() => {
      const box = branch.getBoundingClientRect()
      fx.glitter(box.x + box.width / 2, box.y + box.height / 2)
    }, 740)
    window.setTimeout(() => branch.classList.remove('fresh'), 3000)
  }
}
async function refresh(latest?: Wish) {
  const seq = ++request
  if (latest) {
    pending = latest
    document.body.classList.add('explored')
    reset()
    items = [latest, ...items.filter((item) => item.id !== latest.id)]
    showTree()
  }
  try {
    const page = await list()
    if (seq !== request) return
    items = page.items
    $('#count').textContent = String(page.total)
    showTree()
    wasOffline = false
  } catch {
    if (!wasOffline) toast('连接暂时中断，正在展示上次的心愿。')
    wasOffline = true
  }
}

showTree()
void refresh()
let timer = 0
listen(() => {
  clearTimeout(timer)
  timer = window.setTimeout(refresh, 220)
})
portrait.addEventListener('change', showTree)
$('#world').addEventListener('click', (e) => {
  if (!(e.target as Element).closest('button')) fx.glitter(e.clientX, e.clientY)
})
$('#star').onclick = () => play('meteor')

const full = $('#full')
let immersive = false
let hide = 0
function wake() {
  document.body.classList.remove('cinema')
  clearTimeout(hide)
  if (immersive) {
    hide = window.setTimeout(() => {
      if (!document.querySelector('dialog[open],button:focus-visible')) document.body.classList.add('cinema')
    }, 2700)
  }
}
function fullscreen(enabled: boolean) {
  if (enabled && !immersive) toast('静候片刻隐藏界面，轻触即可唤回', 2300)
  immersive = enabled
  full.innerHTML = icon(enabled ? 'exit' : 'full')
  full.title = enabled ? '退出沉浸模式' : '沉浸模式'
  full.setAttribute('aria-label', full.title)
  full.setAttribute('aria-pressed', String(enabled))
  wake()
}
fullscreen(false)
full.onclick = async () => {
  if (document.fullscreenElement) {
    await document.exitFullscreen().catch(() => fullscreen(false))
  } else if (immersive || !document.fullscreenEnabled) {
    fullscreen(!immersive)
  } else {
    // Embedded browsers may reject native fullscreen. The quiet view also
    // works in the current viewport.
    await document.documentElement.requestFullscreen().catch(() => fullscreen(true))
  }
}
document.addEventListener('fullscreenchange', () => fullscreen(Boolean(document.fullscreenElement)))
for (const event of ['pointermove', 'pointerdown', 'focusin', 'wheel']) {
  window.addEventListener(
    event,
    () => {
      if (immersive) wake()
    },
    { passive: true },
  )
}
$('#sheet').addEventListener('close', wake)
window.addEventListener('keydown', (e) => {
  if (!immersive) return
  if (e.key === 'Escape' && !document.querySelector('dialog[open]')) fullscreen(false)
  else wake()
})
