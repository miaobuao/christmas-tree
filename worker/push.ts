import { buildPushPayload, type PushSubscription, type VapidKeys } from '@block65/webcrypto-web-push'
import type { Kind } from '../src/model'
import { hash } from './admin'

export interface PushEnvironment {
  VAPID_PUBLIC_KEY?: string
  VAPID_PRIVATE_KEY?: string
  VAPID_SUBJECT?: string
}

function vapid(env: PushEnvironment): VapidKeys | undefined {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = env
  if (publicKey && privateKey && subject) return { publicKey, privateKey, subject }
}

export const subscriptionSchema = `
  CREATE TABLE IF NOT EXISTS subscriptions (
    id TEXT PRIMARY KEY, endpoint TEXT NOT NULL, auth TEXT NOT NULL, p256dh TEXT NOT NULL,
    removals INTEGER NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL,
    pending INTEGER NOT NULL DEFAULT 0, due INTEGER, wish INTEGER, kind TEXT,
    attempts INTEGER NOT NULL DEFAULT 0, revision INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS deliveries ON subscriptions(due) WHERE due IS NOT NULL;
`

function provider(endpoint: string) {
  if (!URL.canParse(endpoint)) return false
  const url = new URL(endpoint)
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.port ||
    url.hash ||
    url.href !== endpoint
  )
    return false
  const { hostname, pathname } = url
  if (hostname === 'fcm.googleapis.com') return /^\/(fcm\/send|wp)\/[^/]+$/.test(pathname)
  if (hostname === 'updates.push.services.mozilla.com') return pathname.startsWith('/wpush/')
  if (hostname === 'web.push.apple.com') return pathname.length > 1
  return /^[a-z0-9-]+\.notify\.windows\.com$/.test(hostname) && pathname.startsWith('/w/')
}

