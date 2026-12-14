import { test, expect } from '@playwright/test'
import { submit, attachPhoto, sceneRequests } from './helpers'

test('two visitors see a real-time post, owner-only removal and a direct share link', async ({
  page,
  browser,
}) => {
  const visitor = await browser.newPage({ reducedMotion: 'reduce' })
  const errors: Error[] = []
  page.on('pageerror', (e) => errors.push(e))
  const label = '寄往雪山的信 <i>记得戴围巾</i>'
  await Promise.all([page.goto('/'), visitor.goto('/')])
  await expect(visitor.locator('#count')).toHaveText('0')
  await page.getByText('写留言', { exact: true }).click()
  const id = await submit(page, '小雪', label)
  const selector = `.ornament[data-id="${id}"]`
  await expect(visitor.locator(selector)).toBeVisible()
  await expect(visitor.locator('#count')).toHaveText('1')
  await expect(visitor.locator(selector)).toHaveAccessibleName('小雪的留言')
  await visitor.locator(selector).click()
  await expect(visitor.locator('.body')).toHaveText(label)
  await expect(visitor.locator('.remove')).toHaveCount(0)
  expect((await visitor.request.delete('/api/wishes/' + id)).status()).toBe(403)
  await visitor.locator('.send').click()
  const link = await visitor.getByLabel('分享链接').inputValue()
  expect(link).toContain('?wish=' + id)
  await visitor.goto(link)
  await expect(visitor.locator('.body')).toHaveText(label)
  await visitor.locator('.close').click()
  await page.reload()
  await page.locator('#book').click()
  await page.getByRole('button', { name: '我的', exact: true }).click()
  await page.locator('.entry').filter({ hasText: label }).click()
  await page.locator('.remove').click()
  await page.getByText('确认摘下').click()
  await expect(page.locator('.entries')).toBeEmpty()
  await expect(visitor.locator(selector)).toHaveCount(0)
  await expect(visitor.locator('#count')).toHaveText('0')
  await visitor.close()
  expect(errors).toEqual([])
})

test('live subscriptions close cleanly with or without a status code', async ({ page }) => {
  await page.goto('/')
  const result = await page.evaluate(() =>
    Promise.all(
      [false, true].map(
        (withCode) =>
          new Promise<{ code: number; clean: boolean }>((resolve) => {
            const socket = new WebSocket('ws://' + location.host + '/api/live')
            socket.onopen = () => (withCode ? socket.close(1000, 'away') : socket.close())
            socket.onclose = (event) => resolve({ code: event.code, clean: event.wasClean })
          }),
      ),
    ),
  )
  expect(result[0].clean).toBe(true)
  expect(result[1]).toEqual({ code: 1000, clean: true })
})

test('mobile album, actual upload, thumbnail, original and cascading removal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByText('挂照片', { exact: true }).click()
  await attachPhoto(page)
  await expect(page.locator('#pick img')).toBeVisible()
  await expect(page.locator('.with-photo textarea')).toHaveAttribute('placeholder', /相纸/)
  await page.getByRole('radio', { name: '雪花' }).check()
  await expect(page.locator('.mounted-preview .snow img')).toHaveJSProperty('naturalWidth', 620)
  const id = await submit(page, '小鹿', '')
  const model = await page.context().newPage()
  await model.goto('/3d/')
  const snow = model.locator(`.pendant[data-id="${id}"]`)
  await expect(snow).toHaveAttribute('data-shape', 'snow')
  const large = model.waitForResponse((r) => r.url().endsWith(`/api/wishes/${id}/photo`))
  await snow.click()
  await expect(model.locator('.portrait canvas')).toBeVisible()
  expect((await large).ok()).toBe(true)
  await expect(model.locator('.reader .jewel,.reader img')).toHaveCount(0)
  await model.close()
  await page.reload()
  const target = page.locator(`.ornament[data-id="${id}"]`)
  await expect(target.locator('img')).toHaveJSProperty('naturalWidth', 240)
  await expect(target.locator('.inscription')).toHaveCount(0)
  await target.click()
  await expect(target).toHaveAttribute('data-shape', 'snow')
  await expect(page.locator('.reader .snow')).toBeVisible()
  await expect(page.locator('.reader .body')).toBeHidden()
  await expect(page.locator('.portrait img')).toHaveJSProperty('naturalWidth', 620)
  const full = await page.request.get(`/api/wishes/${id}/photo`)
  expect(full.headers()['content-type']).toBe('image/jpeg')
  expect((await full.body()).byteLength).toBeGreaterThan(1000)
  await page.locator('.portrait').click()
  await expect(page.locator('dialog')).toHaveClass(/expanded/)
  const original = await page.locator('.expanded .portrait img').boundingBox()
  expect(original!.width / original!.height).toBeCloseTo(620 / 440, 1)
  await page.keyboard.press('Escape')
  await page.locator('#book').click()
  await expect(page.locator('.entry .jewel.snow')).toBeVisible()
  await page.locator('.entry.photo').click()
  await page.locator('.remove').click()
  await page.getByText('确认摘下').click()
  await expect(page.locator('.entry')).toHaveCount(0)
  await page.locator('.close').click()
  await expect(page.locator('dialog')).not.toBeVisible()
  for (const size of ['thumb', 'photo'])
    expect((await page.request.get(`/api/wishes/${id}/${size}`)).status()).toBe(404)
})

