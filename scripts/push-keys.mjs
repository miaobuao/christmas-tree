import { writeFileSync } from 'node:fs'

// Run once per environment. A new key invalidates browser subscriptions.
const path = process.argv[2] || '.dev.vars'
const subject = process.argv[3] || 'https://christmas.yangqiuyi.com/'
if (!/^(https:\/\/|mailto:)/.test(subject)) throw new Error('Set an HTTPS or mailto contact.')
const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
const { d } = await crypto.subtle.exportKey('jwk', keys.privateKey)
const pub = Buffer.from(await crypto.subtle.exportKey('raw', keys.publicKey)).toString('base64url')
const secrets = { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: d, VAPID_SUBJECT: subject }
const output = path.endsWith('.json')
  ? JSON.stringify(secrets)
  : Object.entries(secrets)
      .map(([k, v]) => k + '=' + v)
      .join('\n') + '\n'
writeFileSync(path, output, { flag: 'wx', mode: 0o600 })
