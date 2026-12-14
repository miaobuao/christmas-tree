import { list, listen } from './api'
import { $, toast } from './dom'
import { initIcons, icon } from './icons'
import type { Show, Wish } from './model'
import { music } from './music'
import { sheets, type SheetImages } from './sheets'

interface TreeView {
  place(items: Wish[], open: (wish: Wish, branch: HTMLElement) => void, latest?: Wish): void
  play(effect: Show): void
  images: SheetImages
}

export function mount(view: TreeView) {
  initIcons()
  setupFullscreen()
  const chime = music()
  const hint = $('.hint [data-filled]')
  const emptyHint = hint.textContent
  let items: Wish[] = []
  let request = 0
  let wasOffline = false
  const read = sheets({ refresh, play, chime, images: view.images })

  function play(effect: Show) {
    view.play(effect)
    chime(true)
  }
  function open(wish: Wish, branch: HTMLElement) {
    document.body.classList.add('explored')
    chime()
    read(wish, branch)
  }
  function render() {
    hint.textContent = items.length ? hint.dataset.filled! : emptyHint
    view.place(items, open)
  }
  async function refresh(latest?: Wish) {
    const seq = ++request
    if (latest) {
      document.body.classList.add('explored')
      items = [latest, ...items.filter((item) => item.id !== latest.id)]
      view.place(items, open, latest)
    }
    try {
      const page = await list()
      if (seq !== request) return
      items = page.items
      $('#count').textContent = String(page.total)
      render()
      wasOffline = false
    } catch {
      if (!wasOffline)
        toast(items.length ? '连接暂时中断，正在展示上次的心愿。' : '暂时无法读取心愿，正在重新连接。')
      wasOffline = true
    }
  }
  render()
  void refresh()
  let timer = 0
  listen(() => {
    clearTimeout(timer)
    timer = window.setTimeout(refresh, 220)
  })
  return { render, play }
}

function setupFullscreen() {
  const full = $('#full')
  let immersive = false
  let hide = 0
  function wake() {
    document.body.classList.remove('cinema')
    clearTimeout(hide)
    if (immersive) {
      hide = window.setTimeout(() => {
        if (!document.querySelector('dialog[open],button:focus-visible'))
          document.body.classList.add('cinema')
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
}
