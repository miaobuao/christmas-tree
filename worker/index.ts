import { batchSize, designCode, encode, type Change, type Design } from '../src/branches'
import { DurableObject } from 'cloudflare:workers'
import { kinds, limits, shows, isShape, type Kind, type Page, type Show, type Wish } from '../src/model'

interface Env {
  TREE: DurableObjectNamespace<ChristmasTree>
  TREE_ADMIN_KEY?: string
}

const pageSize = 48
const maxRequest = limits.photo + limits.thumb + 16 * 1024
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const error = (message: string, status: number) => json({ error: message }, status)
const missing = () => error('这份心愿已被摘下，去看看别的吧。', 404)

class Invalid extends Error {}

function readText(data: FormData, key: string, max: number) {
  const raw = data.get(key) ?? ''
  if (typeof raw !== 'string') throw new Invalid('请检查文字内容。')
  // Browser form serialization converts textarea line breaks into CRLF.
  const field = raw.replace(/\r\n?/g, '\n')
  if (field.length > max || field.includes('\0')) {
    throw new Invalid('请检查文字内容和长度。')
  }
  return field.trim()
}

// Bound chunked requests too, before parsing multipart or allocating a large blob.
async function parsePost(request: Request) {
  const type = request.headers.get('content-type') || ''
  if (!type.startsWith('multipart/form-data;') || !request.body) throw new Invalid('请选择要挂上的心愿。')
  if (Number(request.headers.get('content-length')) > maxRequest) throw new Invalid('照片太大了。')
  const reader = request.body.getReader()
  const parts: Uint8Array[] = []
  let size = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxRequest) {
      void reader.cancel()
      throw new Invalid('照片太大了。')
    }
    parts.push(value)
  }
  const data = await new Response(new Blob(parts), { headers: { 'content-type': type } })
    .formData()
    .catch(() => {
      throw new Invalid('无法读取心愿，请重新提交。')
    })
  const kind = readText(data, 'kind', 10) as Kind
  const shape = readText(data, 'shape', 16) || 'classic'
  if (!isShape(shape) || (kind === 'gift' && shape !== 'classic')) throw new Invalid('请选择可用的挂饰造型。')
  const text = readText(data, 'text', limits.text)
  const author = readText(data, 'author', limits.author) || '匿名的朋友'
  const gift = kind === 'gift' ? (readText(data, 'gift', 20) as Show) : null
  if (!Object.hasOwn(kinds, kind)) throw new Invalid('请选择留言、照片或礼物。')
  if (kind === 'message' && !text) throw new Invalid('先写一句祝福吧。')
  if (gift !== null && !Object.hasOwn(shows, gift)) throw new Invalid('请选择一份礼物。')

  async function jpeg(key: 'photo' | 'thumb') {
    const file = data.get(key)
    if (!(file instanceof File) || file.type !== 'image/jpeg' || file.size > limits[key]) {
      throw new Invalid('请换一张可以读取的照片。')
    }
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (
      bytes.length < 16 ||
      bytes[0] !== 255 ||
      bytes[1] !== 216 ||
      bytes[2] !== 255 ||
      bytes.at(-2) !== 255 ||
      bytes.at(-1) !== 217
    ) {
      throw new Invalid('照片格式不正确。')
    }
    return bytes.buffer
  }
  const photo = kind === 'photo' ? await jpeg('photo') : null
  const thumb = kind === 'photo' ? await jpeg('thumb') : null
  return { kind, shape, author, text, gift, photo, thumb }
}

async function hash(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('')
}

type Row = Omit<Wish, 'mine'> & { mine: number }
const columns = `id, kind, author, text, gift, created, owner = ? AS mine,
  COALESCE((SELECT shape FROM pendants WHERE pendants.id = wishes.id), 'classic') AS shape`
const asWish = (row: Row): Wish => ({ ...row, mine: Boolean(row.mine) })

