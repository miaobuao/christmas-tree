import { tree, treeURL } from './api'
import { changePassword, claimTree, isAdmin, login, logout, recentTree, restore, renameTree } from './device'
import { $, toast, reduced } from './dom'
import { icon } from './icons'
import { limits } from './model'

const places = [
  '棉花糖',
  '白雪',
  '星星',
  '薄荷',
  '小鹿',
  '月亮',
  '奶油',
  '松果',
  '蜜糖',
  '绒雪',
  '焦糖',
  '云朵',
]
const homes = [
  '邮局',
  '小屋',
  '派对',
  '森林',
  '许愿铺',
  '星球',
  '花园',
  '灯塔',
  '糖果店',
  '小站',
  '旅店',
  '山谷',
]
function randomName(previous: string) {
  const pick = (words: string[]) => words[Math.floor(Math.random() * words.length)]
  let name: string
  do {
    name = pick(places) + pick(homes)
  } while (name === previous)
  return name
}

let currentName = ''
export function displayTreeName(name: string) {
  if (!tree) return
  currentName = name
  const title = name || '专属心愿树'
  const heading = $('h1')
  if (heading.textContent === title) return
  heading.textContent = heading.title = title
  document.title = title + ' · The Wishing Tree'
}

const nameField = `<div class="control-field tree-name">
          <input id="tree-title" type="text" autocomplete="off" aria-label="树名（选填）" placeholder="给树取个名字（选填）" maxlength="${limits.name}">
          <button aria-label="随机取名" title="随机取名" type="button">${icon('dice')}</button>
        </div>`
function treeNameField(value = '') {
  const name = $<HTMLInputElement>('.tree-name input')
  name.value = value
  $('.tree-name button').onclick = () => {
    if (!reduced.matches)
      $('.tree-name button svg').animate(
        [
          { transform: 'none' },
          { transform: 'translateY(-6px) rotate(250deg)' },
          { transform: 'rotate(360deg)' },
        ],
        { duration: 450, easing: 'ease-out' },
      )
    name.value = randomName(name.value)
    name.dispatchEvent(new Event('input'))
  }
  return name
}

export interface Menu {
  screen: (name: string, html: string, back?: () => void) => number
  heading: (title: string) => string
  run: (task: () => Promise<void>) => void
}

