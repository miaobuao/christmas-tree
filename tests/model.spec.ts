import { expect, test, type Page } from '@playwright/test'
import { submit, attachPhoto, sceneRequests } from './helpers'

function watchScene(page: Page) {
  const issues: string[] = []
  page.on('pageerror', (err) => issues.push(err.message))
  page.on('console', (message) => {
    if (message.type() === 'error' || message.text().includes('WebGL: INVALID')) issues.push(message.text())
  })
  page.on('request', (req) => {
    const url = new URL(req.url())
    if (!/^https?:$/.test(url.protocol)) return
    if (url.pathname.startsWith('/api/wishes/')) return
    if (
      req.resourceType() === 'image' ||
      url.pathname.startsWith('/art/') ||
      /\.(?:glb|gltf|obj|hdr|ktx2|bin)$/i.test(url.pathname)
    ) {
      issues.push('Unexpected art asset: ' + url.pathname)
    }
  })
  return issues
}

async function ready(page: Page) {
  await expect(page.locator('#welcome')).toBeHidden({ timeout: 12000 })
  await expect(page.locator('#count')).toHaveText('0')
  await expect(page.locator('.pendant')).toHaveCount(0)
  await page.evaluate(() => document.fonts.ready)
}
async function capture(page: Page, name: string) {
  if (!process.env.TREE_STILLS) return
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  await page.screenshot({ path: process.env.TREE_STILLS + '/' + name + '.png' })
}

test('classic and 3D publish in both directions with live ownership, photos and removal', async ({
  page,
  context,
}) => {
  test.setTimeout(60000)
  const classic = await context.newPage()
  const issues = watchScene(page)
  const images: string[] = []
  page.on('response', (r) => {
    if (r.headers()['content-type'] === 'image/jpeg' && r.ok()) images.push(new URL(r.url()).pathname)
  })
  await page.setViewportSize({ width: 940, height: 620 })
  await Promise.all([page.goto('/3d/'), classic.goto('/')])
  await ready(page)
  await expect(classic.locator('#count')).toHaveText('0')
  await page.getByText('写留言', { exact: true }).click()
  await expect(page.getByRole('radio', { name: '信封' })).toBeChecked()
  await page.getByRole('radio', { name: '琉璃球' }).check()
  const id = await submit(page, '映雪', '从另一面看见你')
  await expect(page.locator('.pendant')).toHaveAttribute('data-shape', 'ball')
  expect((await (await page.request.get('/api/wishes/' + id)).json()).shape).toBe('ball')
  const classicNote = classic.locator(`.ornament[data-id="${id}"]`)
  await expect(classicNote).toBeVisible()
  await expect(classicNote.locator('.jewel.ball')).toBeVisible()
  await classicNote.click()
  await expect(classic.locator('.reader .ball')).toBeVisible()
  await expect(classic.locator('.flight')).toHaveCount(0)
  await expect(classic.locator('.body')).toHaveText('从另一面看见你')
  await classic.locator('.remove').click()
  await classic.getByText('确认摘下').click()
  await expect(page.locator(`.pendant[data-id="${id}"]`)).toHaveCount(0)
  await expect(classic.locator('dialog')).not.toBeVisible()

  const caption = '飘雪的时候\n一起看旧照片 <b>❄</b>'
  await classic.getByText('写留言', { exact: true }).click()
  const draft = classic.getByLabel('祝福内容')
  await draft.fill(caption)
  await classic.getByRole('radio', { name: '金星' }).check()
  await expect(classic.getByText('添加照片', { exact: true })).toBeVisible()
  await attachPhoto(classic)
  await expect(classic.locator('.with-photo textarea')).toHaveValue(caption)
  await expect(classic.locator('#pick .star img')).toBeVisible()
  await classic.getByRole('button', { name: '移除照片' }).click()
  await expect(draft).toHaveValue(caption)
  await expect(classic.locator('.with-photo')).toHaveCount(0)
  await expect(classic.getByRole('radio', { name: '金星' })).toBeChecked()
  await classic.getByRole('radio', { name: '信封' }).check()
  await attachPhoto(classic)
  await expect(classic.locator('#pick img')).toBeVisible()
  await expect(classic.locator('form .primary')).toHaveText('挂上拍立得')
  const photo = await submit(classic, '雪团', caption)
  const label = classic.locator('.instant .inscription')
  await expect(label).toBeVisible()
  await expect(label).toHaveText(caption)
  expect(
    await label.evaluate((canvas) => {
      const layer = canvas as HTMLCanvasElement
      const pixels = layer.getContext('2d')!.getImageData(0, 0, layer.width, layer.height).data
      return pixels.some((value, index) => index % 4 === 3 && value > 0)
    }),
  ).toBe(true)
  const pendant = page.locator(`.pendant[data-id="${photo}"]`)
  await expect(pendant).toBeVisible()
  await expect(pendant).toHaveAccessibleDescription(caption.replace('\n', ' '))
  await expect.poll(() => images).toContain(`/api/wishes/${photo}/thumb`)
  await pendant.click()
  await expect(page.locator('.portrait img')).toHaveJSProperty('naturalWidth', 620)
  await expect(page.locator('.print figcaption')).toHaveJSProperty('textContent', caption)
  await expect(page.locator('.print figcaption b')).toHaveCount(0)
  expect(images).toContain(`/api/wishes/${photo}/photo`)
  await page.locator('.send').click()
  const link = await page.getByLabel('分享链接').inputValue()
  expect(link).toBe(new URL('/3d/?wish=' + photo, page.url()).href)
  await expect(page.locator('.postcard')).toHaveAttribute('src', /^data:image\/jpeg/)
  await page.goto(link)
  await expect(page.locator('.print .body')).toHaveJSProperty('textContent', caption)
  await page.locator('.close').click()
  await page.locator('#book').click()
  await page.getByRole('button', { name: '我的', exact: true }).click()
  await page.locator('.entry').filter({ hasText: '飘雪的时候' }).click()
  await page.locator('.remove').click()
  await page.getByText('确认摘下').click()
  await expect(classic.locator(`.ornament[data-id="${photo}"]`)).toHaveCount(0)
  await expect(classic.locator('#count')).toHaveText('0')
  await expect(page.locator('#count')).toHaveText('0')
  await expect(page.locator('.pendant')).toHaveCount(0)
  await expect(page.locator('.entry')).toHaveCount(0)
  expect(issues).toEqual([])
})

