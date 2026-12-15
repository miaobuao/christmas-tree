import { expect, test, type Page } from '@playwright/test'
import { submit, attachPhoto, sceneRequests, createTree, loginAs } from './helpers'

function watchScene(page: Page) {
  const issues: string[] = []
  page.on('pageerror', (err) => issues.push(err.message))
  page.on('console', (message) => {
    if (message.type() === 'error' || message.text().includes('WebGL: INVALID')) issues.push(message.text())
  })
  page.on('request', (req) => {
    const url = new URL(req.url())
    if (!/^https?:$/.test(url.protocol)) return
    if (url.pathname.includes('/wishes/') || /^\/icons\/pine-(180|192|512)\.png$/.test(url.pathname)) return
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

test('two tabs publish in both directions with shared admin credentials, photos and removal', async ({
  page,
  context,
}) => {
  test.setTimeout(60000)
  const peer = await context.newPage()
  const issues = watchScene(page)
  const images: string[] = []
  page.on('response', (r) => {
    if (r.headers()['content-type'] === 'image/jpeg' && r.ok()) images.push(new URL(r.url()).pathname)
  })
  await page.setViewportSize({ width: 940, height: 620 })
  const tree = await createTree(page.request)
  await page.goto(tree.path)
  await loginAs(page, tree.password)
  await peer.goto(tree.path)
  await expect(peer.locator('#admin')).toHaveAttribute('aria-pressed', 'true')
  await ready(page)
  await expect(peer.locator('#count')).toHaveText('0')
  await page.getByText('写留言', { exact: true }).click()
  await expect(page.getByRole('radio', { name: '信封' })).toBeChecked()
  await page.getByRole('radio', { name: '琉璃球' }).check()
  const id = await submit(page, '映雪', '从另一面看见你')
  await expect(page.locator('.pendant')).toHaveAttribute('data-shape', 'ball')
  expect((await (await page.request.get(tree.api + '/wishes/' + id)).json()).shape).toBe('ball')
  const peerNote = peer.locator(`.pendant[data-id="${id}"]`)
  await expect(peerNote).toBeVisible()
  await expect(peerNote).toHaveAttribute('data-shape', 'ball')
  await peerNote.click()
  await expect(peer.locator('.reader .hero canvas')).toBeVisible()
  await expect(peer.locator('.flight')).toHaveCount(0)
  await expect(peer.locator('.body')).toHaveText('从另一面看见你')
  await peer.locator('.remove').click()
  await peer.getByText('确认摘下').click()
  await expect(page.locator(`.pendant[data-id="${id}"]`)).toHaveCount(0)
  await expect(peer.locator('dialog')).not.toBeVisible()

  const caption = '飘雪的时候\n一起看旧照片 <b>❄</b>'
  await peer.getByText('写留言', { exact: true }).click()
  const draft = peer.getByLabel('祝福内容')
  await draft.fill(caption)
  await peer.getByRole('radio', { name: '金星' }).check()
  await expect(peer.getByText('添加照片', { exact: true })).toBeVisible()
  await attachPhoto(peer)
  await expect(peer.locator('.with-photo textarea')).toHaveValue(caption)
  await expect(peer.locator('#pick .star img')).toBeVisible()
  await peer.getByRole('button', { name: '移除照片' }).click()
  await expect(draft).toHaveValue(caption)
  await expect(peer.locator('.with-photo')).toHaveCount(0)
  await expect(peer.getByRole('radio', { name: '金星' })).toBeChecked()
  await peer.getByRole('radio', { name: '信封' }).check()
  await attachPhoto(peer)
  await expect(peer.locator('#pick img')).toBeVisible()
  await expect(peer.locator('form .primary')).toHaveText('挂上拍立得')
  const photo = await submit(peer, '雪团', caption)
  await expect(peer.locator('.pendant')).toHaveAttribute('aria-description', caption)
  const pendant = page.locator(`.pendant[data-id="${photo}"]`)
  await expect(pendant).toBeVisible()
  await expect(pendant).toHaveAccessibleDescription(caption.replace('\n', ' '))
  await expect.poll(() => images).toContain(`${tree.api}/wishes/${photo}/thumb`)
  await pendant.click()
  await expect(page.locator('.portrait canvas')).toBeVisible()
  await expect(page.locator('.reader .body')).toHaveJSProperty('textContent', caption)
  await expect(page.locator('.reader .body b,.reader img')).toHaveCount(0)
  await expect.poll(() => images).toContain(`${tree.api}/wishes/${photo}/photo`)
  await page.locator('.portrait').click()
  await expect(page.locator('.expanded .portrait canvas')).toBeVisible()
  await page.locator('.send').click()
  const link = await page.getByLabel('分享链接').inputValue()
  expect(link).toBe(new URL(tree.path + '?wish=' + photo, page.url()).href)
  await expect(page.locator('.postcard')).toHaveAttribute('src', /^data:image\/jpeg/)
  await expect(page.locator('.postcard')).toHaveJSProperty('naturalHeight', 1792)
  // The red test photograph must be back on its branch before exposure.
  const red = await page.locator('.postcard').evaluate((image: HTMLImageElement) => {
    const holder = document.createElement('canvas')
    holder.width = holder.height = 1332
    const pen = holder.getContext('2d')!
    pen.drawImage(image, -54, -54)
    const pixels = pen.getImageData(0, 0, 1332, 1332).data
    let count = 0
    for (let i = 0; i < pixels.length; i += 4)
      if (pixels[i] > 155 && pixels[i + 1] < 72 && pixels[i + 2] < 110) count++
    return count
  })
  expect(red).toBeGreaterThan(120)
  await capture(page, 'wish-poster')
  if (process.env.TREE_STILLS) {
    const download = page.waitForEvent('download')
    await page.locator('.save').click()
    await (await download).saveAs(process.env.TREE_STILLS + '/wish-poster.jpg')
    const { writeFileSync } = await import('node:fs')
    writeFileSync(process.env.TREE_STILLS + '/wish-poster.link', link)
  }
  await page.goto(link)
  await expect(page.locator('.reader .body')).toHaveJSProperty('textContent', caption)
  await expect(page.locator('.portrait canvas')).toBeVisible()
  await page.locator('.close').click()
  await page.locator('#book').click()
  await page.locator('.entry').filter({ hasText: '飘雪的时候' }).click()
  await page.locator('.remove').click()
  await page.getByText('确认摘下').click()
  await expect(peer.locator(`.pendant[data-id="${photo}"]`)).toHaveCount(0)
  await expect(peer.locator('#count')).toHaveText('0')
  await expect(page.locator('#count')).toHaveText('0')
  await expect(page.locator('.pendant')).toHaveCount(0)
  await expect(page.locator('.entry')).toHaveCount(0)
  expect(issues).toEqual([])
})

test('the public 3D tree starts empty and procedural gifts and the book use no art files', async ({
  page,
}) => {
  test.setTimeout(60000)
  await page.goto('/?wish=-3')
  await expect(page.locator('#count')).toHaveText('0')
  await expect(page.locator('dialog')).not.toBeVisible()
  await expect(page.locator('.pendant')).toHaveCount(0)
  await page.locator('#book').click()
  await expect(page.locator('.status')).toContainText('还没有心愿')
  await expect(page.locator('.entry')).toHaveCount(0)
  await page.locator('.close').click()
  await expect(page.locator('.version')).toHaveCount(0)
  await page.setViewportSize({ width: 1440, height: 900 })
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
  await expect(page.locator('.reader .hero canvas')).toBeVisible()
  await expect(page.locator('.lettercard,.reader img')).toHaveCount(0)
  await page.locator('.close').click()
  await page.locator('#tip').click()
  await expect(page.locator('#winter')).toHaveAttribute('data-show', 'meteor')
  for (const [id, effect] of [
    [3, 'aurora'],
    [2, 'firework'],
  ] as const) {
    await page.locator(`.pendant[data-id="${id}"]`).click()
    await expect(page.locator('.parcel canvas')).toBeVisible()
    await expect(page.locator('.parcel img')).toHaveCount(0)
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
  expect((await page.request.get('/3d/')).status()).toBe(404)
})

test.describe('touch controls', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  test('a pinch keeps the branch fixed as either finger lifts and hands off to a deliberate drag', async ({
    page,
    context,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await sceneRequests(page)
    await page.goto('/')
    await expect(page.locator('#welcome')).toBeHidden()
    const note = page.locator('.pendant[data-id="1"]')
    await expect(note).toBeVisible()
    const original = (await note.boundingBox())!
    const x = Math.round(original.x + original.width / 2)
    const y = Math.round(original.y + original.height / 2)
    const client = await context.newCDPSession(page)
    const finger = (id: number, dx: number, dy = 0) => ({ id, x: x + dx, y: y + dy })
    const touch = (
      type: 'touchStart' | 'touchMove' | 'touchEnd',
      ...touchPoints: ReturnType<typeof finger>[]
    ) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
    // The hit area follows the camera but ignores the ornament's gentle sway.
    const track = (frames: number) =>
      note.evaluate(async (target, n) => {
        const positions = []
        for (let i = 0; i < n; i++) {
          await new Promise(requestAnimationFrame)
          const box = target.getBoundingClientRect()
          positions.push({ x: box.x + box.width / 2, y: box.y + box.height / 2, width: box.width })
        }
        return positions
      }, frames)
    const left = finger(1, -80),
      right = finger(2, 80)
    await touch('touchStart', finger(1, -30), finger(2, 30))
    await touch('touchMove', left, right)
    const [zoomed] = await track(1)
    expect(zoomed.width).toBeGreaterThan(original.width * 2)
    expect(Math.hypot(zoomed.x - x, zoomed.y - y)).toBeLessThan(3)
    await touch('touchEnd', left)
    await touch('touchMove', finger(2, 84, 3))
    await touch('touchEnd')
    for (const frame of await track(8)) expect(frame).toEqual(zoomed)

    // End the pinch without waiting for a rendering opportunity.
    await touch('touchStart', left, right)
    await touch('touchMove', finger(1, -70), finger(2, 70))
    await touch('touchEnd')
    const [released, ...following] = await track(8)
    expect(released.width).toBeLessThan(zoomed.width)
    for (const frame of following) expect(frame).toEqual(released)

    await touch('touchStart', finger(1, -70), finger(2, 70))
    await touch('touchMove', finger(1, -60), finger(2, 60))
    const [zoomedOut] = await track(1)
    expect(zoomedOut.width).toBeLessThan(released.width)
    await touch('touchEnd', finger(2, 60))
    await touch('touchMove', finger(1, -65, -4))
    expect((await track(1))[0]).toEqual(zoomedOut)
    await touch('touchMove', finger(1, -95, -4))
    await touch('touchEnd')
    const [moved, ...rest] = await track(8)
    expect(Math.abs(moved.x - zoomedOut.x)).toBeGreaterThan(20)
    for (const frame of rest) expect(frame).toEqual(moved)
    await expect(page.locator('dialog')).toBeHidden()
    await page.locator('#winter').dispatchEvent('wheel', {
      ctrlKey: true,
      clientX: moved.x,
      clientY: moved.y,
      deltaY: -150,
    })
    const [trackpad, ...tail] = await track(8)
    expect(trackpad.width).toBeGreaterThan(moved.width)
    for (const frame of tail) expect(frame).toEqual(trackpad)
    await note.tap()
    await expect(page.locator('.reader .body')).toHaveText('UI test 2')
  })

  test('a drag, a pinch and a tap stay distinct even on the same branch', async ({ page, context }) => {
    test.setTimeout(75000)
    const issues = watchScene(page)
    await page.goto('/')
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
    await expect
      .poll(async () => (await note.boundingBox())?.x, { timeout: 20000 })
      .toBeLessThan(bounds.x - 3)
    await page.locator('#reset').tap()
    await expect(page.locator('#spin')).toHaveAttribute('aria-pressed', 'false')
    expect(issues).toEqual([])
  })
})

test('without WebGL2 the visitor can retry and stays on the share URL', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply(target, canvas, args) {
        return args[0] === 'webgl2' ? null : Reflect.apply(target, canvas, args)
      },
    })
  })
  await sceneRequests(page)
  await page.goto('/?wish=3')
  await expect(page.locator('#welcome p')).toContainText('WebGL 2')
  await expect(page.locator('#retry')).toBeVisible()
  await expect(page).toHaveURL(/\/?\?wish=3$/)
  await expect(page.locator('header')).toBeHidden()
})

