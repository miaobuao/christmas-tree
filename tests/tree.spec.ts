import { test, expect } from '@playwright/test'
import { submit, attachPhoto, sceneRequests, createTree, loginAs } from './helpers'

test('two visitors see a real-time post, admin-only removal and a direct share link', async ({
  page,
  browser,
}) => {
  const visitor = await browser.newPage({ reducedMotion: 'reduce' })
  const errors: Error[] = []
  page.on('pageerror', (e) => errors.push(e))
  const label = '寄往雪山的信 <i>记得戴围巾</i>'
  const tree = await createTree(page.request)
  await Promise.all([page.goto(tree.path), visitor.goto(tree.path)])
  await expect(visitor.locator('#count')).toHaveText('0')
  await page.getByText('写留言', { exact: true }).click()
  const id = await submit(page, '小雪', label)
  const selector = `.pendant[data-id="${id}"]`
  await expect(visitor.locator(selector)).toBeVisible()
  await expect(visitor.locator('#count')).toHaveText('1')
  await expect(visitor.locator(selector)).toHaveAccessibleName('小雪的留言')
  await visitor.locator(selector).click()
  await expect(visitor.locator('.body')).toHaveText(label)
  await expect(visitor.locator('.remove')).toBeHidden()
  expect((await visitor.request.delete(tree.api + '/wishes/' + id)).status()).toBe(403)
  await visitor.locator('.send').click()
  const link = await visitor.getByLabel('分享链接').inputValue()
  expect(link).toBe(new URL(tree.path + '?wish=' + id, page.url()).href)
  await visitor.goto(link)
  await expect(visitor.locator('.body')).toHaveText(label)
  await visitor.locator('.close').click()
  await loginAs(page, tree.password)
  await page.reload()
  await expect(page.locator('#admin')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#book').click()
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
  const tree = await createTree(page.request)
  await page.goto(tree.path)
  await loginAs(page, tree.password)
  await page.getByText('挂照片', { exact: true }).click()
  await attachPhoto(page)
  await expect(page.locator('#pick img')).toBeVisible()
  await expect(page.locator('.with-photo textarea')).toHaveAttribute('placeholder', /相纸/)
  await page.getByRole('radio', { name: '雪花' }).check()
  await expect(page.locator('.mounted-preview .snow img')).toHaveJSProperty('naturalWidth', 620)
  const id = await submit(page, '小鹿', '')
  const model = await page.context().newPage()
  await model.goto(tree.path)
  const snow = model.locator(`.pendant[data-id="${id}"]`)
  await expect(snow).toHaveAttribute('data-shape', 'snow')
  const large = model.waitForResponse((r) => r.url().endsWith(`${tree.api}/wishes/${id}/photo`))
  await snow.click()
  await expect(model.locator('.portrait canvas')).toBeVisible()
  expect((await large).ok()).toBe(true)
  await expect(model.locator('.reader .jewel,.reader img')).toHaveCount(0)
  await model.close()
  await page.reload()
  const target = page.locator(`.pendant[data-id="${id}"]`)
  const dimensions = (size: string) =>
    page.evaluate(async (url) => {
      const image = new Image()
      image.src = url
      await image.decode()
      return [image.naturalWidth, image.naturalHeight]
    }, `${tree.api}/wishes/${id}/${size}`)
  expect((await dimensions('thumb'))[0]).toBe(240)
  await expect(target).not.toHaveAttribute('aria-description', /.+/)
  await target.click()
  await expect(target).toHaveAttribute('data-shape', 'snow')
  await expect(page.locator('.reader .hero canvas')).toBeVisible()
  await expect(page.locator('.reader .body')).toBeHidden()
  expect(await dimensions('photo')).toEqual([620, 440])
  const full = await page.request.get(`${tree.api}/wishes/${id}/photo`)
  expect(full.headers()['content-type']).toBe('image/jpeg')
  expect((await full.body()).byteLength).toBeGreaterThan(1000)
  await page.locator('.portrait').click()
  await expect(page.locator('dialog')).toHaveClass(/expanded/)
  await expect(page.locator('.expanded .portrait canvas')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.locator('#book').click()
  await expect(page.locator('.entry .jewel.snow')).toBeVisible()
  await page.locator('.entry.photo').click()
  await page.locator('.remove').click()
  await page.getByText('确认摘下').click()
  await expect(page.locator('.album .status')).toContainText('还没有心愿')
  await expect(page.locator('.entry')).toHaveCount(0)
  await page.locator('.close').click()
  await expect(page.locator('dialog')).not.toBeVisible()
  for (const size of ['thumb', 'photo'])
    expect((await page.request.get(`${tree.api}/wishes/${id}/${size}`)).status()).toBe(404)
})

test('unwrap a customized night sky, replay and operate the scene', async ({ page }) => {
  await page.goto('/')
  await page.locator('#music').click()
  await expect(page.locator('#music')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#music').click()
  await page.getByText('送礼物', { exact: true }).click()
  await page.getByText('冬夜极光').click()
  const id = await submit(page, '北方', '送给你的这一刻')
  await page.locator(`.pendant[data-id="${id}"]`).click()
  await expect(page.getByText('送给你的这一刻')).toHaveCount(0)
  await page.getByText('拆开礼物').click()
  await expect(page.locator('.body')).toHaveText('送给你的这一刻')
  await expect(page.locator('#winter')).toHaveAttribute('data-show', 'aurora')
  await page.getByText('再看一次').click()
  await page.keyboard.press('Escape')
  await page.locator('#plus').click()
  await expect(page.locator('body')).toHaveClass(/zoomed/)
  await page.locator('#reset').click()
  await expect(page.locator('#minus')).toBeDisabled()
  expect((await page.request.delete('/api/wishes/' + id)).status()).toBe(403)
  await expect(page.locator('#admin')).toBeHidden()
  expect(await page.context().cookies()).toEqual([])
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
  await expect(page.locator('.pendant')).toHaveCount(3)
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.locator('#winter')).toHaveJSProperty('clientWidth', width)
    await expect(page.locator('#winter')).toHaveJSProperty('clientHeight', height)
    await expect
      .poll(() =>
        page.locator('.pendant, .dock button, #book, #plus, #music, #share').evaluateAll((items) =>
          items.every((item) => {
            const b = item.getBoundingClientRect()
            const top = document.elementFromPoint(b.x + b.width * 0.5, b.y + b.height * 0.5)
            return top && item.contains(top)
          }),
        ),
      )
      .toBeTruthy()
  }
  await page.locator('#tip').click()
  await expect(page.locator('body')).toHaveClass(/showing/)
  expect(errors).toEqual([])
})
test('fallback without native fullscreen still supports gifts and quiet viewing', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (e) => errors.push(e))
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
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
  await expect(page.locator('#winter')).toHaveAttribute('data-show', 'aurora')
  expect(errors).toEqual([])
})

