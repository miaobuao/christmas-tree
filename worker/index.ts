import { batchSize, designCode, encode, type Change, type Design } from '../src/branches'
import { DurableObject } from 'cloudflare:workers'
import { kinds, limits, shows, isShape, type Kind, type Page, type Show, type Wish } from '../src/model'

import { apiRoot } from '../src/address'
import { deviceKey, hash, passwords, signedDevice } from './admin'
import { passwordHash, checkPassword } from './password'
import { routeTree } from './routes'
import { reserve, rejected, type Action } from './quota'

export interface Env {
  ASSETS: Fetcher
  TREE: DurableObjectNamespace<ChristmasTree>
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

const columns = 'id, kind, author, text, gift, created, shape'

export class ChristmasTree extends DurableObject<Env> {
  private sql = this.ctx.storage.sql
  private get treeId() {
    return this.ctx.id.equals(this.env.TREE.idFromName('public')) ? '' : this.ctx.id.toString()
  }

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS wishes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kind TEXT NOT NULL, author TEXT NOT NULL, text TEXT NOT NULL,
        gift TEXT, created INTEGER NOT NULL, shape TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS by_kind ON wishes(kind, id);
      CREATE TABLE IF NOT EXISTS images (
        id INTEGER PRIMARY KEY REFERENCES wishes(id) ON DELETE CASCADE,
        photo BLOB NOT NULL, thumb BLOB NOT NULL
      );
      CREATE TABLE IF NOT EXISTS tree_settings (id INTEGER PRIMARY KEY CHECK (id=1), name TEXT NOT NULL, digest TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS admin_devices (device TEXT PRIMARY KEY);
      CREATE TABLE IF NOT EXISTS quota (token TEXT PRIMARY KEY,client TEXT NOT NULL,expires INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS by_client ON quota(client,expires);
      CREATE INDEX IF NOT EXISTS by_expiry ON quota(expires);
    `)
  }

  private list(url: URL) {
    const before = Number(url.searchParams.get('before') || Number.MAX_SAFE_INTEGER)
    const filter = url.searchParams.get('filter') || 'all'
    if (!Number.isSafeInteger(before) || before <= 0) return error('页码有误。', 400)
    let condition = ''
    const params: string[] = []
    if (Object.hasOwn(kinds, filter)) {
      condition = 'AND kind = ?'
      params.push(filter)
    } else if (filter !== 'all') return error('分类有误。', 400)

    const rows = this.sql
      .exec<Pick<Wish, keyof Wish>>(
        `SELECT ${columns} FROM wishes WHERE id < ? ${condition} ORDER BY id DESC LIMIT ?`,
        before,
        ...params,
        pageSize + 1,
      )
      .toArray()
    const { total } = this.sql
      .exec<{ total: number }>(`SELECT COUNT(*) AS total FROM wishes WHERE 1=1 ${condition}`, ...params)
      .one()
    return json({
      name: this.treeId
        ? this.sql.exec<{ name: string }>('SELECT name FROM tree_settings').one().name
        : undefined,
      items: rows.slice(0, pageSize),
      more: rows.length > pageSize,
      total,
    } satisfies Page)
  }

  private branches(url: URL) {
    const before = Number(url.searchParams.get('before') || Number.MAX_SAFE_INTEGER)
    if (!Number.isSafeInteger(before) || before <= 0) return error('页码有误。', 400)
    const rows = this.sql.exec<Design & { id: number }>(
      `SELECT id,kind,gift,shape FROM wishes WHERE id < ? ORDER BY id DESC LIMIT ?`,
      before,
      batchSize,
    )
    return json(encode(rows))
  }

  private notify(change: Change | 'admin') {
    // Only placement information is broadcast to this tree.
    const data = typeof change === 'string' ? change : JSON.stringify(change)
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

  // Store posting limits in a single object so changing the URL cannot
  // reset a network's budget. Only a hash of the IP is used as a key.
  posting(client: string, tree: string, proof: string, preview: boolean) {
    return reserve(this.sql, 'wish', client, tree, proof, preview, crypto.randomUUID())
  }

  private async limit(
    request: Request,
    action: Action,
    token: string = crypto.randomUUID(),
    preview = false,
  ) {
    const source = request.headers.get('CF-Connecting-IP') || 'local'
    const client = await hash(action + ':' + source)
    if (action === 'wish') {
      const bucket = this.treeId ? this.env.TREE.getByName('public') : this
      return rejected(
        await bucket.posting(client, this.treeId, request.headers.get('X-Tree-Work') || '', preview),
        preview,
      )
    }
    return rejected(await reserve(this.sql, action, client, this.treeId, '', false, token))
  }

  // Only the Worker binding can call this RPC. Neither the public tree nor
  // an already initialized tree can be claimed by knowing its address.
  async initialize(device: string, password: string, name: string) {
    if (!this.treeId) throw new Error('Reserved tree')
    const digest = await passwordHash(password)
    this.ctx.storage.transactionSync(() => {
      this.sql.exec('INSERT INTO tree_settings(id,name,digest) VALUES(1,?,?)', name, digest)
      if (device) this.sql.exec('INSERT INTO admin_devices VALUES(?)', device)
    })
  }

  private async claim(request: Request) {
    if (request.method !== 'POST') return error('请求方式有误。', 405)
    const device = await deviceKey(request)
    if (!device && request.headers.has('X-Tree-Device')) return error('无法注册此浏览器。', 400)
    const credentials = await passwords(request)
    if (!credentials) return error('请设置管理员密码。', 400)
    if (credentials.name.length > limits.name || /[\u0000-\u001f]/.test(credentials.name))
      return error('请检查树名的内容和长度。', 400)
    const id = this.env.TREE.newUniqueId()
    const token = crypto.randomUUID()
    const denial = await this.limit(request, 'claim', token)
    if (denial) return denial
    try {
      await this.env.TREE.get(id).initialize(device, credentials.password, credentials.name)
    } catch (error) {
      this.sql.exec('DELETE FROM quota WHERE token=?', token)
      throw error
    }
    return json({ id: id.toString() }, 201)
  }

  private async authenticated(request: Request) {
    if (!this.treeId) return ''
    const device = await signedDevice(request)
    if (!device) return ''
    return this.sql.exec('SELECT 1 FROM admin_devices WHERE device=?', device).toArray().length ? device : ''
  }

  private async admin(request: Request) {
    const method = request.method
    if (method === 'GET' || method === 'DELETE') {
      const device = await this.authenticated(request)
      if (method === 'DELETE') {
        if (!device) return error('此浏览器已退出管理。', 403)
        this.sql.exec('DELETE FROM admin_devices WHERE device=?', device)
        return json({ admin: false })
      }
      return json({ admin: !!device })
    }
    if (method !== 'POST' && method !== 'PUT') return error('请求方式有误。', 405)
    const denial = await this.limit(request, 'login')
    if (denial) return denial
    const device = await deviceKey(request)
    if (!device) return error('无法注册此浏览器。', 400)
    const values = await passwords(request)
    if (!values) return error('请输入管理员密码。', 400)
    const next = method === 'PUT' ? values.next : undefined
    if (method === 'PUT' && !next) return error('请输入新密码。', 400)
    const stored = () => this.sql.exec<{ digest: string }>('SELECT digest FROM tree_settings').one().digest
    const digest = stored()
    if (!(await checkPassword(values.password, digest))) return error('管理员密码不正确。', 403)
    const replacement = next && (await passwordHash(next))
    // A concurrent password change must invalidate pending sign-ins too.
    if (digest !== stored()) return error('密码已更改，请重新登录。', 403)
    this.ctx.storage.transactionSync(() => {
      if (replacement) {
        this.sql.exec('UPDATE tree_settings SET digest=?', replacement)
        this.sql.exec('DELETE FROM admin_devices')
      }
      this.sql.exec('INSERT OR IGNORE INTO admin_devices VALUES(?)', device)
    })
    if (next) this.notify('admin')
    return json({ admin: true })
  }

  private async create(request: Request) {
    const { kind, shape, author, text, gift, photo, thumb } = await parsePost(request)
    const denial = await this.limit(request, 'wish')
    if (denial) return denial
    const created = Date.now()
    const id = this.ctx.storage.transactionSync(() => {
      const row = this.sql
        .exec<{ id: number }>(
          `
        INSERT INTO wishes (kind, author, text, gift, created, shape)
        VALUES (?, ?, ?, ?, ?, ?) RETURNING id`,
          kind,
          author,
          text,
          gift,
          created,
          shape,
        )
        .one()
      if (photo && thumb) this.sql.exec('INSERT INTO images VALUES (?, ?, ?)', row.id, photo, thumb)
      return row.id
    })
    const response = json({ id, kind, shape, author, text, gift, created } satisfies Wish, 201)
    this.notify({ id, code: designCode({ kind, shape, gift }) })
    return response
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    if (this.treeId) {
      if (!this.sql.exec('SELECT id FROM tree_settings').toArray().length)
        return error('没有找到这棵树。', 404)
      url.pathname = '/api' + url.pathname.slice(apiRoot(this.treeId).length)
    }
    if (url.pathname === '/api/trees' && !this.treeId) return this.claim(request)
    if (url.pathname === '/api/admin' && this.treeId) return this.admin(request)
    if (url.pathname === '/api/live' && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const [client, server] = Object.values(new WebSocketPair())
      this.ctx.acceptWebSocket(server)
      return new Response(null, { status: 101, webSocket: client })
    }

    if (url.pathname === '/api/post-check' && request.method === 'GET') {
      return (await this.limit(request, 'wish', undefined, true)) ?? json({})
    }
    if (url.pathname === '/api/branches' && request.method === 'GET') return this.branches(url)
    if (url.pathname === '/api/wishes') {
      if (request.method === 'GET') return this.list(url)
      if (request.method === 'POST') {
        try {
          return await this.create(request)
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
    const [row] = this.sql
      .exec<Pick<Wish, keyof Wish>>(`SELECT ${columns} FROM wishes WHERE id = ?`, id)
      .toArray()
    if (!row) return missing()
    if (request.method === 'GET') return json(row)
    if (request.method === 'DELETE' && !match[2]) {
      if (!this.treeId) return error('公共树上的心愿不能摘下。', 403)
      if (!(await this.authenticated(request))) return error('只有这棵树的管理员才能摘下心愿。', 403)
      if (!this.sql.exec('DELETE FROM wishes WHERE id = ?', id).rowsWritten) return missing()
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
    if (url.pathname.startsWith('/api/') && origin && url.origin !== origin)
      return error('请在圣诞树页面中操作。', 403)
    try {
      return await routeTree(request, env, url)
    } catch (err) {
      console.error('Tree request failed', err)
      return error('圣诞树暂时无法连接，请稍后再试。', 503)
    }
  },
} satisfies ExportedHandler<Env>
