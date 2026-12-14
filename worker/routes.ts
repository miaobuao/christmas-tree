import { idPattern } from '../src/address'
import type { Env } from './index'

const hidden = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
}
function resolve(env: Env, id: string) {
  if (!idPattern.test(id)) return
  try {
    const object = env.TREE.idFromString(id)
    if (!object.equals(env.TREE.idFromName('public'))) return object
  } catch {
    // A correctly formatted ID can still belong to a different namespace.
  }
}

export async function routeTree(request: Request, env: Env, url: URL) {
  if (url.pathname === '/t' || url.pathname.startsWith('/t/')) {
    const name = /^\/t\/([^/]+)\/?$/.exec(url.pathname)?.[1]
    if (!name || !resolve(env, name)) {
      return new Response(
        `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>没有找到这棵树</title><style>body{background:#07152d;color:#ffebc7;text-align:center;padding:28vh 14px;font:18px/1.8 serif}a{color:#ffd692}</style>
        <h1>没有找到这棵树</h1><p>请检查链接是否完整。</p><a href="/">回到公共树</a></html>`,
        { status: 404, headers: { ...hidden, 'Content-Type': 'text/html; charset=utf-8' } },
      )
    }
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 })
    const page = await env.ASSETS.fetch(new URL('/', url.origin), { method: request.method })
    const headers = new Headers(page.headers)
    for (const [key, value] of Object.entries(hidden)) headers.set(key, value)
    return new Response(page.body, { status: page.status, headers })
  }
  if (!url.pathname.startsWith('/api/')) return new Response(null, { status: 404 })
  if (url.pathname.startsWith('/api/trees/')) {
    const match =
      /^\/api\/trees\/([^/]+)\/(?:admin|settings|manifest\.webmanifest|push|post-check|wishes(?:\/\d+(?:\/(?:photo|thumb))?)?|branches|live)$/.exec(
        url.pathname,
      )
    const id = match && resolve(env, match[1])
    if (!id) return Response.json({ error: '无效的圣诞树地址。' }, { status: 404, headers: hidden })
    return env.TREE.get(id).fetch(request)
  }
  return env.TREE.getByName('public').fetch(request)
}