test('both views start empty and procedural gifts and the book use no art files', async ({ page }) => {
  test.setTimeout(60000)
  await page.goto('/?wish=-3')
  await expect(page.locator('#count')).toHaveText('0')
  await expect(page.locator('dialog')).not.toBeVisible()
  await expect(page.locator('.ornament')).toHaveCount(0)
  await page.locator('#book').click()
  await expect(page.locator('.status')).toContainText('还没有心愿')
  await expect(page.locator('.entry')).toHaveCount(0)
  await page.locator('.close').click()
  await expect(page.locator('.version')).toHaveAttribute('href', '/3d/')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.locator('.version').click()
  await expect(page).toHaveURL(/\/3d\/$/)
  // Reload under observation so the check includes the initial asset requests.
  const issues = watchScene(page)
  await page.reload()
  await ready(page)
  await capture(page, 'model')
  await page.locator('#book').click()
  await expect(page.locator('.status')).toContainText('还没有心愿')
  await expect(page.locator('.entry')).toHaveCount(0)
  await page.locator('.close').click()
  await sceneRequests(page)
  await page.reload()
  await expect(page.locator('.pendant:visible')).toHaveCount(3)
  await page.locator('#book').click()
  await expect(page.locator('.entry')).toHaveCount(3)
  await page.locator('.entry.message').click()
  await expect(page.locator('.letter')).toHaveAttribute('src', /^data:image\/png/)
  await page.locator('.close').click()
  await page.locator('#tip').click()
  await expect(page.locator('#winter')).toHaveAttribute('data-show', 'meteor')
  for (const [id, effect] of [
    [3, 'aurora'],
    [2, 'firework'],
  ] as const) {
    await page.locator(`.pendant[data-id="${id}"]`).click()
    await expect(page.locator('.parcel img')).toHaveAttribute('src', /^data:image\/png/)
    await page.getByText('拆开礼物').click()
    await expect(page.locator('#winter')).toHaveAttribute('data-show', effect)
    await capture(page, 'model-' + effect)
    await page.locator('.close').click()
  }
  await page.locator('#share').click()
  await expect(page.getByLabel('分享链接')).toHaveValue(page.url())
  await expect(page.locator('.postcard')).toHaveJSProperty('naturalWidth', 1440)
  await page.locator('.close').click()
  expect(issues).toEqual([])
  await expect(page.locator('.version')).toHaveAttribute('href', '/')
})

test.describe('touch controls', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  test('a drag, a pinch and a tap stay distinct even on the same branch', async ({ page, context }) => {
    test.setTimeout(45000)
    const issues = watchScene(page)
    await page.goto('/3d/')
    await ready(page)
    await capture(page, 'model-pocket')
    await sceneRequests(page)
    await page.reload()
    const note = page.locator('.pendant[data-id="3"]')
    await expect(note).toBeVisible()
    const bounds = (await note.boundingBox())!
    const x = bounds.x + bounds.width / 2,
      y = bounds.y + bounds.height / 2
    const client = await context.newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...xs: number[]) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: xs.map((x, id) => ({ x, y, id })) })
    await touch('touchStart', x)
    await touch('touchMove', x + 145)
    await touch('touchEnd')
    await expect(note).toBeHidden()
    await expect(page.locator('dialog')).toBeHidden()
    await page.locator('#reset').tap()
    await expect(note).toBeVisible()
    await touch('touchStart', x - 40, x + 40)
    await touch('touchMove', x - 80, x + 80)
    await touch('touchEnd')
    await expect(page.locator('#minus')).toBeEnabled()
    await expect.poll(async () => (await note.boundingBox())?.width).toBeGreaterThan(bounds.width * 1.5)
    await expect(page.locator('dialog')).toBeHidden()
    await note.tap()
    await page.getByText('拆开礼物').tap()
    await expect(page.locator('.body')).toContainText('UI test 0')
    await page.locator('.close').tap()
    await page.locator('#reset').tap()
    await expect(page.locator('#minus')).toBeDisabled()
    await page.locator('#spin').tap()
    await expect(page.locator('#spin')).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(async () => (await note.boundingBox())?.x).toBeLessThan(bounds.x - 3)
    await page.locator('#reset').tap()
    await expect(page.locator('#spin')).toHaveAttribute('aria-pressed', 'false')
    expect(issues).toEqual([])
  })
})

test('without WebGL2 the same shared wish opens in the classic view', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply(target, canvas, args) {
        return args[0] === 'webgl2' ? null : Reflect.apply(target, canvas, args)
      },
    })
  })
  await sceneRequests(page)
  await page.goto('/3d/?wish=3')
  await page.getByRole('link', { name: '用经典版打开同一棵树' }).click()
  await expect(page).toHaveURL(/\/\?wish=3$/)
  await expect(page.getByText('拆开礼物')).toBeVisible()
})
