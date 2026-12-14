import { keyType, proofBytes, signatureType } from './address'
import { jsonRequest, root, tree, validTree, subscriptionHeaders } from './api'

type Device = { publicKey: string; privateKey: CryptoKey }
let current: Device | undefined
const recentKey = 'last-managed-tree'
const adminPath = root + '/admin'
export function isAdmin() {
  return !!current
}
export function recentTree() {
  try {
    const id = localStorage.getItem(recentKey)
    if (validTree(id)) return id
  } catch {
    /* Storage can be disabled. */
  }
}

const base64 = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)))

async function newDevice(): Promise<Device> {
  if (!crypto.subtle) throw new Error('请使用 HTTPS 打开圣诞树，才能管理心愿。')
  const keys = await crypto.subtle.generateKey(keyType, false, ['sign', 'verify'])
  return {
    publicKey: base64(await crypto.subtle.exportKey('raw', keys.publicKey)),
    privateKey: keys.privateKey,
  }
}

// IndexedDB can store the non-extractable CryptoKey itself. Resolve writes
// only after commit, since claiming a tree immediately navigates to its URL.
function stored(id: string, change?: Device | null) {
  return new Promise<Device | undefined>((resolve, reject) => {
    const open = indexedDB.open('wishing-tree', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('devices')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      try {
        const tx = db.transaction('devices', change === undefined ? 'readonly' : 'readwrite')
        const devices = tx.objectStore('devices')
        const read = change === undefined ? devices.get(id) : undefined
        if (change === null) devices.delete(id)
        else if (change) devices.put(change, id)
        tx.oncomplete = () => resolve(read?.result)
        tx.onabort = () => reject(tx.error)
      } catch (error) {
        reject(error)
      } finally {
        db.close()
      }
    }
  })
}

async function remember(id: string, device: Device) {
  try {
    await stored(id, device)
  } catch {
    return false
  }
  try {
    localStorage.setItem(recentKey, id)
  } catch {
    /* The shortcut is optional. */
  }
  return true
}

async function signed<T>(device: Device, method: string, path: string, body?: string) {
  const time = String(Date.now())
  const proof = await crypto.subtle.sign(
    signatureType,
    device.privateKey,
    proofBytes(method, path, time, body),
  )
  return jsonRequest<T>(path, {
    method,
    body,
    headers: {
      ...subscriptionHeaders(),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Tree ${device.publicKey}.${time}.${base64(proof)}`,
    },
  })
}

export async function claimTree(password: string, name: string) {
  const device = await newDevice()
  const { id } = await jsonRequest<{ id: string }>('/api/trees', {
    method: 'POST',
    headers: {
      'X-Tree-Device': device.publicKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password, name }),
  })
  if (!validTree(id)) throw new Error('未能取得圣诞树地址，请稍后重试。')
  return { id, saved: await remember(id, device) }
}

async function authenticate(device: Device, password: string, replacement?: string) {
  await jsonRequest(adminPath, {
    method: replacement ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Tree-Device': device.publicKey },
    body: JSON.stringify({ password, next: replacement }),
  })
}

export async function login(password: string) {
  const device = await newDevice()
  await authenticate(device, password)
  current = device
  return remember(tree, device)
}

export async function changePassword(password: string, next: string) {
  if (!current) throw new Error('请先登录。')
  if (!next) throw new Error('请输入新密码。')
  await authenticate(current, password, next)
}

export async function restore(recheck = false) {
  if (recheck && !current) return
  const device = recheck ? current : await stored(tree).catch(() => undefined)
  if (!device) {
    current = undefined
    return
  }
  const { admin } = await signed<{ admin: boolean }>(device, 'GET', adminPath)
  current = admin ? device : undefined
  if (!admin) await forget()
}

export async function logout() {
  if (current) await signed(current, 'DELETE', adminPath)
  current = undefined
  await forget()
}

async function forget() {
  await stored(tree, null).catch(() => undefined)
  if (recentTree() === tree) {
    try {
      localStorage.removeItem(recentKey)
    } catch {
      /* Storage can be disabled. */
    }
  }
}

export async function removeWish(id: number) {
  if (!current) throw new Error('请先输入这棵树的管理员密码。')
  await signed(current, 'DELETE', root + '/wishes/' + id)
}

export async function renameTree(name: string) {
  if (!current) throw new Error('请先登录这棵树。')
  return signed<{ name: string }>(current, 'PATCH', root + '/settings', JSON.stringify({ name }))
}
