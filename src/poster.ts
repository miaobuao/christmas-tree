import { $, reduced } from './dom'
import { icon } from './icons'
import type { Menu } from './tree-menu'
import { tree, treeURL } from './api'

function timestamp(time: Date) {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${time.getFullYear()}.${two(time.getMonth() + 1)}.${two(time.getDate())}   ${two(time.getHours())}:${two(time.getMinutes())}`
}

// The scene is exposed once. Loading fonts and encoding the print may finish later.
export async function printPhoto(picture: HTMLCanvasElement, name: string, time: Date, link: string) {
  const [{ default: qr }] = await Promise.all([
    import('qrcode'),
    document.fonts.load('400 120px LetterInk', name).catch(() => {}),
    document.fonts.load('400 40px SongUI', '拍摄于').catch(() => {}),
  ])
  const paper = document.createElement('canvas')
  paper.width = 1440
  paper.height = 1792
  const pen = paper.getContext('2d')!
  const tint = pen.createLinearGradient(0, 0, 1320, 1792)
  tint.addColorStop(0, '#fffcf3')
  tint.addColorStop(0.45, '#fbf7ee')
  tint.addColorStop(1, '#f4ebd9')
  pen.fillStyle = tint
  pen.fillRect(0, 0, paper.width, paper.height)
  // Give the white borders a fine paper tooth, including on a phone screen.
  const grain = pen.createImageData(160, 160)
  for (let i = 0; i < grain.data.length; i += 4) {
    grain.data[i] = 88
    grain.data[i + 1] = 63
    grain.data[i + 2] = 32
    grain.data[i + 3] = Math.random() * 14
  }
  const tile = document.createElement('canvas')
  tile.width = tile.height = grain.width
  tile.getContext('2d')!.putImageData(grain, 0, 0)
  pen.fillStyle = pen.createPattern(tile, 'repeat')!
  pen.fillRect(0, 0, paper.width, paper.height)

  pen.save()
  pen.beginPath()
  pen.roundRect(54, 54, 1332, 1332, 7)
  pen.clip()
  pen.drawImage(picture, 54, 54, 1332, 1332)
  pen.strokeStyle = '#281e1b66'
  pen.lineWidth = 6
  pen.stroke()
  pen.restore()

  const style = getComputedStyle(document.documentElement)
  pen.save()
  pen.translate(75, 1556)
  pen.rotate(-0.023)
  pen.transform(1, 0, -0.06, 1, 0, 0)
  const font = (size: number) => `400 ${size}px ${style.getPropertyValue('--pen')}`
  pen.font = font(132)

  const max = 945
  const lines = [name]
  if (pen.measureText(name).width > max * 2) {
    // Long names get a second line. Keep emoji sequences together.
    const letters =
      typeof Intl.Segmenter === 'function'
        ? Array.from(
            new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(name),
            (part) => part.segment,
          )
        : Array.from(name)
    const mid = Math.ceil(letters.length / 2)
    lines.splice(0, 1, letters.slice(0, mid).join(''), letters.slice(mid).join(''))
  }
  const width = () => Math.max(...lines.map((line) => pen.measureText(line).width))
  const size = Math.min(lines.length === 1 ? 132 : 82, (132 * max) / Math.max(1, width()))
  pen.font = font(size)
  pen.textBaseline = 'middle'
  pen.fillStyle = pen.strokeStyle = '#172e41'
  pen.lineWidth = size * 0.013
  lines.forEach((line, index) => {
    const y = lines.length === 1 ? 0 : -62 + index * 89
    pen.strokeText(line, 0, y, max)
    pen.fillText(line, 0, y, max)
  })
  const end = Math.min(max, width())
  pen.beginPath()
  pen.moveTo(4, 85)
  pen.bezierCurveTo(end * 0.32, 60, end * 0.65, 85, end, 70)
  pen.quadraticCurveTo(end * 0.83, 79, 4, 88)
  pen.fillStyle = '#bd8748'
  pen.fill()
  pen.restore()

  pen.fillStyle = '#845126'
  pen.font = '400 39px ' + style.getPropertyValue('--song')
  pen.fillText('拍摄于', 78, 1720)
  pen.font = '500 43px ui-monospace, monospace'
  pen.fillText(timestamp(time), 220, 1720)
  for (const [x, y, r] of [
    [942, 1680, 31],
    [984, 1649, 13],
    [903, 1714, 10],
  ]) {
    pen.save()
    pen.translate(x, y)
    pen.scale(0.78, 1)
    pen.fillStyle = '#bd8b47'
    pen.beginPath()
    pen.moveTo(0, -r)
    for (let i = 0; i < 4; i++) {
      pen.quadraticCurveTo(0.09 * r, -0.09 * r, r, 0)
      pen.rotate(Math.PI / 2)
    }
    pen.fill()
    pen.restore()
  }

  // Integral modules and four blank modules on all sides survive social-app resizing.
  const matrix = qr.create(link, { errorCorrectionLevel: 'M' }).modules
  const step = Math.floor(364 / (matrix.size + 8))
  const edge = step * matrix.size
  const left = Math.round(1224 - edge / 2),
    top = Math.round(1587 - edge / 2)
  pen.fillStyle = '#122939'
  for (let row = 0; row < matrix.size; row++)
    for (let col = 0; col < matrix.size; col++)
      if (matrix.get(row, col)) pen.fillRect(left + col * step, top + row * step, step, step)
  const blob = await new Promise<Blob>((resolve, reject) =>
    paper.toBlob(
      (value) => (value ? resolve(value) : reject(new Error('相纸未能冲洗成功。'))),
      'image/jpeg',
      0.95,
    ),
  )
  const file = new File([blob], 'wishing-tree-' + time.getTime() + '.jpg', {
    type: blob.type,
    lastModified: time.getTime(),
  })
  const src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
  return { src, file }
}

export function sharePrint(
  { screen, heading }: Pick<Menu, 'screen' | 'heading'>,
  photograph: () => HTMLCanvasElement,
  wish?: number,
  back?: () => void,
) {
  const url = treeURL()
  if (wish) url.searchParams.set('wish', String(wish))
  const link = url.href
  const name = $('h1').textContent || '圣诞心愿树'
  const title = wish ? '有一份圣诞心愿等你打开' : '一起来布置「' + name + '」'
  const time = new Date()
  const ready = (async () => printPhoto(photograph(), name, time, link))()
  screen(
    'sharing',
    `${heading(wish ? '分享这份心愿' : '分享圣诞树')}
      <div class="print-tray" aria-busy="true">
        <span>正在冲洗相纸…</span>
        <img class="postcard" hidden alt="">
      </div>
      <p>${tree ? '持有链接或二维码的朋友可以查看整棵树。' : '扫一扫二维码，来树下挂一份心愿。'}</p>
      <div class="address-card"><div><input readonly aria-label="分享链接"><button class="copy">${icon('copy')}复制链接</button></div></div>
      <div class="print-actions">
        <button class="save primary" disabled>${icon('save')}保存海报</button>
        <button class="native secondary" hidden>${icon('share')}更多分享</button>
      </div>
      <div role="status" class="feedback"></div>`,
    back,
  )
  const panel = $('#content')
  const input = $<HTMLInputElement>('input', panel)
  const feedback = $('.feedback', panel)
  input.value = link
  input.onclick = () => input.select()
  $('.copy', panel).onclick = async () => {
    try {
      await navigator.clipboard.writeText(link)
      feedback.textContent = '已复制，可以发给朋友了。'
    } catch {
      input.select()
      feedback.textContent = '链接已选中，请手动复制。'
    }
  }
  let file: File | undefined
  const native = $<HTMLButtonElement>('.native', panel)
  if (navigator.share) {
    native.hidden = false
    native.onclick = async () => {
      try {
        if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ title, files: [file] })
        else await navigator.share({ title, text: title, url: link })
      } catch (error) {
        if ((error as Error).name !== 'AbortError') feedback.textContent = '请保存海报，或复制链接后分享。'
      }
    }
  }
  const tray = $('.print-tray', panel)
  const image = $<HTMLImageElement>('.postcard', panel)
  const save = $<HTMLButtonElement>('.save', panel)
  void ready
    .then((result) => {
      if (!tray.isConnected) return
      file = result.file
      image.alt = name + ' · 拍摄于 ' + timestamp(time) + ' · 扫码打开' + (wish ? '这份心愿' : '圣诞树')
      image.src = result.src
      image.hidden = false
      $('span', tray).hidden = true
      tray.setAttribute('aria-busy', 'false')
      if (!reduced.matches) tray.classList.add('develop')
      save.disabled = false
      const touch = matchMedia('(pointer: coarse)').matches
      if (touch) feedback.textContent = '长按相纸也可以保存到相册'
      save.onclick = () => {
        const anchor = document.createElement('a')
        anchor.download = result.file.name
        anchor.href = result.src
        anchor.click()
        feedback.textContent = touch ? '若未保存到相册，请长按海报存储图片。' : '已请求下载原图。'
      }
    })
    .catch(() => {
      if (!tray.isConnected) return
      tray.hidden = save.hidden = true
      feedback.textContent = '海报生成失败，仍可以分享链接。'
    })
}