test('a delayed full photo replaces an already rendered smaller thumbnail in 3D', async ({ page }) => {
  const issues = watchScene(page)
  const item = {
    id: 1,
    kind: 'photo',
    text: '初雪',
    shape: 'classic',
    author: '冬天',
    created: Date.now(),
    gift: null,
  }
  await page.route('**/api/wishes?filter=all', (r) =>
    r.fulfill({ json: { items: [item], total: 1, more: false } }),
  )
  const solid = (size: number, fill: string) => ({
    contentType: 'image/svg+xml',
    body: `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="100%" height="100%" fill="${fill}"/></svg>`,
  })
  let release!: () => void
  const waiting = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/wishes/1/thumb', (r) => r.fulfill(solid(72, 'red')))
  await page.route('**/api/wishes/1/photo', async (r) => {
    await waiting
    await r.fulfill(solid(620, 'lime'))
  })
  await page.goto('/')
  await page.locator('.pendant').click()
  const print = page.locator('.portrait canvas')
  const center = async () => {
    const shot = await print.screenshot()
    return page.evaluate(async (data) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + data
      await img.decode()
      const pen = document.createElement('canvas').getContext('2d')!
      pen.drawImage(img, img.width / 2, img.height / 2, 1, 1, 0, 0, 1, 1)
      const [red, green] = pen.getImageData(0, 0, 1, 1).data
      return green - red
    }, shot.toString('base64'))
  }
  await expect.poll(center).toBeLessThan(-200)
  release()
  await expect.poll(center).toBeGreaterThan(200)
  await print.click()
  await expect.poll(center).toBeGreaterThan(200)
  expect(issues).toEqual([])
})

