import { list, listen, loadBranches } from './api'
import { designCode, type Branches, type Change } from './branches'
import { $, toast, reduced } from './dom'
import { initIcons, icon } from './icons'
import type { Show, Wish } from './model'
import { music } from './music'
import { displayTreeName } from './tree-menu'
import { sheets, type SheetImages } from './sheets'

// Above this draw budget each wish still has its own position and pick ID.
// Only its representation and whether we fetch the text up front change.
export const detailBudget = 384
export type OpenWish = (wish: Wish, branch: HTMLElement) => void
interface TreeView {
  place(items: Wish[], open: OpenWish): void
  index(pages: Branches[], open: OpenWish): number
  patch(change: Change): number
  reveal(id: number): void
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
  let dense = false,
    wasOffline = false
  let pending: Change[] | undefined
  let request: AbortController | undefined
  let timer = 0
  const read = sheets({ refresh, reveal: view.reveal, play, chime, images: view.images })

  function play(effect: Show) {
    view.play(effect)
    chime(true)
  }
  function open(wish: Wish, branch: HTMLElement) {
    document.body.classList.add('explored')
    chime()
    read(wish, branch)
  }
  function count(total: number) {
    const counter = $('#count')
    if (counter.textContent && counter.textContent !== String(total) && !reduced.matches) {
      counter.animate([{ scale: 1 }, { scale: 1.34, color: '#fff7cf' }, { scale: 1 }], {
        duration: 520,
        easing: 'ease-out',
      })
      $('#bell svg').animate(
        [0, -22, 18, -12, 6, 0].map((n) => ({ rotate: n + 'deg' })),
        { duration: 750, easing: 'ease-out' },
      )
    }
    counter.textContent = String(total)
    document.body.classList.toggle('crowded', total >= 10000)
    hint.textContent = total ? hint.dataset.filled! : emptyHint
  }
  function schedule(delay: number) {
    clearTimeout(timer)
    timer = window.setTimeout(refresh, delay)
  }
  function update(change: Change) {
    pending?.push(change)
    if (dense) {
      const total = view.patch(change)
      count(total)
      if (!pending && total <= detailBudget) schedule(200)
    } else if (!pending) schedule(150)
  }

  async function refresh(edit?: Wish | number) {
    const latest = typeof edit === 'object' ? edit : undefined
    if (latest) {
      document.body.classList.add('explored')
      view.reveal(latest.id)
    }
    if (dense && edit !== undefined) {
      update(typeof edit === 'number' ? { id: edit, code: -1 } : { id: edit.id, code: designCode(edit) })
      return
    }
    clearTimeout(timer)
    request?.abort()
    const { signal } = (request = new AbortController())
    const updates: Change[] = (pending = [])
    if (latest) {
      items = [latest, ...items.filter((item) => item.id !== latest.id)]
      view.place(items, open)
    }
    $('#targets').setAttribute('aria-busy', 'true')
    try {
      let page = await list()
      if (signal.aborted) return
      if (page.name !== undefined) displayTreeName(page.name)
      count(page.total)
      if (!dense && !items.length && page.more) view.place(page.items, open)
      if (page.total > detailBudget) {
        const pages = await loadBranches(signal, (loaded) => {
          if (!dense)
            hint.textContent = `正在挂上心愿 · ${Math.min(99, Math.floor((loaded * 100) / page.total))}%`
        })
        if (signal.aborted) return
        dense = true
        items = []
        let total = view.index(pages, open)
        for (const change of updates) total = view.patch(change)
        count(total)
        if (total <= detailBudget) schedule(200)
      } else {
        const next = [...page.items]
        let before = Number.MAX_SAFE_INTEGER
        while (page.more) {
          const cursor = page.items.at(-1)?.id
          if (!cursor || cursor >= before) throw new Error('Invalid wish cursor')
          before = cursor
          page = await list('all', before)
          if (signal.aborted) return
          next.push(...page.items)
        }
        dense = false
        items = next
        view.place(items, open)
        count(items.length)
        if (updates.length) schedule(150)
      }
      wasOffline = false
    } catch {
      if (signal.aborted) return
      if (!dense) hint.textContent = items.length ? hint.dataset.filled! : emptyHint
      if (!wasOffline)
        toast(
          dense || items.length ? '连接暂时中断，正在展示上次的心愿。' : '暂时无法读取心愿，正在重新连接。',
        )
      wasOffline = true
      schedule(5000)
    } finally {
      if (!signal.aborted) {
        pending = undefined
        $('#targets').setAttribute('aria-busy', 'false')
      }
    }
  }
  listen(refresh, update)
  return { play }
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