test('unwrap a customized night sky, replay and operate the scene', async ({ page }) => {
  await page.goto('/')
  await page.locator('#music').click()
  await expect(page.locator('#music')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#music').click()
  await page.getByText('送礼物', { exact: true }).click()
  await page.getByText('冬夜极光').click()
  const id = await submit(page, '北方', '送给你的这一刻')
  await page.locator(`.ornament[data-id="${id}"]`).click()
  await expect(page.getByText('送给你的这一刻')).toHaveCount(0)
  await page.getByText('拆开礼物').click()
  await expect(page.locator('.body')).toHaveText('送给你的这一刻')
  await expect(page.locator('#magic')).toHaveAttribute('data-show', 'aurora')
  await page.getByText('再看一次').click()
  await page.keyboard.press('Escape')
  await page.locator('#plus').click()
  await expect(page.locator('body')).toHaveClass(/zoomed/)
  await page.locator('#reset').click()
  await expect(page.locator('#minus')).toBeDisabled()
  await page.request.delete('/api/wishes/' + id)
})

test('server rejects invalid wishes and cross-site writes', async ({ request }) => {
  const inputs: Record<string, string>[] = [
    { kind: 'message', text: '  ' },
    { kind: 'message', text: '*'.repeat(281) },
    { kind: 'photo' },
    { kind: 'gift', gift: 'unknown' },
    { kind: 'other' },
  ]
  for (const input of inputs) {
    const res = await request.post('/api/wishes', { multipart: input })
    expect(res.status()).toBe(400)
  }
  const cross = await request.post('/api/wishes', {
    headers: { Origin: 'https://other.example' },
    multipart: { kind: 'message', text: 'invalid' },
  })
  expect(cross.status()).toBe(403)
})

test('animation and responsive targets stay available at different screen sizes', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (e) => errors.push(e))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await sceneRequests(page)
  await page.goto('/')
  await expect(page.locator('.ornament')).toHaveCount(3)
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.locator('#village')).toHaveJSProperty(
      'naturalWidth',
      width / height <= 0.8 ? 941 : 1672,
    )
    await expect
      .poll(() =>
        page.locator('.ornament, .dock button, #book, #plus, #music, #share').evaluateAll((items) =>
          items.every((item) => {
            const b = item.getBoundingClientRect()
            const top = document.elementFromPoint(b.x + b.width * 0.5, b.y + b.height * 0.5)
            return top && item.contains(top)
          }),
        ),
      )
      .toBeTruthy()
  }
  await page.locator('#star').click()
  await expect(page.locator('body')).toHaveClass(/showing/)
  expect(errors).toEqual([])
})
test('fallback without a GPU or native fullscreen still supports gifts and quiet viewing', async ({
  page,
}) => {
  const errors: Error[] = []
  page.on('pageerror', (e) => errors.push(e))
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = new Proxy(original, {
      apply(target, canvas, args) {
        return args[0] === 'webgl2' ? null : Reflect.apply(target, canvas, args)
      },
    })
  })
  await sceneRequests(page)
  await page.goto('/')
  await page.locator('#full').click()
  await expect(page.locator('body')).toHaveClass(/cinema/)
  await page.mouse.move(400, 300)
  await expect(page.locator('header')).toBeVisible()
  await page.locator('#full').click()
  await page.locator('[data-id="3"]').click()
  await page.locator('.primary').click()
  await expect(page.locator('#aurora')).toBeVisible()
  expect(errors).toEqual([])
})

test('real-time sky shows run on the GPU without shader errors', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (e) => errors.push(e))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('#count')).toHaveText('0')
  const capture = async (name: string) => {
    if (!process.env.TREE_STILLS) return
    await page.waitForTimeout(680)
    await page.screenshot({ path: process.env.TREE_STILLS + '/' + name + '.png' })
  }
  await expect(page.locator('.ornament')).toHaveCount(0)
  await capture('winter')
  if (process.env.TREE_STILLS) {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.reload()
    await expect(page.locator('#count')).toHaveText('0')
    await page.evaluate(() => document.fonts.ready)
    await capture('pocket')
    await page.setViewportSize({ width: 1440, height: 900 })
  }
  await sceneRequests(page)
  await page.reload()
  await page.locator('[data-id="3"]').click()
  await page.locator('.primary').click()
  await expect(page.locator('#magic')).toHaveAttribute('data-show', 'aurora')
  expect(
    await page
      .locator('#magic')
      .evaluate((canvas) => Boolean((canvas as HTMLCanvasElement).getContext('webgl2'))),
  ).toBe(true)
  await page.waitForTimeout(670)
  await capture('lights')
  await page.locator('.close').click()
  await page.locator('[data-id="2"]').click()
  await page.locator('.primary').click()
  await expect(page.locator('#magic')).toHaveAttribute('data-show', 'firework')
  await page.waitForTimeout(350)
  await capture('firework')
  expect(errors).toEqual([])
})
test('a full-length multiline note survives multipart conversion, filtering and a page boundary', async ({
  request,
}) => {
  const text = '雪'.repeat(278) + '\n夜'
  const post = await request.post('/api/wishes', { multipart: { kind: 'message', text } })
  expect(post.status()).toBe(201)
  const item = await post.json()
  expect(item.text).toBe(text)
  expect(item.shape).toBe('classic')
  const mine = await request.get('/api/wishes?filter=mine')
  expect((await mine.json()).items[0].id).toBe(item.id)
  const previous = await request.get('/api/wishes?before=' + item.id)
  expect((await previous.json()).items.some((entry: { id: number }) => entry.id === item.id)).toBe(false)
  expect((await request.delete('/api/wishes/' + item.id)).ok()).toBe(true)
})

test('a failed upload never creates an empty ornament', async ({ request }) => {
  const file = {
    name: 'not-a-photo.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from('not a valid photograph'),
  }
  const res = await request.post('/api/wishes', { multipart: { kind: 'photo', photo: file, thumb: file } })
  expect(res.status()).toBe(400)
  const mine = await request.get('/api/wishes?filter=mine')
  expect((await mine.json()).total).toBe(0)
})
