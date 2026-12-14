import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:8795'

export default defineConfig({
  testDir: 'tests',
  workers: 1,
  use: {
    baseURL,
    reducedMotion: 'reduce',
    viewport: { width: 1366, height: 768 },
    screenshot: 'only-on-failure',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: `npm run dev -- --port 8795 --persist-to .wrangler/tests/${Date.now()} --show-interactive-dev-session=false`,
    url: baseURL + '/api/wishes',
    timeout: 60000,
  },
})
