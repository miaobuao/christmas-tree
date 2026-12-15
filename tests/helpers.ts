import { expect, type APIRequestContext, type Page } from '@playwright/test'

export async function submit(page: Page, author: string, text: string) {
  await page.getByLabel('祝福内容').fill(text)
  await page.getByPlaceholder('匿名的朋友（选填）').fill(author)
  const result = page.waitForResponse((r) => r.url().endsWith('/wishes') && r.request().method() === 'POST')
  await page.locator('form .primary').click()
  const response = await result
  expect(response.status(), await response.text()).toBe(201)
  await expect(page.locator('dialog')).not.toBeVisible()
  return (await response.json()).id as number
}
export async function attachPhoto(page: Page) {
  // Use a known rectangular image to check both resizes and the square crop.
  const data = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 620
    c.height = 440
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#ce2141'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.fillStyle = '#ffeeaa'
    ctx.fillRect(160, 90, 340, 240)
    return c.toDataURL().split(',')[1]
  })
  await page
    .locator('#file')
    .setInputFiles({ name: 'upload.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') })
}

// Isolate rendering and gesture tests from storage. Tests for empty state,
// live posts, photos, sharing and removal use the actual local Worker.
export async function sceneRequests(page: Page) {
  const items = ['aurora', 'firework', null].map((gift, index) => ({
    id: 3 - index,
    kind: gift ? 'gift' : 'message',
    author: 'Test',
    text: 'UI test ' + index,
    gift,
    created: Date.now(),
  }))
  await page.route('**/api/wishes?filter=all', (route) =>
    route.fulfill({ json: { items, total: items.length, more: false } }),
  )
  await page.route('**/api/wishes/3', (route) => route.fulfill({ json: items[0] }))
}

export async function createTree(request: APIRequestContext) {
  const password = crypto.randomUUID()
  const claimed = await request.post('/api/trees', {
    data: { password },
  })
  expect(claimed.status()).toBe(201)
  const { id } = (await claimed.json()) as { id: string }
  return { id, password, path: '/t/' + id, api: '/api/trees/' + id }
}

export async function loginAs(page: Page, password: string) {
  await page.locator('#admin').click()
  await page.getByLabel('管理员密码').fill(password)
  await page.getByRole('button', { name: '登录管理' }).click()
  await expect(page.locator('#admin')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('dialog')).toBeHidden()
}

export async function loseContext(page: Page) {
  const canvas = page.locator('#winter')
  await canvas.evaluate((node: HTMLCanvasElement) => {
    const gl = node.getContext('webgl2')!
    const ext = gl.getExtension('WEBGL_lose_context')!
    node.addEventListener('restore-test', () => ext.restoreContext(), { once: true })
    ext.loseContext()
  })
  await expect(page.locator('#welcome p')).toContainText('正在恢复')
  await expect(page.locator('#retry')).toBeHidden()
  return async () => {
    await canvas.dispatchEvent('restore-test')
    await expect(page.locator('#welcome')).toBeHidden()
  }
}