test('a letter keeps its ink at a grazing angle and turns pages on the same WebGL surface', async ({
  page,
}) => {
  test.setTimeout(45000)
  const issues = watchScene(page)
  await page.setViewportSize({ width: 420, height: 820 })
  const text = ['初雪落在掌心', '祝你平安喜乐', '星星亮起来了', '树下再见', '圣诞快乐', '愿明年也相聚'].join(
    '\n',
  )
  const item = {
    id: 1,
    kind: 'message',
    text,
    shape: 'classic',
    author: '小雪',
    created: Date.now(),
    gift: null,
  }
  await page.route('**/api/wishes?filter=all', (r) =>
    r.fulfill({ json: { items: [item], total: 1, more: false } }),
  )
  await page.goto('/')
  await page.locator('.pendant').click()
  const hero = page.locator('.hero')
  const surface = await hero.locator('canvas').elementHandle()
  await expect(page.locator('.pages span')).toHaveText('1 / 2')
  await expect(page.locator('.body')).toHaveJSProperty('textContent', text)
  await expect
    .poll(() =>
      page.evaluate(() => [...document.fonts].some((f) => f.family === 'LetterInk' && f.status === 'loaded')),
    )
    .toBe(true)
  await page.evaluate(() => document.fonts.ready)
  const rect = (await hero.boundingBox())!
  const cx = rect.x + rect.width / 2,
    cy = rect.y + rect.height / 2
  const stable = () =>
    page.evaluate(
      () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
  const facing = await hero.screenshot()
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx - rect.width * 0.45, cy, { steps: 4 })
  await stable()
  const side = await hero.screenshot()
  expect(side.equals(facing)).toBe(false)
  // Leave the pointer in place. Only the glyphs on the paper can change
  // between the two frames in reduced-motion mode.
  await page.locator('.next').evaluate((el) => (el as HTMLButtonElement).click())
  await expect(page.locator('.pages span')).toHaveText('2 / 2')
  await stable()
  const next = await hero.screenshot()
  const changed = await page.evaluate(
    async (images) => {
      const [a, b] = await Promise.all(
        images.map(async (base64) => {
          const img = new Image()
          img.src = 'data:image/png;base64,' + base64
          await img.decode()
          const canvas = document.createElement('canvas')
          canvas.width = img.width
          canvas.height = img.height
          const pen = canvas.getContext('2d')!
          pen.drawImage(img, 0, 0)
          return pen.getImageData(0, 0, img.width, Math.floor(img.height * 0.4)).data
        }),
      )
      let pixels = 0
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 35) pixels++
      return pixels
    },
    [side.toString('base64'), next.toString('base64')],
  )
  expect(changed).toBeGreaterThan(40)
  await page.mouse.up()
  expect(await surface!.evaluate((el) => el === document.querySelector('.hero canvas'))).toBe(true)
  expect(issues).toEqual([])
})