export class ChristmasTree extends DurableObject<Env> {
  private sql = this.ctx.storage.sql

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS wishes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kind TEXT NOT NULL, author TEXT NOT NULL, text TEXT NOT NULL,
        gift TEXT, created INTEGER NOT NULL, owner TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS by_owner ON wishes(owner, id);
      CREATE INDEX IF NOT EXISTS by_kind ON wishes(kind, id);
      CREATE TABLE IF NOT EXISTS images (
        id INTEGER PRIMARY KEY REFERENCES wishes(id) ON DELETE CASCADE,
        photo BLOB NOT NULL, thumb BLOB NOT NULL
      );
      CREATE TABLE IF NOT EXISTS pendants (
        id INTEGER PRIMARY KEY REFERENCES wishes(id) ON DELETE CASCADE, shape TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS rate (client TEXT PRIMARY KEY, minute INTEGER, n INTEGER);
    `)
  }

  private list(url: URL, owner: string) {
    const before = Number(url.searchParams.get('before') || Number.MAX_SAFE_INTEGER)
    const filter = url.searchParams.get('filter') || 'all'
    if (!Number.isSafeInteger(before) || before <= 0) return error('页码有误。', 400)
    let condition = ''
    const params: string[] = []
    if (filter === 'mine') {
      condition = 'AND owner = ?'
      params.push(owner)
    } else if (Object.hasOwn(kinds, filter)) {
      condition = 'AND kind = ?'
      params.push(filter)
    } else if (filter !== 'all') return error('分类有误。', 400)

    const rows = this.sql
      .exec<Row>(
        `SELECT ${columns} FROM wishes WHERE id < ? ${condition} ORDER BY id DESC LIMIT ?`,
        owner,
        before,
        ...params,
        pageSize + 1,
      )
      .toArray()
    const { total } = this.sql
      .exec<{ total: number }>(`SELECT COUNT(*) AS total FROM wishes WHERE 1=1 ${condition}`, ...params)
      .one()
    return json({
      items: rows.slice(0, pageSize).map(asWish),
      more: rows.length > pageSize,
      total,
    } satisfies Page)
  }

  private branches(url: URL) {
    const before = Number(url.searchParams.get('before') || Number.MAX_SAFE_INTEGER)
    if (!Number.isSafeInteger(before) || before <= 0) return error('页码有误。', 400)
    const rows = this.sql.exec<Design & { id: number }>(
      `SELECT w.id, w.kind, w.gift, COALESCE(p.shape, 'classic') AS shape
         FROM wishes w LEFT JOIN pendants p ON p.id = w.id
         WHERE w.id < ? ORDER BY w.id DESC LIMIT ?`,
      before,
      batchSize,
    )
    return json(encode(rows))
  }

  private notify(change: Change) {
    // Only public placement information is broadcast. Ownership stays per viewer.
    const data = JSON.stringify(change)
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send(data)
      } catch {
        /* client disconnected */
      }
    }
  }

  webSocketMessage(socket: WebSocket) {
    socket.close(1008, 'Read only')
  }

  webSocketClose(socket: WebSocket, code: number, reason: string) {
    // Hibernating sockets need to finish the closing handshake when a tab hides.
    if (code === 1006) return
    if (code === 1005) socket.close()
    else socket.close(code, reason)
  }

  private async create(request: Request, token: string, owner: string) {
    const minute = Math.floor(Date.now() / 60000)
    const source = request.headers.get('CF-Connecting-IP') || 'local'
    const client = await hash(minute + ':' + source)
    this.sql.exec('DELETE FROM rate WHERE minute < ?', minute)
    const { n } = this.sql
      .exec<{ n: number }>(
        `INSERT INTO rate VALUES (?, ?, 1)
      ON CONFLICT(client) DO UPDATE SET n=n+1 RETURNING n`,
        client,
        minute,
      )
      .one()
    if (n > 12) return error('挂得太快啦，请稍等一分钟。', 429)

    const { kind, shape, author, text, gift, photo, thumb } = await parsePost(request)
    const created = Date.now()
    const id = this.ctx.storage.transactionSync(() => {
      const row = this.sql
        .exec<{ id: number }>(
          `
        INSERT INTO wishes (kind, author, text, gift, created, owner)
        VALUES (?, ?, ?, ?, ?, ?) RETURNING id`,
          kind,
          author,
          text,
          gift,
          created,
          owner,
        )
        .one()
      if (shape !== 'classic') this.sql.exec('INSERT INTO pendants (id, shape) VALUES (?, ?)', row.id, shape)
      if (photo && thumb) this.sql.exec('INSERT INTO images VALUES (?, ?, ?)', row.id, photo, thumb)
      return row.id
    })
    const response = json({ id, kind, shape, author, text, gift, created, mine: true } satisfies Wish, 201)
    const secure = request.url.startsWith('https:') ? '; Secure' : ''
    response.headers.set(
      'Set-Cookie',
      `tree_owner=${token}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=31536000${secure}`,
    )
    this.notify({ id, code: designCode({ kind, shape, gift }) })
    return response
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/api/live' && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const [client, server] = Object.values(new WebSocketPair())
      this.ctx.acceptWebSocket(server)
      return new Response(null, { status: 101, webSocket: client })
    }

    if (url.pathname === '/api/branches' && request.method === 'GET') return this.branches(url)
    const cookie = request.headers.get('Cookie') || ''
    const token = /(?:^|;\s*)tree_owner=([\da-f-]{36})(?:;|$)/.exec(cookie)?.[1] || crypto.randomUUID()
    const owner = await hash(token)
    if (url.pathname === '/api/wishes') {
      if (request.method === 'GET') return this.list(url, owner)
      if (request.method === 'POST') {
        try {
          return await this.create(request, token, owner)
        } catch (err) {
          if (err instanceof Invalid) return error(err.message, 400)
          throw err
        }
      }
      return error('请求方式有误。', 405)
    }

    const match = /^\/api\/wishes\/(\d+)(?:\/(photo|thumb))?$/.exec(url.pathname)
    if (!match || !Number.isSafeInteger(Number(match[1]))) return missing()
    const id = Number(match[1])
    if (request.method === 'GET' && match[2]) {
      const [row] = this.sql
        .exec<{ data: ArrayBuffer }>(`SELECT ${match[2]} AS data FROM images WHERE id = ?`, id)
        .toArray()
      if (!row) return missing()
      return new Response(row.data, {
        headers: {
          'Content-Type': 'image/jpeg',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'private, no-cache',
          'Content-Security-Policy': "default-src 'none'; sandbox",
        },
      })
    }
    const [row] = this.sql.exec<Row>(`SELECT ${columns} FROM wishes WHERE id = ?`, owner, id).toArray()
    if (!row) return missing()
    if (request.method === 'GET') return json(asWish(row))
    if (request.method === 'DELETE' && !match[2]) {
      const admin = this.env.TREE_ADMIN_KEY
      if (!row.mine && !(admin && request.headers.get('Authorization') === 'Bearer ' + admin)) {
        return error('只能摘下自己挂的心愿。', 403)
      }
      this.sql.exec('DELETE FROM wishes WHERE id = ?', id)
      this.notify({ id, code: -1 })
      return json({ ok: true })
    }
    return error('请求方式有误。', 405)
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const origin = request.headers.get('Origin')
    if (origin && url.origin !== origin) return error('请在圣诞树页面中操作。', 403)
    if (!url.pathname.startsWith('/api/')) return missing()
    try {
      return await env.TREE.getByName('village').fetch(request)
    } catch (err) {
      console.error('Tree request failed', err)
      return error('圣诞树暂时无法连接，请稍后再试。', 503)
    }
  },
} satisfies ExportedHandler<Env>
