import { generateKeyPairSync } from 'node:crypto'
import { defineConfig } from '@playwright/test'

const stress = process.env.TREE_STRESS === '1'
const port = stress ? 8798 : 8795
const baseURL = `http://127.0.0.1:${port}`
const service = stress ? ' --config tests/stress/wrangler.jsonc' : ''

// A hermetic local push identity, independent of the developer's keys.
const keys = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
const { x, y, d } = keys.privateKey.export({ format: 'jwk' })
const pub = Buffer.concat([
  Buffer.from([4]),
  Buffer.from(x!, 'base64url'),
  Buffer.from(y!, 'base64url'),
]).toString('base64url')
const push = `--var VAPID_PUBLIC_KEY:${pub} --var VAPID_PRIVATE_KEY:${d} --var VAPID_SUBJECT:https://example.org/`

export default defineConfig({
  testDir: 'tests',
  testMatch: stress ? '**/millions.load.ts' : '**/*.spec.{ts,mjs}',
  timeout: 60000,
  expect: { timeout: 12000 },
  workers: 1,
  use: {
    baseURL,
    reducedMotion: 'reduce',
    viewport: { width: 1366, height: 768 },
    screenshot: 'only-on-failure',
    launchOptions: {
      args:
        process.env.TREE_GPU === 'vulkan'
          ? [
              '--use-gl=angle',
              '--use-angle=vulkan',
              '--enable-features=Vulkan',
              '--disable-vulkan-surface',
              '--enable-gpu',
            ]
          : ['--enable-unsafe-swiftshader'],
    },
  },
  webServer: {
    command: `npm run dev --${service} ${push} --ip 127.0.0.1 --port ${port} --persist-to .wrangler/tests/${Date.now()} --show-interactive-dev-session=false`,
    url: baseURL + '/api/wishes',
    timeout: 60000,
  },
})
