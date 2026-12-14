// Only the local stress configuration imports this subclass. Its binding,
// class name, persistence directory and service name are isolated.
import { ChristmasTree } from '../../worker/index'
export { default } from '../../worker/index'

export class LoadTree extends ChristmasTree {
  override async fetch(request: Request) {
    const url = new URL(request.url)
    if (url.pathname !== '/api/seed') return super.fetch(request)
    if (url.hostname !== '127.0.0.1' || request.method !== 'POST') return new Response(null, { status: 403 })
    const sql = this.ctx.storage.sql
    const count = Number(url.searchParams.get('count'))
    if (!Number.isSafeInteger(count) || count < 1 || count > 50000) return new Response(null, { status: 400 })
    const last = this.ctx.storage.transactionSync(() => {
      const start = sql.exec<{ id: number }>('SELECT COALESCE(MAX(id),0) AS id FROM wishes').one().id
      sql.exec(
        `WITH RECURSIVE seq(n) AS (SELECT ? UNION ALL SELECT n+1 FROM seq WHERE n < ?)
        INSERT INTO wishes (id,kind,author,text,gift,created,owner)
        SELECT n, CASE WHEN n%17=0 THEN 'gift' ELSE 'message' END, 'QA', '心愿 #' || CAST(n AS INTEGER),
          CASE WHEN n%34=0 THEN 'firework' WHEN n%17=0 THEN 'aurora' END, ?, 'local'
        FROM seq`,
        start + 1,
        start + count,
        Date.now(),
      )
      sql.exec(
        `INSERT INTO pendants (id,shape)
        SELECT id, CASE id%8 WHEN 0 THEN 'ginger' WHEN 1 THEN 'snow' WHEN 2 THEN 'candy'
          WHEN 3 THEN 'deer' WHEN 4 THEN 'bell' WHEN 5 THEN 'star' ELSE 'santa' END
        FROM wishes WHERE id>? AND id%17<>0 AND id%8<>7`,
        start,
      )
      return start + count
    })
    return Response.json({ last })
  }
}
