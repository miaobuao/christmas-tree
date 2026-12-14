import { test, expect } from '@playwright/test'
import { DatabaseSync } from 'node:sqlite'
import { createECDH, createDecipheriv, generateKeyPairSync, hkdfSync, randomBytes, verify } from 'node:crypto'
import { deliver, queueChange, subscriptions, subscriptionSchema } from '../worker/push.ts'

// Independent RFC 8291 receiver. No subscription or packet leaves this test.
function decrypt(body, device, auth) {
  const bytes = Buffer.from(body)
  const salt = bytes.subarray(0, 16)
  const key = bytes.subarray(21, 21 + bytes[20])
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), device.getPublicKey(), key])
  const shared = hkdfSync('sha256', device.computeSecret(key), auth, info, 32)
  const derive = (type, size) =>
    Buffer.from(hkdfSync('sha256', shared, salt, 'Content-Encoding: ' + type + '\0', size))
  const decipher = createDecipheriv('aes-128-gcm', derive('aes128gcm', 16), derive('nonce', 12))
  decipher.setAuthTag(bytes.subarray(-16))
  const data = Buffer.concat([decipher.update(bytes.subarray(21 + bytes[20], -16)), decipher.final()])
  return JSON.parse(data.toString().replace(/\x02\x00*$/, ''))
}

test('alarms coalesce, encrypt, retry, skip foreground devices and drop expired subscriptions', async () => {
  const db = new DatabaseSync(':memory:')
  db.exec(subscriptionSchema)
  let alarm = 0
  const sql = {
    exec(query, ...args) {
      const statement = db.prepare(query)
      if (query.startsWith('SELECT')) return { toArray: () => statement.all(...args) }
      return { rowsWritten: statement.run(...args).changes }
    },
  }
  const ctx = {
    storage: {
      sql,
      setAlarm(due) {
        alarm = due
      },
    },
    getWebSockets: () => [],
  }
  const keys = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const { x, y, d } = keys.privateKey.export({ format: 'jwk' })
  const env = {
    VAPID_PUBLIC_KEY: Buffer.concat([
      Buffer.from([4]),
      Buffer.from(x, 'base64url'),
      Buffer.from(y, 'base64url'),
    ]).toString('base64url'),
    VAPID_PRIVATE_KEY: d,
    VAPID_SUBJECT: 'https://example.org/',
  }
  const device = createECDH('prime256v1')
  const auth = randomBytes(16)
  const endpoint = 'https://web.push.apple.com/' + crypto.randomUUID()
  const subscription = {
    endpoint,
    keys: { auth: auth.toString('base64url'), p256dh: device.generateKeys().toString('base64url') },
  }
  const url = 'https://example.org/api/push'
  const req = new Request(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscription }),
  })
  const { id } = await (await subscriptions(req, env, sql, '')).json()
  expect(id).toHaveLength(64)
  const sent = []
  let status = 503
  const original = globalThis.fetch
  globalThis.fetch = async (url, options) => {
    sent.push({ url, ...options })
    return new Response(null, { status })
  }
  const queue = (wish, kind = 'photo', from = '') =>
    queueChange(ctx, new Request(url, { headers: { 'X-Tree-Subscription': from } }), wish, kind)
  const fire = async () => {
    db.exec('UPDATE subscriptions SET due=0 WHERE due IS NOT NULL')
    await deliver(ctx, env, '', '雪夜')
  }
  try {
    await queue(1, 'message', id)
    await queue(2, 'removed')
    expect(alarm).toBe(0)
    await queue(3)
    const first = alarm
    expect(first).toBeGreaterThan(Date.now())
    await queue(4, 'gift')
    expect(alarm).toBe(first)
    await fire()
    expect(sent).toHaveLength(1)
    const packet = sent[0]
    expect(packet.url).toBe(endpoint)
    expect(packet.redirect).toBe('manual')
    expect(packet.headers['content-encoding']).toBe('aes128gcm')
    const [header, payload, signature] = packet.headers.authorization.split('t=')[1].split(',')[0].split('.')
    expect(
      verify(
        'sha256',
        Buffer.from(header + '.' + payload),
        { key: keys.publicKey, dsaEncoding: 'ieee-p1363' },
        Buffer.from(signature, 'base64url'),
      ),
    ).toBe(true)
    expect(JSON.parse(Buffer.from(payload, 'base64url').toString()).aud).toBe(new URL(endpoint).origin)
    expect(decrypt(packet.body, device, auth)).toEqual({
      count: 2,
      tree: '',
      name: '雪夜',
      wish: 4,
      kind: 'gift',
    })
    expect(alarm).toBeGreaterThan(first)
    status = 201
    await fire()
    await fire()
    expect(sent).toHaveLength(2)
    ctx.getWebSockets = () => [{ deserializeAttachment: () => id }]
    await queue(5)
    await fire()
    expect(sent).toHaveLength(2)
    ctx.getWebSockets = () => []
    await queue(6)
    await queue(6, 'removed')
    await fire()
    expect(sent).toHaveLength(2)
    status = 410
    await queue(7)
    await fire()
    expect(sent).toHaveLength(3)
    expect(db.prepare('SELECT * FROM subscriptions').all()).toHaveLength(0)
  } finally {
    globalThis.fetch = original
    db.close()
  }
})
