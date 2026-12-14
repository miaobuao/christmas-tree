import { api, list, photoUrl, preparePhoto } from './api'
import { $, toast } from './dom'
import { icon } from './icons'
import { kinds, limits, shows, type Kind, type Filter, type Show, type Wish } from './model'

const dialog = $<HTMLDialogElement>('#sheet')
const content = $('#content')
const close = $('.close', dialog)
const details = {
  message: { title: '写一封圣诞留言', placeholder: '今年圣诞，想对谁说些什么？', submit: '挂上留言' },
  photo: { title: '挂一张照片', placeholder: '写在相纸上的留言（选填）', submit: '挂上照片' },
  gift: { title: '送一份圣诞礼物', placeholder: '写一张礼物卡，拆开后才能看到（选填）', submit: '挂上礼物' },
}
const filters = { all: '全部', ...kinds, mine: '我的' }
const explanation = (err: unknown) => (err instanceof Error ? err.message : '操作失败，请稍后再试。')
const dateLabel = (wish: Wish) =>
  new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }).format(wish.created)
const heading = (title: string) => `<div class="crest">${icon('snow')}</div><h2 id="heading">${title}</h2>`

interface Actions {
  refresh: (latest?: Wish) => Promise<void>
  play: (effect: Show) => void
  chime: (celebrate?: boolean) => void
  images: SheetImages
}

export interface SheetImages {
  art: (wish: Wish) => string
  postcard: () => string
}

