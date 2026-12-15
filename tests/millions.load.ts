import { test, expect } from '@playwright/test'
import { attachPhoto, submit, createTree, loginAs, loseContext } from './helpers'
import { batchSize } from '../src/branches'

declare global {
  interface Window {
    treeFrames: { count: number; calls: number; at: number }[]
  }
}

test.use({ viewport: { width: 1104, height: 772 } })

test('three million stored wishes reach WebGL and a live edit only changes one pin', async ({
  page,
  request,
  baseURL,
}, info) => {
  test.setTimeout(300000)
  expect(baseURL).toBe('http://127.0.0.1:8798')
  const tree = await createTree(request)
  const total = 3_000_000
  const start = Date.now()
  for (let i = 0; i < total; i += 50000) {
    const seeded = await request.post(tree.api + '/seed?count=50000')
    expect(seeded.status()).toBe(200)
    expect((await seeded.json()).last).toBe(i + 50000)
  }
  const seededMs = Date.now() - start
  const issues: string[] = []
  page.on('pageerror', (e) => issues.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || /WebGL: INVALID|shader error/i.test(m.text())) issues.push(m.text())
  })
  let batches = 0
  const details: string[] = []
  page.on('request', (r) => {
    const url = new URL(r.url())
    if (url.pathname === tree.api + '/branches') batches++
    if (url.pathname.startsWith(tree.api + '/wishes/')) details.push(url.pathname)
  })
  // Count submissions for the ornament shader only, excluding snow, stars,
  // lights and all postprocessing. Never modify the production renderer.
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype
    const draw = gl.drawArrays,
      use = gl.useProgram
    let active: WebGLProgram | null = null
    const isOrnament = new WeakMap<WebGLProgram, boolean>()
    gl.useProgram = function (program) {
      active = program
      use.call(this, program)
    }
    const raf = window.requestAnimationFrame.bind(window)
    let stamp = -1
    window.treeFrames = []
    window.requestAnimationFrame = (cb) =>
      raf((t) => {
        stamp = t
        cb(t)
      })
    gl.drawArrays = function (mode, first, count) {
      draw.call(this, mode, first, count)
      if (mode !== this.POINTS || !active) return
      if (!isOrnament.has(active)) isOrnament.set(active, this.getAttribLocation(active, 'design') >= 0)
      if (!isOrnament.get(active)) return
      if (window.treeFrames.at(-1)?.at !== stamp) window.treeFrames.push({ at: stamp, count: 0, calls: 0 })
      const frame = window.treeFrames.at(-1)!
      frame.calls++
      frame.count += count
    }
  })
  const nav = Date.now()
  await page.goto(tree.path)
  await expect(page.locator('#targets')).toHaveAttribute('aria-busy', 'false', { timeout: 120000 })
  const shot = async (name: string) => {
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
    await page.screenshot({ path: info.outputPath(name + '.png'), timeout: 30000 })
    expect(
      await page
        .locator('#winter')
        .evaluate((el) => (el as HTMLCanvasElement).getContext('webgl2')!.getError()),
    ).toBe(0)
    return page.evaluate(() => window.treeFrames.at(-1)!)
  }
  const initial = await shot('tree')
  const firstFrameMs = Date.now() - nav
  expect(initial.count).toBe(total)
  expect(batches).toBe(Math.ceil(total / batchSize))
  expect(details).toEqual([])
  const bytes = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .filter((e) => e.name.includes('/branches?'))
      .reduce((n, e) => n + (e as PerformanceResourceTiming).decodedBodySize, 0),
  )
  await page.keyboard.press('ArrowRight')
  const turned = await shot('turned')
  expect(turned.count).toBe(total)
  expect(turned.at).toBeGreaterThan(initial.at)

  // A pin near the centre in the full view must resolve to a real ID
  // through the normal GET endpoint and open in the real 3D reader.
  await page.mouse.click(552, 386)
  await expect(page.locator('.reader canvas')).toBeVisible({ timeout: 20000 })
  expect(details).toHaveLength(1)
  const picked = Number(details[0].split('/').pop())
  expect(picked).toBeGreaterThan(0)
  expect(picked).toBeLessThanOrEqual(total)
  await page.keyboard.press('Escape')
  await expect(page.locator('#sheet')).toBeHidden()

  await page.evaluate(() => {
    for (let i = 0; i < 25; i++) document.querySelector<HTMLButtonElement>('#plus')!.click()
  })
  await expect(page.locator('.pendant:visible').first()).toBeVisible({ timeout: 15000 })
  await shot('detail')
  const pin = await page.locator('.pendant:visible').evaluateAll((elements) => {
    for (const el of elements) {
      const box = el.getBoundingClientRect()
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2
      if (x < 120 || x > 980 || y < 110 || y > 660 || el.getAttribute('data-kind') !== 'message') continue
      if (el.contains(document.elementFromPoint(x, y)))
        return { id: Number(el.getAttribute('data-id')), x, y }
    }
    throw Error('No directly visible pin')
  })
  await page.mouse.click(pin.x, pin.y)
  await expect(page.locator('.reader .body')).toHaveText('心愿 #' + pin.id, { timeout: 15000 })
  expect(details.at(-1)).toBe(tree.api + '/wishes/' + pin.id)
  await page.keyboard.press('Escape')
  await page.locator('#reset').click()
  expect((await shot('reset')).count).toBe(total)

  const extra = await request.post(tree.api + '/wishes', {
    multipart: { kind: 'message', shape: 'candy', text: 'QA' },
  })
  expect(extra.status()).toBe(201)
  const { id } = await extra.json()
  await expect(page.locator('#count')).toHaveText(String(total + 1), { timeout: 15000 })
  expect((await shot('added')).count).toBe(total + 1)
  expect(id).toBe(total + 1)
  await loginAs(page, tree.password)
  await page.locator('#book').click()
  await page.locator('.entry').first().click()
  await page.locator('.remove').click()
  await page.getByText('确认摘下').click()
  await expect(page.locator('.album')).toBeVisible()
  await page.locator('.close').click()
  await expect(page.locator('#count')).toHaveText(String(total), { timeout: 15000 })
  expect((await shot('removed')).count).toBe(total)
  expect(batches).toBe(Math.ceil(total / batchSize))
  // Post a real print through the ordinary UI. The camera must bring it
  // into view even if its stable ID places it on the far side of the tree.
  await page.getByText('挂照片', { exact: true }).click()
  await attachPhoto(page)
  const photo = await submit(page, 'QA', '雪夜里的拍立得')
  const target = page.locator(`.pendant[data-id="${photo}"]`)
  await expect(target).toBeVisible()
  await expect(target).toHaveAttribute('aria-description', '雪夜里的拍立得')
  await shot('my-photo')
  await target.evaluate((el) => (el as HTMLButtonElement).click())
  await expect(page.locator('.reader .portrait canvas')).toBeVisible()
  await page.locator('.remove').click()
  await page.getByText('确认摘下').click()
  await expect(target).toHaveCount(0)
  await expect(page.locator('#count')).toHaveText(String(total))
  expect(batches).toBe(Math.ceil(total / batchSize))
  if (process.env.TREE_GPU === 'vulkan') {
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.locator('#reset').click()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.locator('#spin').click()
    const motion = await page.evaluate(async () => {
      const canvas = document.querySelector<HTMLCanvasElement>('#winter')!
      const gl = canvas.getContext('webgl2')!
      const debug = gl.getExtension('WEBGL_debug_renderer_info')
      const device = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'unknown'
      if (/swiftshader|llvmpipe/i.test(device)) throw Error('Expected hardware acceleration, got ' + device)
      const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      for (let i = 0; i < 60; i++) await frame()
      window.treeFrames = []
      const begin = performance.now()
      for (let i = 0; i < 600; i++) await frame()
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
      const frames = window.treeFrames
      const elapsed = performance.now() - begin
      const intervals = frames
        .slice(1)
        .map(({ at }, i) => at - frames[i].at)
        .sort((a, b) => a - b)
      return {
        device,
        buffer: [canvas.width, canvas.height],
        frames: frames.length,
        minimum: Math.min(...frames.map((f) => f.count)),
        maximum: Math.max(...frames.map((f) => f.count)),
        seconds: elapsed / 1000,
        fps: (frames.length * 1000) / elapsed,
        p95ms: intervals[Math.floor(0.95 * intervals.length)],
        error: gl.getError(),
      }
    })
    console.log(JSON.stringify(motion))
    expect(motion.frames).toBeGreaterThanOrEqual(599)
    expect(motion.minimum).toBe(total)
    expect(motion.maximum).toBe(total)
    expect(motion.error).toBe(0)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('#reset').click()
  for (const tier of ['light', 'minimal']) {
    const restore = await loseContext(page)
    await page.evaluate(() => {
      window.treeFrames = []
    })
    await restore()
    await expect(page.locator('#winter')).toHaveAttribute('data-quality', tier)
    expect((await shot('restored-' + tier)).count).toBe(total)
    expect(batches).toBe(Math.ceil(total / batchSize))
  }
  expect(issues).toEqual([])
  console.log(
    JSON.stringify({
      seededMs,
      firstFrameMs,
      bytes,
      batches,
      rendered: initial.count,
      draws: initial.calls,
      picked,
      closeup: pin.id,
      issues,
    }),
  )
})
