import { score, type Challenge } from '../src/work'

const policy = {
  claim: { count: 10, window: 86400000, reason: '这个 IP 在 24 小时内已领取 10 棵树' },
  wish: { count: 12, window: 60000, reason: '这个 IP 在一分钟内已挂上 12 件心愿' },
  subscribe: { count: 20, window: 60000, reason: '通知设置更改过于频繁' },
  login: { count: 12, window: 60000, reason: '尝试登录过于频繁' },
}

export type Action = keyof typeof policy
export type Decision = { retryAfter: number; error: string } | { challenge: Challenge } | null

// For a burst, the most recently accepted post is the challenge. A successful
// post advances the seed, so concurrent submissions cannot reuse a solution.
export async function reserve(
  sql: SqlStorage,
  action: Action,
  client: string,
  tree: string,
  proof: string,
  preview: boolean,
  token: string,
): Promise<Decision> {
  const work = proof && proof.length <= 120 ? await score(proof) : 0
  const now = Date.now()
  const { count, window, reason } = policy[action]
  sql.exec('DELETE FROM quota WHERE expires<=?', now)
  const rows = sql
    .exec<{ token: string; expires: number }>(
      'SELECT token,expires FROM quota WHERE client=? ORDER BY expires DESC, rowid DESC',
      client,
    )
    .toArray()
  if (rows.length >= count) {
    const seconds = Math.max(1, Math.ceil((rows.at(-1)!.expires - now) / 1000))
    const wait = seconds < 60 ? seconds + ' 秒' : Math.ceil(seconds / 60) + ' 分钟'
    return { retryAfter: seconds, error: reason + '，请在 ' + wait + ' 后再试。' }
  }
  if (action === 'wish' && rows[0] && rows[0].expires - window > now - 10000) {
    const seed = rows[0].token + tree
    const bits = Math.min(17, 12 + rows.length)
    if (!proof.startsWith(seed + ':') || work < bits) return { challenge: { seed, bits } }
  }
  if (!preview)
    sql.exec('INSERT INTO quota(token,client,expires) VALUES (?,?,?)', token, client, now + window)
  return null
}

export function rejected(decision: Decision, preview = false) {
  if (!decision) return
  if (preview && 'challenge' in decision)
    return Response.json(decision, { headers: { 'Cache-Control': 'no-store' } })
  if ('challenge' in decision)
    return Response.json(
      { ...decision, error: '正在准备下一件心愿。' },
      { status: 428, headers: { 'Cache-Control': 'no-store' } },
    )
  return Response.json(decision, {
    status: 429,
    headers: { 'Cache-Control': 'no-store', 'Retry-After': String(decision.retryAfter) },
  })
}
