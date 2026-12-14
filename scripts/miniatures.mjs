import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { build } from 'vite'

const out = await build({
  configFile: false,
  publicDir: false,
  build: { write: false, lib: { entry: 'scripts/render.ts', formats: ['iife'], name: 'Workshop' } },
})
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  await page.addScriptTag({ content: out[0].output[0].code })
  const models = await page.evaluate(() => Workshop.render())
  await mkdir('public/miniatures', { recursive: true })
  for (const [key, url] of Object.entries(models)) {
    if (!url.startsWith('data:image/webp;base64,')) throw Error(key + ' render failed')
    await writeFile('public/miniatures/' + key + '.webp', Buffer.from(url.split(',')[1], 'base64'))
  }
} finally {
  await browser.close()
}
