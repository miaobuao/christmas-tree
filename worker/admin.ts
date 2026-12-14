import { keyType, signatureType, proofBytes } from '../src/address'

const encoder = new TextEncoder()
export async function hash(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value))
  return Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('')
}

export async function passwords(request: Request) {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return
  const data = await request.json<{ password?: unknown; next?: unknown; name?: unknown }>().catch(() => null)
  if (typeof data?.password !== 'string' || !data.password) return
  const next = typeof data.next === 'string' ? data.next : undefined
  return { password: data.password, next, name: typeof data.name === 'string' ? data.name.trim() : '' }
}

function decode(value: string) {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0))
}
async function importDevice(device: string) {
  if (!/^[A-Za-z0-9+/]{87}=$/.test(device)) return
  try {
    return await crypto.subtle.importKey('raw', decode(device), keyType, false, ['verify'])
  } catch {
    return
  }
}
export async function deviceKey(request: Request) {
  const key = request.headers.get('X-Tree-Device') ?? ''
  return (await importDevice(key)) ? key : ''
}
export async function signedDevice(request: Request, body = '') {
  const match = /^Tree ([A-Za-z0-9+/]{87}=)\.(\d{13})\.([A-Za-z0-9+/]{86}==)$/.exec(
    request.headers.get('Authorization') ?? '',
  )
  if (!match || Math.abs(Date.now() - Number(match[2])) > 300000) return ''
  const [, device, time, signature] = match
  const key = await importDevice(device)
  if (!key) return ''
  const data = proofBytes(request.method, new URL(request.url).pathname, time, body)
  return (await crypto.subtle.verify(signatureType, key, decode(signature), data)) ? device : ''
}