test('the tree leaves room for 24 clickable wishes and the other 24 can be found around the back', async ({
  page,
}) => {
  test.setTimeout(60000)
  const keys = [
    'classic',
    'ball',
    'star',
    'snow',
    'candy',
    'ginger',
    'deer',
    'santa',
    'hat',
    'stocking',
    'bell',
    'snowman',
    'mitten',
    'wreath',
    'drum',
    'horse',
  ]
  const items = Array.from({ length: 48 }, (_, i) => ({
    id: i + 1,
    kind: 'message',
    shape: keys[i % keys.length],
    author: '冬天',
    text: '初雪',
    gift: null,
    created: Date.now(),
  }))
  await page.route('**/api/wishes?filter=all', (r) => r.fulfill({ json: { items, total: 48, more: false } }))
  await page.setViewportSize({ width: 390, height: 844 })
  const issues = watchScene(page)
  await page.goto('/')
  await expect(page.locator('#welcome')).toBeHidden({ timeout: 12000 })
  await expect(page.locator('[data-id]')).toHaveCount(48)
  await expect(page.locator('[data-id]:visible')).toHaveCount(24)
  await expect
    .poll(() =>
      page.locator('[data-id]:visible').evaluateAll(
        (nodes) =>
          nodes.filter((el) => {
            const box = el.getBoundingClientRect()
            return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
          }).length,
      ),
    )
    .toBe(24)
  await page.locator('[data-id="5"]').click()
  await expect(page.locator('.body')).toHaveText('初雪')
  await expect(page.locator('.reader .hero canvas')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.locator('[data-compose=message]').click()
  await page.locator('.collection button').click()
  await expect(page.locator('.mounts input')).toHaveCount(16)
  await page.getByRole('radio', { name: '木马' }).check()
  await expect(page.locator('#heading')).toContainText('木马')
  await page.keyboard.press('Escape')
  for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight')
  await expect(page.locator('[data-id="25"]')).toBeVisible()
  await expect(page.locator('[data-id="1"]')).toBeHidden()
  expect(issues).toEqual([])
})