export function sheets({ refresh, play, chime, images: visuals }: Actions) {
  let release: (() => void) | undefined
  let generation = 0
  let filter: Filter = 'all'
  let busy = false

  function dismiss() {
    if (!busy) dialog.close()
  }
  close.onclick = dismiss
  dialog.oncancel = (e) => {
    if (busy) e.preventDefault()
  }
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
      dismiss()
  })
  dialog.onclose = () => {
    if (dialog.open) return
    generation++
    release?.()
    release = undefined
    content.replaceChildren()
    document.body.classList.remove('reading-gift')
    if (new URLSearchParams(location.search).has('wish')) history.replaceState(null, '', location.pathname)
  }
  function screen(name: string, html: string, back?: () => void) {
    generation++
    release?.()
    release = undefined
    document.body.classList.toggle('reading-gift', name === 'unwrapped')
    dialog.className = name
    content.innerHTML = html
    if (back) {
      const button = document.createElement('button')
      button.className = 'back'
      button.setAttribute('aria-label', '返回')
      button.innerHTML = icon('back')
      button.onclick = back
      content.prepend(button)
    }
    content.scrollTop = 0
    if (!dialog.open) dialog.showModal()
    close.focus({ preventScroll: true })
    return generation
  }

  function compose(kind: Kind) {
    const spec = details[kind]
    const pickLabel = kind === 'message' ? '添加照片' : '选择照片'
    const upload = `<div class="photo-input"><input id="file" accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif" type="file" hidden>
      <button id="pick" type="button">
        <span>${icon('photo')}<b>${pickLabel}</b><small>支持 JPG、PNG、WebP，最大 24 MB</small></span>
        <img alt="照片预览" hidden><em hidden>更换照片</em>
      </button>
      <button id="detach" type="button" aria-label="移除照片" title="移除照片" hidden>${icon('close')}</button>
      </div>`
    const choices = `<fieldset><legend>选择拆开时的夜空</legend><div class="gifts">
      ${(Object.keys(shows) as Show[])
        .map(
          (key, i) => `<label>
        <input type="radio" name="gift" value="${key}" ${i === 0 ? 'checked' : ''}>
        <span>${icon(key)}${shows[key]}</span></label>`,
        )
        .join('')}
      </div></fieldset>`
    const version = screen(
      'compose',
      `${heading(spec.title)}
      <form>
        <div class="stationery ${kind}">
        ${kind === 'gift' ? choices : upload}
        <div class="note">
          <textarea name="text" aria-label="祝福内容" rows="${kind === 'message' ? 5 : 3}" maxlength="${limits.text}"
            placeholder="${spec.placeholder}" ${kind === 'message' ? 'required' : ''}></textarea>
          <small><span id="length">0</span> / ${limits.text}</small>
        </div>
        </div>
        <label class="signature">署名<input name="author" autocomplete="nickname" maxlength="${limits.author}" placeholder="匿名的朋友（选填）"></label>
        <div class="error" role="alert"></div>
        <p class="privacy">挂上后，所有来访者都能看到这份心愿。</p>
        <button type="submit" class="primary">${icon(kind === 'message' ? 'feather' : kind)}${spec.submit}</button>
      </form>`,
    )
    const form = $<HTMLFormElement>('form', content)
    const text = $<HTMLTextAreaElement>('textarea', form)
    const submit = $<HTMLButtonElement>('[type=submit]', form)
    const original = submit.innerHTML
    let submitLabel = original
    const error = $('.error', form)
    let picture: Awaited<ReturnType<typeof preparePhoto>> | undefined
    text.oninput = () => {
      $('#length', form).textContent = String(text.value.length)
      text.setCustomValidity('')
    }

    if (kind !== 'gift') {
      const file = $<HTMLInputElement>('#file', form)
      const pick = $<HTMLButtonElement>('#pick', form)
      const img = $<HTMLImageElement>('img', pick)
      const detach = $<HTMLButtonElement>('#detach', form)
      let url = ''
      function displayPhoto(prepared?: Awaited<ReturnType<typeof preparePhoto>>) {
        picture = prepared
        URL.revokeObjectURL(url)
        url = prepared ? URL.createObjectURL(prepared.photo) : ''
        if (prepared) img.src = url
        else img.removeAttribute('src')
        img.hidden = $('em', pick).hidden = detach.hidden = !prepared
        $('span', pick).hidden = Boolean(prepared)
        $('.stationery', form).classList.toggle('with-photo', Boolean(prepared))
        $('#heading').textContent = prepared ? '写一张拍立得' : spec.title
        text.required = kind === 'message' && !picture
        text.rows = picture ? 2 : kind === 'message' ? 5 : 3
        text.placeholder = prepared ? details.photo.placeholder : spec.placeholder
        text.setCustomValidity('')
        submitLabel = picture ? `${icon('photo')}挂上拍立得` : original
        submit.innerHTML = submitLabel
        error.textContent = ''
      }
      detach.onclick = () => {
        displayPhoto()
        text.focus({ preventScroll: true })
      }
      release = () => URL.revokeObjectURL(url)
      pick.onclick = () => file.click()
      pick.ondragover = (e) => e.preventDefault()
      pick.ondrop = (e) => {
        e.preventDefault()
        if (!pick.disabled) void change(e.dataTransfer?.files[0])
      }
      file.onchange = () => {
        void change(file.files?.[0])
        file.value = ''
      }
      async function change(source?: File) {
        if (!source) return
        detach.disabled = pick.disabled = submit.disabled = true
        error.textContent = ''
        $('b', pick).textContent = '正在准备照片…'
        try {
          const prepared = await preparePhoto(source)
          if (version !== generation) return
          displayPhoto(prepared)
        } catch (err) {
          error.textContent = explanation(err)
        } finally {
          $('b', pick).textContent = pickLabel
          detach.disabled = pick.disabled = submit.disabled = false
        }
      }
    }
    form.onsubmit = async (e) => {
      e.preventDefault()
      if (busy || submit.disabled) return
      if (kind === 'message' && !picture && !text.value.trim()) {
        text.setCustomValidity('先写一句祝福吧。')
        text.reportValidity()
        return
      }
      if (kind === 'photo' && !picture) {
        error.textContent = '先选择要挂上的照片吧。'
        return
      }
      const data = new FormData(form)
      data.set('kind', picture ? 'photo' : kind)
      if (picture) {
        data.set('photo', picture.photo, 'photo.jpg')
        data.set('thumb', picture.thumb, 'thumb.jpg')
      }
      error.textContent = ''
      busy = submit.disabled = true
      form.inert = true
      submit.textContent = '正在挂上枝头…'
      try {
        const latest = await api<Wish>('', { method: 'POST', body: data })
        dialog.close()
        chime(true)
        void refresh(latest)
        toast(picture ? '拍立得已挂上圣诞树' : `${kinds[kind]}已挂上圣诞树`)
      } catch (err) {
        error.textContent = explanation(err)
      } finally {
        busy = submit.disabled = false
        form.inert = false
        submit.innerHTML = submitLabel
      }
    }
  }

  function share(wish?: Wish, back?: () => void) {
    const url = new URL(location.pathname, location.origin)
    if (wish) url.searchParams.set('wish', String(wish.id))
    const title = wish ? '有一份圣诞心愿等你打开' : '一起来挂满这棵圣诞树'
    const link = url.toString()
    screen(
      'sharing',
      `${heading(wish ? '分享这份心愿' : '分享圣诞树')}
      <img class="postcard" src="${visuals.postcard()}" alt="圣诞树与雪夜小镇">
      <p>${title}</p>
      <input readonly aria-label="分享链接">
      <div role="status" class="feedback"></div>
      <button class="primary">${icon('copy')}复制链接</button>
      <button class="native secondary" hidden>${icon('share')}更多分享方式</button>`,
      back,
    )
    const input = $<HTMLInputElement>('input', content)
    const feedback = $('.feedback', content)
    input.value = link
    input.onclick = () => input.select()
    $('.primary', content).onclick = async () => {
      try {
        await navigator.clipboard.writeText(link)
        feedback.textContent = '已复制，可以发给朋友了。'
      } catch {
        input.select()
        feedback.textContent = '链接已选中，请手动复制。'
      }
    }
    if (navigator.share) {
      const native = $('.native', content)
      native.hidden = false
      native.onclick = async () => {
        try {
          await navigator.share({ title, text: title, url: link })
        } catch (err) {
          if ((err as Error).name !== 'AbortError') feedback.textContent = '请复制链接后分享。'
        }
      }
    }
  }
  function book(selected: Filter = 'all') {
    filter = selected
    const version = screen(
      'album',
      `${heading('心愿簿')}
      <nav aria-label="筛选心愿">${(Object.keys(filters) as Filter[])
        .map(
          (key) => `<button data-filter="${key}" aria-pressed="${key === filter}">${filters[key]}</button>`,
        )
        .join('')}</nav>
      <div class="entries"></div>
      <p class="status" role="status"></p>
      <button class="more secondary">加载更多</button>`,
    )
    const entries = $('.entries', content)
    const status = $('.status', content)
    const more = $<HTMLButtonElement>('.more', content)
    let before: number | undefined
    content.querySelectorAll<HTMLElement>('[data-filter]').forEach((button) => {
      button.onclick = () => book(button.dataset.filter as Filter)
    })
    async function load() {
      more.disabled = true
      more.textContent = '翻页中…'
      status.textContent = ''
      try {
        const page = await list(filter, before)
        if (version !== generation) return
        for (const item of page.items) {
          const btn = document.createElement('button')
          btn.className = 'entry ' + item.kind
          btn.innerHTML = `<img loading="lazy" src="${visuals.art(item)}" alt="">
            <span><b></b><small></small></span><i>${icon(item.kind)}</i>`
          $('b', btn).textContent = item.kind === 'gift' ? '一份待拆的圣诞礼物' : item.text || '一张圣诞照片'
          $('small', btn).textContent = `${item.author} · ${dateLabel(item)}`
          btn.onclick = () => read(item, true)
          entries.append(btn)
        }
        if (!page.total) status.textContent = '还没有心愿，去树上挂一份吧。'
        more.hidden = !page.more
        more.textContent = '加载更多'
        before = page.items.at(-1)?.id
      } catch (err) {
        more.textContent = '重新加载'
        status.textContent = explanation(err)
      } finally {
        more.disabled = false
      }
    }
    more.onclick = load
    void load()
  }

  function read(wish: Wish, fromBook = false, unwrapped = false) {
    const { kind, id, gift } = wish
    const back = fromBook ? () => book(filter) : undefined
    const again = () => read(wish, fromBook, unwrapped)
    const closed = kind === 'gift' && !unwrapped
    const title = closed ? '一份圣诞礼物' : gift ? shows[gift] : kind === 'photo' ? '圣诞留影' : '圣诞来信'
    const visual = closed
      ? `<div class="parcel"><img src="${visuals.art(wish)}" alt="系着丝带的礼物盒"></div>`
      : kind === 'photo'
        ? `<figure class="print"><button class="portrait" aria-label="放大照片"><img src="${photoUrl(id)}" alt="枝头的照片"></button><figcaption class="body" dir="auto" hidden></figcaption></figure>`
        : kind === 'message'
          ? `<img class="letter" src="${visuals.art(wish)}" alt="">`
          : ''
    screen(
      unwrapped ? 'unwrapped' : 'reader ' + kind,
      `
      ${kind === 'photo' ? '' : visual}
      <h2 id="heading">${title}</h2>
      ${kind === 'photo' ? visual : '<p class="body" hidden></p>'}
      <p class="from"></p>
      ${gift ? `<button class="${closed ? 'primary' : 'replay secondary'}">${icon(closed ? 'gift' : gift)}${closed ? '拆开礼物' : '再看一次'}</button>` : ''}
      <div class="tools">
        <button class="send">${icon('share')}分享心愿</button>
        ${wish.mine ? '<button class="remove">摘下心愿</button>' : ''}
      </div>
      <div class="error" role="alert"></div>`,
      back,
    )
    $('.from', content).textContent = `来自 ${wish.author}  ·  ${dateLabel(wish)}`
    if (wish.text && !closed) {
      const body = $('.body', content)
      body.hidden = false
      body.textContent = wish.text
      if (kind === 'photo' && (wish.text.length > 40 || wish.text.split('\n').length > 3)) {
        $('.print', content).classList.add('long')
      }
    }
    if (kind === 'photo') {
      const btn = $('.portrait', content)
      btn.onclick = () => {
        const expanded = dialog.classList.toggle('expanded')
        btn.setAttribute('aria-label', expanded ? '缩小照片' : '放大照片')
      }
      $<HTMLImageElement>('img', btn).onerror = () => {
        $('.error', content).textContent = '照片未能加载，可能已经被摘下了。'
      }
    }
    if (gift) {
      $(closed ? '.primary' : '.replay', content).onclick = () => {
        if (closed) read(wish, fromBook, true)
        play(gift)
      }
    }
    $('.send', content).onclick = () => share(wish, again)
    if (wish.mine) {
      $('.remove', content).onclick = () => {
        screen(
          'delete',
          `${heading('摘下心愿？')}
          <p>摘下后，其他人也无法再看到或找回它。</p>
          <div class="error" role="alert"></div>
          <button class="primary">确认摘下</button><button class="secondary">保留心愿</button>`,
        )
        $('.secondary', content).onclick = again
        $('.primary', content).onclick = async () => {
          if (busy) return
          busy = content.inert = true
          try {
            await api('/' + id, { method: 'DELETE' })
            void refresh()
            if (fromBook) book(filter)
            else dialog.close()
            toast('已摘下这份心愿')
          } catch (err) {
            $('.error', content).textContent = explanation(err)
          } finally {
            busy = content.inert = false
          }
        }
      }
    }
  }

  async function openShared() {
    const id = Number(new URLSearchParams(location.search).get('wish'))
    if (id <= 0 || !Number.isSafeInteger(id)) return
    try {
      const item = await api<Wish>('/' + id)
      if (!generation) read(item)
    } catch (err) {
      toast(explanation(err))
    }
  }

  document.querySelectorAll<HTMLElement>('[data-compose]').forEach((btn) => {
    btn.onclick = () => compose(btn.dataset.compose as Kind)
  })
  $('#book').onclick = () => book()
  $('#share').onclick = () => share()
  void openShared()
  return read
}