export function treeMenu({ screen, heading, run }: Menu) {
  const dialog = $<HTMLDialogElement>('#sheet')
  const content = $('#content')
  const door = $<HTMLButtonElement>('#treeDoor')
  const recent = $('#lastTree')
  const admin = $<HTMLButtonElement>('#admin')

  function lastTree() {
    const id = recentTree()
    recent.hidden = !id
    if (id) recent.onclick = () => location.assign(treeURL(id))
  }

  function showClaim({ id, saved }: Awaited<ReturnType<typeof claimTree>>) {
    const link = treeURL(id)
    screen(
      'account claimed',
      `${heading('你的圣诞树已点亮')}
      <div class="address-card">
        <label for="address">圣诞树地址</label>
        <div><input id="address" readonly><button aria-label="复制地址">${icon('copy')}</button></div>
        <p>请收藏这个地址。发给朋友后，他们也能看见整棵树、挂上心愿。</p>
      </div>
      <div role="status" class="feedback">${saved ? '此浏览器已记住管理员身份。' : '此浏览器无法保存登录，进入后请用密码登录。'}</div>
      <button class="primary">${icon('tree')}进入我的树</button>`,
    )
    const input = $<HTMLInputElement>('#address', content)
    input.value = link.href
    input.onclick = () => input.select()
    $('.address-card button', content).onclick = async () => {
      const feedback = $('.feedback', content)
      try {
        await navigator.clipboard.writeText(link.href)
        feedback.textContent = '地址已复制，可以发给朋友了。'
      } catch {
        input.select()
        feedback.textContent = '地址已选中，请手动复制。'
      }
    }
    $('.primary', content).onclick = () => {
      dialog.close()
      location.assign(link)
    }
  }

  function enhancePasswords() {
    const fields = content.querySelectorAll<HTMLInputElement>('input[type=password]')
    for (const input of fields) {
      const group = document.createElement('div')
      group.className = 'control-field'
      const eye = document.createElement('button')
      eye.type = 'button'
      function show(visible: boolean) {
        input.type = visible ? 'text' : 'password'
        eye.innerHTML = icon(visible ? 'eyeOff' : 'eye')
        eye.title = visible ? '隐藏密码' : '显示密码'
        eye.setAttribute('aria-label', eye.title)
      }
      input.autocapitalize = 'off'
      input.spellcheck = false
      show(false)
      eye.onpointerdown = (e) => e.preventDefault()
      eye.onclick = () => show(input.type === 'password')
      input.replaceWith(group)
      group.append(input, eye)
    }
    return fields
  }

  function create() {
    screen(
      'account password-edit',
      `${heading('领取自己的树')}
      <form>
        ${nameField}
        <input type="password" aria-label="管理员密码" placeholder="设置管理员密码" required autocomplete="new-password">
        <p>拿到链接的朋友可以挂上心愿。只有管理员能摘下挂饰。请记住密码，换设备时需要用它登录。</p>
        <div class="error" role="alert"></div>
        <button type="submit" class="primary">${icon('tree')}点亮我的树</button>
      </form>`,
    )
    const name = treeNameField()
    const [password] = enhancePasswords()
    $('form', content).onsubmit = (e) => {
      e.preventDefault()
      run(async () => {
        const result = await claimTree(password.value, name.value.trim())
        lastTree()
        showClaim(result)
      })
    }
  }

  door.hidden = false
  if (!tree) {
    door.innerHTML = icon('tree') + '领取自己的树'
    door.onclick = create
    lastTree()
    window.addEventListener('pageshow', lastTree)
    window.addEventListener('storage', lastTree)
    return
  }
  displayTreeName('')
  window.addEventListener('tree-name', (e) => displayTreeName((e as CustomEvent<string>).detail))
  door.innerHTML = icon('back') + '回到公共树'
  door.onclick = () => location.assign(treeURL(''))
  admin.hidden = false

  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('tree-admin/' + tree) : null
  function indicator() {
    const label = isAdmin() ? '管理这棵树' : '管理员登录'
    admin.title = label
    admin.setAttribute('aria-label', label)
    admin.setAttribute('aria-pressed', String(isAdmin()))
    document.querySelectorAll<HTMLElement>('#sheet .remove').forEach((button) => (button.hidden = !isAdmin()))
  }
  async function check(recheck = false) {
    admin.disabled = true
    try {
      await restore(recheck)
      indicator()
    } catch {
      toast('暂时无法验证管理员身份，请稍后重试。')
    } finally {
      admin.disabled = false
    }
  }
  if (channel) channel.onmessage = () => void check()
  window.addEventListener('admin-changed', () => void check(true))
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && isAdmin()) void check(true)
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) void check()
  })
  function editPassword() {
    screen(
      'account password-edit',
      `${heading('更改管理员密码')}
      <form>
        <input type="password" aria-label="当前密码" placeholder="当前密码" autocomplete="current-password" required>
        <input type="password" aria-label="新密码" placeholder="输入新密码" autocomplete="new-password" required>
        <input type="password" aria-label="确认新密码" placeholder="再输入一次新密码" autocomplete="new-password" required>
        <p>新密码仅用于这棵树。更改后，其他浏览器需要重新登录，原来的分享链接仍然有效。</p>
        <div class="error" role="alert"></div>
        <button class="primary" type="submit">保存新密码</button>
      </form>`,
      manage,
    )
    const [old, next, repeat] = enhancePasswords()
    old.focus()
    $('form', content).onsubmit = (e) => {
      e.preventDefault()
      run(async () => {
        if (next.value !== repeat.value) throw new Error('两次输入的新密码不一致。')
        await changePassword(old.value, next.value)
        dialog.close()
        toast('密码已更改，其他设备已退出管理')
      })
    }
  }
  function manage() {
    if (isAdmin()) {
      screen(
        'account',
        `${heading('管理这棵树')}
        <form>
          <label for="tree-title" class="name-label">树的名字</label>
          ${nameField}
          <p>朋友会看到新的树名。留空显示「专属心愿树」，原来的分享链接仍然有效。</p>
          <div class="error" role="alert"></div>
          <button type="submit" class="primary" disabled>保存树名</button>
        </form>
        <div class="management">
          <button class="secondary change">更改管理员密码</button>
          <button class="secondary logout">退出本机登录</button>
        </div>`,
      )
      const name = treeNameField(currentName)
      name.oninput = () => {
        $<HTMLButtonElement>('.primary', content).disabled = name.value.trim() === currentName
      }
      $('form', content).onsubmit = (e) => {
        e.preventDefault()
        run(async () => {
          const result = await renameTree(name.value.trim())
          displayTreeName(result.name)
          dialog.close()
          toast(result.name ? '树名已更新' : '已恢复默认树名')
        })
      }
      $('.change', content).onclick = editPassword
      $('.logout', content).onclick = () =>
        run(async () => {
          await logout()
          indicator()
          channel?.postMessage('changed')
          dialog.close()
          toast('已退出这棵树的管理')
        })
      return
    }
    screen(
      'account',
      `${heading('管理员登录')}
      <form>
        <input type="password" aria-label="管理员密码" placeholder="输入这棵树的管理员密码" required autocomplete="current-password">
        <p>登录后可以摘下这棵树上的心愿。此浏览器会记住你的管理员身份。</p>
        <div class="error" role="alert"></div>
        <button type="submit" class="primary">${icon('key')}登录管理</button>
      </form>`,
    )
    const [password] = enhancePasswords()
    password.focus()
    $('form', content).onsubmit = (e) => {
      e.preventDefault()
      run(async () => {
        const saved = await login(password.value)
        password.value = ''
        indicator()
        if (saved) channel?.postMessage('changed')
        dialog.close()
        toast(saved ? '已记住这棵树的管理员身份' : '已登录，此浏览器仅本次有效')
      })
    }
  }
  admin.onclick = manage
  return check()
}
