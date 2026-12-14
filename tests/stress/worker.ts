// Only the local stress configuration imports this subclass. Its binding,
// class name, persistence directory and service name are isolated.
import worker, { ChristmasTree, type Env } from '../../worker/index'

export default {
  async fetch(request: Request<unknown, IncomingRequestCfProperties>, env: Env) {
    const url = new URL(request.url)
    const seed = /^\/api\/trees\/([a-f0-9]{64})\/seed$/.exec(url.pathname)
    if (!seed) return worker.fetch(request, env)
    if (url.hostname !== '127.0.0.1' || request.method !== 'POST') return new Response(null, { status: 403 })
    return env.TREE.get(env.TREE.idFromString(seed[1])).fetch(request)
  },
}

export class LoadTree extends ChristmasTree {
  override async fetch(request: Request) {
    const url = new URL(request.url)
    if (!url.pathname.endsWith('/seed')) return super.fetch(request)
    if (url.hostname !== '127.0.0.1' || request.method !== 'POST') return new Response(null, { status: 403 })
    const sql = this.ctx.storage.sql
    const count = Number(url.searchParams.get('count'))
    if (!Number.isSafeInteger(count) || count < 1 || count > 50000) return new Response(null, { status: 400 })
    const last = this.ctx.storage.transactionSync(() => {
      const start = sql.exec<{ id: number }>('SELECT COALESCE(MAX(id),0) AS id FROM wishes').one().id
      sql.exec(
        `WITH RECURSIVE seq(n) AS (SELECT ? UNION ALL SELECT n+1 FROM seq WHERE n < ?)
        INSERT INTO wishes (id,kind,author,text,gift,created,updated,shape)
        SELECT n, CASE WHEN n%17=0 THEN 'gift' ELSE 'message' END, 'QA', '心愿 #' || CAST(n AS INTEGER),
          CASE WHEN n%34=0 THEN 'firework' WHEN n%17=0 THEN 'aurora' END, ?3, ?3,
          CASE WHEN n%17=0 THEN 'classic' ELSE CASE n%8 WHEN 0 THEN 'ginger' WHEN 1 THEN 'snow' WHEN 2 THEN 'candy'
          WHEN 3 THEN 'deer' WHEN 4 THEN 'bell' WHEN 5 THEN 'star' WHEN 6 THEN 'santa' ELSE 'classic' END END
        FROM seq`,
        start + 1,
        start + count,
        Date.now(),
      )
      return start + count
    })
    return Response.json({ last })
  }
}
