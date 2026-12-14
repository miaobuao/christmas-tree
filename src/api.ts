import { batchSize, decode, type BranchPage, type Branches, type Change } from './branches'
import { apiRoot, idPattern, treePath } from './address'
import { limits, type Filter, type Page, type Wish } from './model'
import type { Challenge } from './work'

const address = location.pathname.match(/^\/t\/([a-f0-9]{64})\/?$/)
if (!address && location.pathname !== '/') throw new Error('这棵树的地址不完整')
export const tree = address?.[1] ?? ''
export const root = apiRoot(tree)
export const treeURL = (id = tree) => new URL(treePath(id), location.origin)
export const validTree = (id: unknown): id is string => typeof id === 'string' && idPattern.test(id)

export const photoUrl = (id: number, thumb = false) => `${root}/wishes/${id}/${thumb ? 'thumb' : 'photo'}`

export async function api<T>(path = '', init?: RequestInit): Promise<T> {
  return jsonRequest<T>(root + '/wishes' + path, init)
}

export async function jsonRequest<T>(url: string, init?: RequestInit) {
  const response = await fetch(url, {
    credentials: 'omit',
    signal: AbortSignal.timeout(20000),
    ...init,
  }).catch(() => {
    throw new Error('未能连上圣诞树，请检查网络再试。')
  })
  const data = await response.json().catch(() => {
    throw new Error('圣诞树暂时没有回应，请稍后重试。')
  })
  if (response.status === 428 && data.challenge) throw new WorkRequired(data.challenge)
  if (!response.ok) throw new Error(data.error || '操作没有成功，请稍后再试。')
  return data as T
}

class WorkRequired extends Error {
  constructor(readonly challenge: Challenge) {
    super('请稍后再试。')
  }
}

async function solve(challenge: Challenge) {
  const worker = new Worker(new URL('./stamp.worker.ts', import.meta.url), { type: 'module' })
  let timer: number | undefined
  try {
    return await new Promise<string>((resolve, reject) => {
      timer = window.setTimeout(() => resolve(''), 10000)
      worker.onmessage = ({ data }) => resolve(data)
      worker.onerror = () => reject(new Error('无法完成发布验证，请稍后重试。'))
      worker.postMessage(challenge)
    })
  } finally {
    clearTimeout(timer)
    worker.terminate()
  }
}

let subscription = ''
export function setSubscription(id: string) {
  if (subscription === id) return
  subscription = id
  window.dispatchEvent(new Event('push-changed'))
}
export function subscriptionHeaders(): Record<string, string> {
  return subscription ? { 'X-Tree-Subscription': subscription } : {}
}

export async function postWish(body: FormData) {
  // Avoid uploading an entire photograph twice when proof is needed.
  let { challenge } = await jsonRequest<{ challenge?: Challenge }>(root + '/post-check')
  for (let attempt = 0; ; attempt++) {
    const proof = challenge ? await solve(challenge) : ''
    try {
      return await api<Wish>('', {
        method: 'POST',
        body,
        headers: { ...subscriptionHeaders(), ...(proof ? { 'X-Tree-Work': proof } : {}) },
      })
    } catch (e) {
      if (!(e instanceof WorkRequired) || attempt >= 2) throw e
      challenge = e.challenge
    }
  }
}

export async function list(filter: Filter = 'all', before?: number): Promise<Page> {
  const params = new URLSearchParams({ filter })
  if (before) params.set('before', String(before))
  return api<Page>('?' + params)
}

export async function loadBranches(signal: AbortSignal, progress: (loaded: number) => void) {
  let loaded = 0
  const pages: Branches[] = []
  let before = Number.MAX_SAFE_INTEGER
  while (true) {
    const response = await fetch(root + '/branches?before=' + before, {
      credentials: 'omit',
      signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
    })
    if (!response.ok) throw new Error('未能读取挂饰。')
    const page = decode((await response.json()) as BranchPage)
    if (page.ids.length) {
      if (!page.ids[0] || page.ids[0] >= before) throw new Error('Invalid branch cursor')
      before = page.ids[0]
      pages.push(page)
      loaded += page.ids.length
      if (!signal.aborted) progress(loaded)
    }
    if (page.ids.length < batchSize) return pages
  }
}

export function listen(refresh: () => void, update: (change: Change) => void) {
  // Subscribe before taking the snapshot so that concurrent writes can be
  // replayed. Still start promptly if WebSockets are blocked by the network.
  const fallback = window.setTimeout(refresh, 600)
  let delay = 1000
  let active: WebSocket | undefined
  let timer: number
  function identify() {
    if (active?.readyState === WebSocket.OPEN) active.send('push:' + subscription)
  }
  window.addEventListener('push-changed', identify)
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
      ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${root}/live`)
    } catch {
      retry()
      return
    }
    active = ws
    ws.onopen = () => {
      if (subscription) identify()
      clearTimeout(fallback)
      delay = 1000
      refresh()
    }
    ws.onmessage = ({ data }) => {
      if (data === 'admin') {
        window.dispatchEvent(new Event('admin-changed'))
        return
      }
      if (typeof data !== 'string' || !data.startsWith('{')) return refresh()
      const change: Change & { name?: string } = JSON.parse(data)
      if (typeof change.name === 'string') {
        window.dispatchEvent(new CustomEvent('tree-name', { detail: change.name }))
        return
      }
      if (Number.isSafeInteger(change.id) && Number.isInteger(change.code)) update(change)
      else refresh()
    }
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