test('real-time sky shows run on the GPU without shader errors', async ({ page }) => {
  test.setTimeout(75000)
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('WebGL: INVALID')) errors.push(new Error(m.text()))
  })
  const errors: Error[] = []
  page.on('pageerror', (e) => errors.push(e))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 960, height: 680 })
  const empty = await createTree(page.request)
  await page.goto(empty.path)
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('#count')).toHaveText('0')
  await expect(page.locator('.pendant')).toHaveCount(0)
  await sceneRequests(page)
  await page.goto('/')
  await page.locator('[data-id="3"]').click()
  await page.locator('.primary').click()
  await expect(page.locator('#winter')).toHaveAttribute('data-show', 'aurora')
  expect(
    await page
      .locator('#winter')
      .evaluate((canvas) => Boolean((canvas as HTMLCanvasElement).getContext('webgl2'))),
  ).toBe(true)
  await page.waitForTimeout(670)
  await page.locator('.close').click()
  await page.locator('[data-id="2"]').click()
  await page.locator('.primary').click()
  await expect(page.locator('#winter')).toHaveAttribute('data-show', 'firework')
  await page.waitForTimeout(350)
  expect(errors).toEqual([])
})
test('a full-length multiline note survives multipart conversion, filtering and a page boundary', async ({
  request,
}) => {
  const text = '雪'.repeat(278) + '\n夜'
  const post = await request.post('/api/wishes', {
    headers: { 'CF-Connecting-IP': '192.0.2.71' },
    multipart: { kind: 'message', text },
  })
  expect(post.status()).toBe(201)
  const item = await post.json()
  expect(item.text).toBe(text)
  expect(item.shape).toBe('classic')
  expect(post.headers()['set-cookie']).toBeUndefined()
  expect((await request.get('/api/wishes?filter=invalid')).status()).toBe(400)
  const messages = await request.get('/api/wishes?filter=message')
  expect((await messages.json()).items[0].id).toBe(item.id)
  const previous = await request.get('/api/wishes?before=' + item.id)
  expect((await previous.json()).items.some((entry: { id: number }) => entry.id === item.id)).toBe(false)
  expect((await request.delete('/api/wishes/' + item.id)).status()).toBe(403)
})

test('a failed upload never creates an empty ornament', async ({ request }) => {
  const file = {
    name: 'not-a-photo.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from('not a valid photograph'),
  }
  const res = await request.post('/api/wishes', { multipart: { kind: 'photo', photo: file, thumb: file } })
  expect(res.status()).toBe(400)
  const photos = await request.get('/api/wishes?filter=photo')
  expect((await photos.json()).total).toBe(0)
})
