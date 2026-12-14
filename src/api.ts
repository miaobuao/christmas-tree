import { limits, type Filter, type Kind, type Show, type Page, type Wish } from './model'

const sample = (id: number, kind: Kind, author: string, text: string, gift: Show | null = null): Wish => ({
  id,
  kind,
  author,
  text,
  gift,
  created: 0,
  mine: false,
})

// Built-in ornaments don't need a seed migration and have separate, negative IDs.
export const examples = [
  sample(-1, 'message', '小满', '今年最后一场雪，想和你一起看。\n记得戴上我织的那条围巾。'),
  sample(
    -2,
    'gift',
    '冬日邮差',
    '送你一片会跳舞的夜空。愿明年的旅行清单上，多一个我们一起去过的地方。',
    'aurora',
  ),
  sample(-3, 'photo', '栗子', '第一顶圣诞帽，只戴了三秒钟。还好我按快门够快。'),
  sample(-4, 'message', '阿屿', '给明年的自己：\n多拍一点傻照片，多坐几趟慢火车，见想见的人。'),
  sample(-5, 'photo', '南风', '傍晚五点，山谷里的灯一盏一盏亮了。我们借住的小屋是最暖的那一间。'),
  sample(-6, 'gift', '星星', '还记得小时候在雪地里捂住耳朵等烟花吗？这一场，送给你。', 'firework'),
  sample(-7, 'message', '林间', '愿你回家的路上，总有一盏灯为你亮着。\n圣诞快乐！'),
  sample(-8, 'photo', '麦子', '我们给他取名叫十二月，围巾是向邻居借的。'),
]

const albums = new Map([
  [-3, 'cookie'],
  [-5, 'cottage'],
  [-8, 'snowman'],
])
export const photoUrl = (id: number, thumb = false) =>
  id < 0 ? `/art/${albums.get(id)}.webp` : `/api/wishes/${id}/${thumb ? 'thumb' : 'photo'}`
export function art(wish: Wish) {
  if (wish.kind === 'photo') return photoUrl(wish.id, true)
  const variant = Math.abs(wish.id) % 2
  const file =
    wish.kind === 'gift' ? (wish.gift === 'firework' ? 'champagne' : 'ruby') : variant ? 'letter' : 'wish'
  return `/art/${file}.webp`
}

export async function api<T>(path = '', init?: RequestInit): Promise<T> {
  const response = await fetch('/api/wishes' + path, { signal: AbortSignal.timeout(20000), ...init }).catch(
    () => {
      throw new Error('未能连上圣诞树，请检查网络再试。')
    },
  )
  const data = await response.json().catch(() => {
    throw new Error('圣诞树暂时没有回应，请稍后重试。')
  })
  if (!response.ok) throw new Error(data.error || '操作没有成功，请稍后再试。')
  return data as T
}

export async function list(filter: Filter = 'all', before?: number): Promise<Page> {
  const params = new URLSearchParams({ filter })
  if (before) params.set('before', String(before))
  const page = await api<Page>('?' + params)
  const samples = examples.filter((item) => filter === 'all' || item.kind === filter)
  if (!page.more) page.items.push(...samples)
  page.total += samples.length
  return page
}

export function listen(refresh: () => void) {
  let delay = 1000
  let active: WebSocket | undefined
  let timer: number
  function retry() {
    active = undefined
    if (document.hidden) return
    timer = window.setTimeout(() => {
      if (delay >= 30000) refresh()
      subscribe()
    }, delay)
    delay = Math.min(delay * 2, 30000)
  }
  function subscribe() {
    if (document.hidden || active) return
    clearTimeout(timer)
    let ws: WebSocket
    try {
      ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/live`)
    } catch {
      retry()
      return
    }
    active = ws
    ws.onopen = () => {
      delay = 1000
      refresh()
    }
    ws.onmessage = () => refresh()
    ws.onclose = retry
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearTimeout(timer)
      active?.close()
    } else subscribe()
  })
  window.addEventListener('pagehide', () => active?.close())
  window.addEventListener('pageshow', subscribe)
  subscribe()
}

// Decode and re-encode locally. Only the two resized JPEGs leave the browser.
export async function preparePhoto(file: File) {
  if (file.size > 24 * 1024 * 1024) throw new Error('请选一张小于 24 MB 的照片。')
  if (!/^image\/(jpeg|png|webp|avif|heic|heif)$/i.test(file.type))
    throw new Error('请选择 JPG、PNG 或 WebP 照片。')
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('浏览器无法解码这张图片，请换一张 JPG 或 PNG。')
  })
  try {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    async function resize(side: number, max: number) {
      for (let quality = 0.9; quality >= 0.49; quality -= 0.1) {
        const k = Math.min(1, side / Math.max(bitmap.width, bitmap.height))
        canvas.width = Math.max(1, Math.round(k * bitmap.width))
        canvas.height = Math.max(1, Math.round(k * bitmap.height))
        ctx.fillStyle = '#f9eed6'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/jpeg', quality),
        )
        if (blob && blob.size <= max) return blob
        side *= 0.82
      }
      throw new Error('没能压缩这张照片，请换一张试试。')
    }
    return { photo: await resize(1600, limits.photo), thumb: await resize(240, limits.thumb) }
  } finally {
    bitmap.close()
  }
}
