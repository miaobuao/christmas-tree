import { jsonRequest, root, setSubscription, tree } from './api'
import { $, toast } from './dom'
import { icon } from './icons'
import type { Menu } from './tree-menu'

interface State {
  id: string
  removals: boolean
}
interface InstallPrompt extends Event {
  prompt(): Promise<void>
}

function applicationKey(text: string) {
  return Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
}

export function notifications({ screen, run }: Menu) {
  const manifest = document.createElement('link')
  manifest.rel = 'manifest'
  manifest.href = root + '/manifest.webmanifest'
  document.head.append(manifest)
  const bell = $<HTMLButtonElement>('#bell')
  const dialog = $<HTMLDialogElement>('#sheet')
  const standalone =
    matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone
  const installFirst =
    !standalone &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  let install: InstallPrompt | undefined
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    install = e as InstallPrompt
  })
  const registration =
    'serviceWorker' in navigator
      ? navigator.serviceWorker
          .register('/sw.js')
          .then(() => navigator.serviceWorker.ready)
          .catch(() => null)
      : Promise.resolve(null)
  const path = root + '/push'
  let current: State = { id: '', removals: false }
  let revision = 0
  function set(state: State) {
    current = state
    setSubscription(state.id)
    bell.setAttribute('aria-pressed', String(!!state.id))
    bell.title = state.id ? '管理心愿通知' : '心愿通知'
  }
  async function sync(method: 'PUT' | 'DELETE' | 'POST', sub: PushSubscription, removals = false) {
    return jsonRequest<State>(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription: sub.toJSON(), removals }),
    })
  }
  // Permissions belong to the origin, opt-in belongs to one tree.
  async function check() {
    const version = ++revision
    if (!supported || Notification.permission !== 'granted') {
      set({ id: '', removals: false })
      return
    }
    const sub = await (await registration)?.pushManager.getSubscription()
    const state = sub ? await sync('POST', sub) : { id: '', removals: false }
    if (revision === version) set(state)
  }
  const refresh = () => void check().catch(() => {})
  refresh()
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh()
  })

  function show() {
    const on = !!current.id
    const blocked = supported && Notification.permission === 'denied'
    const reason = installFirst
      ? '在 Safari 点分享，选择「添加到主屏幕」。从桌面打开这棵树，再点铃铛开启通知。需要 iOS 或 iPadOS 16.4 及以上。'
      : !supported
        ? '这个浏览器暂时不支持网页推送。请使用支持通知的浏览器，通过 HTTPS 打开这棵树。'
        : blocked
          ? '通知权限已关闭。请在浏览器的网站设置中允许通知，再回到这里开启。'
          : ''
    screen(
      'account alerts',
      `<div class="chime">${icon('bell')}<i class="spark"></i><i class="spark"></i></div>
      <h2 id="heading">${on ? '已开启心愿通知' : '心愿通知'}</h2>
      <p>${reason || '有人在这棵树上挂了留言、照片或礼物，即使关掉页面，你也能收到提醒。'}</p>
      ${tree && !reason ? `<label class="notify-choice"><input type="checkbox" ${current.removals ? 'checked' : ''}>摘下挂饰时也提醒我</label>` : ''}
      <div class="error" role="alert"></div>
      ${
        reason
          ? ''
          : `<button class="primary" ${on ? 'hidden' : ''}>${on ? '保存通知设置' : '开启通知'}</button>
      ${on ? '<button class="secondary off">关闭这棵树的通知</button>' : ''}`
      }
      ${install && !standalone ? '<button class="secondary install">添加到主屏幕</button>' : ''}`,
    )
    const setup = $('.install', dialog)
    if (setup)
      setup.onclick = () => {
        void install?.prompt()
        install = undefined
        setup.hidden = true
      }
    if (reason) return
    const apply = $<HTMLButtonElement>('.primary', dialog)
    const choice = $<HTMLInputElement>('.notify-choice input', dialog)
    if (choice)
      choice.onchange = () => {
        apply.hidden = on && choice.checked === current.removals
      }
    const config = jsonRequest<{ publicKey: string | null }>(path).catch(() => null)
    const change = (enable: boolean) =>
      run(async () => {
        ++revision
        if (enable && Notification.permission !== 'granted') {
          const permission = await Notification.requestPermission()
          if (permission !== 'granted')
            throw new Error(permission === 'denied' ? '请到网站设置中允许通知。' : '还没有开启通知。')
        }
        const manager = (await registration)?.pushManager
        if (!manager) throw new Error('暂时无法连接浏览器通知服务。')
        let sub = await manager.getSubscription()
        if (enable && !sub) {
          const key = (await config)?.publicKey
          if (!key) throw new Error('这棵树暂时无法发送通知。')
          sub = await manager
            .subscribe({ userVisibleOnly: true, applicationServerKey: applicationKey(key) })
            .catch(() => {
              throw new Error('未能连接推送服务，请检查网络和系统通知权限。')
            })
        }
        // Never unsubscribe the whole origin when turning off just this tree.
        const state = sub
          ? await sync(enable ? 'PUT' : 'DELETE', sub, !!choice?.checked)
          : { id: '', removals: false }
        ++revision
        set(state)
        dialog.close()
        toast(enable ? (on ? '通知设置已更新' : '已开启这棵树的通知') : '已关闭这棵树的通知')
      })
    apply.onclick = () => change(true)
    if (on) $('.off', dialog).onclick = () => change(false)
  }
  bell.onclick = show
}