function bytes(key: string) {
  return Uint8Array.from(atob(key.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
}

async function subscriptionData(request: Request, tree: string) {
  if (!request.headers.get('Content-Type')?.startsWith('application/json') || !request.body) return
  const reader = request.body.getReader()
  const parts: Uint8Array[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > 8192) {
      void reader.cancel()
      return
    }
    parts.push(value)
  }
  const data = await new Response(new Blob(parts))
    .json<{ subscription?: PushSubscription; removals?: boolean }>()
    .catch(() => null)
  const sub = data?.subscription
  if (!sub || typeof sub.endpoint !== 'string' || sub.endpoint.length > 4096 || !provider(sub.endpoint))
    return
  const { auth, p256dh } = sub.keys ?? {}
  if (
    typeof auth !== 'string' ||
    typeof p256dh !== 'string' ||
    !/^[A-Za-z0-9_-]{22}$/.test(auth) ||
    !/^[A-Za-z0-9_-]{87}$/.test(p256dh)
  )
    return
  try {
    await crypto.subtle.importKey('raw', bytes(p256dh), { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  } catch {
    return
  }
  // An endpoint by itself is insufficient to look up or cancel a subscription.
  const id = await hash([tree, sub.endpoint, auth, p256dh].join('\n'))
  return { id, endpoint: sub.endpoint, auth, p256dh, removals: data?.removals === true }
}

const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export async function subscriptions(request: Request, env: PushEnvironment, sql: SqlStorage, tree: string) {
  const method = request.method
  const keys = vapid(env)
  if (method === 'GET') return reply({ publicKey: keys?.publicKey ?? null })
  if (!['PUT', 'POST', 'DELETE'].includes(method)) return reply({ error: '请求方式有误。' }, 405)
  const sub = await subscriptionData(request, tree)
  if (!sub) return reply({ error: '无法识别这个浏览器的通知地址。' }, 400)
  const { id, endpoint, auth, p256dh, removals } = sub
  if (method === 'PUT') {
    if (!keys) return reply({ error: '这棵树暂时无法发送通知。' }, 503)
    const now = Date.now()
    sql.exec(
      `INSERT INTO subscriptions(id,endpoint,auth,p256dh,removals,created,updated) VALUES(?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET removals=excluded.removals,updated=excluded.updated`,
      id,
      endpoint,
      auth,
      p256dh,
      Number(removals),
      now,
      now,
    )
  }
  if (method === 'DELETE') sql.exec('DELETE FROM subscriptions WHERE id=?', id)
  const [row] = sql.exec<{ removals: number }>('SELECT removals FROM subscriptions WHERE id=?', id).toArray()
  return reply({ id: row ? id : '', removals: !!row?.removals })
}

type Delivery = {
  id: string
  endpoint: string
  auth: string
  p256dh: string
  pending: number
  wish: number
  kind: Kind | 'removed'
  attempts: number
  revision: number
}
const clear = 'pending=0,due=NULL,wish=NULL,kind=NULL,attempts=0'
function schedule(storage: DurableObjectStorage) {
  const next = storage.sql
    .exec<{ due: number }>('SELECT due FROM subscriptions WHERE due IS NOT NULL ORDER BY due LIMIT 1')
    .toArray()[0]
  if (next) return storage.setAlarm(next.due)
}

// Merge a short burst at the first deadline. Each browser has its own retry
// state so a slow provider cannot hold up all other subscribers.
export function queueChange(ctx: DurableObjectState, request: Request, wish: number, kind: Delivery['kind']) {
  const sql = ctx.storage.sql
  if (kind === 'removed') sql.exec(`UPDATE subscriptions SET ${clear} WHERE wish=? AND removals=0`, wish)
  const due = Date.now() + 4500
  const changes = sql.exec(
    `UPDATE subscriptions SET pending=pending+1,wish=?,kind=?,attempts=0,revision=revision+1,
    due=MIN(COALESCE(due,?),?) WHERE id!=? AND (removals=1 OR ?!='removed')`,
    wish,
    kind,
    due,
    due,
    request.headers.get('X-Tree-Subscription') || '',
    kind,
  )
  if (changes.rowsWritten) return schedule(ctx.storage)
}

async function send(row: Delivery, keys: VapidKeys, tree: string, name: string) {
  const { endpoint, auth, p256dh, kind, wish, pending } = row
  const payload = await buildPushPayload(
    {
      data: { tree, name, kind, wish: kind === 'removed' ? null : wish, count: pending },
      options: { ttl: 3600, urgency: 'normal', topic: 'tree-' + (tree.slice(0, 24) || 'public') },
    },
    { endpoint, keys: { auth, p256dh }, expirationTime: null },
    keys,
  )
  const response = await fetch(endpoint, {
    ...payload,
    redirect: 'manual',
    signal: AbortSignal.timeout(8000),
  })
  void response.body?.cancel()
  return response.status
}

export async function deliver(ctx: DurableObjectState, env: PushEnvironment, tree: string, name: string) {
  const sql = ctx.storage.sql
  const keys = vapid(env)
  if (!keys) return
  const rows = sql
    .exec<Delivery>(
      `SELECT id,endpoint,auth,p256dh,pending,wish,kind,attempts,revision FROM subscriptions
    WHERE due<=? ORDER BY due LIMIT 12`,
      Date.now(),
    )
    .toArray()
  const visible = new Set(ctx.getWebSockets().map((socket) => socket.deserializeAttachment()))
  for (let i = 0; i < rows.length; i += 4) {
    await Promise.all(
      rows.slice(i, i + 4).map(async (row) => {
        const status = visible.has(row.id) ? 204 : await send(row, keys, tree, name).catch(() => 0)
        // New changes may have arrived while awaiting the push service.
        if (status === 404 || status === 410) {
          sql.exec('DELETE FROM subscriptions WHERE id=?', row.id)
        } else if ((!status || status === 429 || status >= 500) && row.attempts < 3) {
          sql.exec(
            'UPDATE subscriptions SET attempts=attempts+1,due=? WHERE id=? AND revision=?',
            Date.now() + 30000 * 4 ** row.attempts,
            row.id,
            row.revision,
          )
        } else sql.exec(`UPDATE subscriptions SET ${clear} WHERE id=? AND revision=?`, row.id, row.revision)
      }),
    )
  }
  await schedule(ctx.storage)
}
