import { expect, test } from '@playwright/test'
import { AdaptiveQuality } from '../src/three/quality'
import { pine, type Bough } from '../src/three/tree'
import { Model } from '../src/three/geometry'
import { loseContext, sceneRequests } from './helpers'

function run(quality: AdaptiveQuality, frames: number, interval: number) {
  const changes: string[] = []
  for (let i = 0; i < frames; i++) {
    if (quality.frame(interval)) changes.push(quality.current.name)
  }
  return changes
}

test('warm-up, individual stalls, moderate frame rates and tab switches keep full detail', () => {
  const quality = new AdaptiveQuality()
  expect(run(quality, 3, 900)).toEqual([])
  for (let i = 0; i < 5; i++) {
    quality.frame(1500)
    run(quality, 35, 50)
  }
  expect(quality.current.name).toBe('full')
  expect(run(quality, 20, 100)).toEqual([])
  quality.reset()
  expect(run(quality, 40, 100)).toEqual([])
  expect(run(quality, 400, 40)).toEqual([])
  expect(quality.current.name).toBe('full')
})

test('sustained pressure ramps down one step at a time and good frames earn back full quality', () => {
  const quality = new AdaptiveQuality()
  expect(run(quality, 59, 100)).toEqual([])
  expect(run(quality, 1, 100)).toEqual(['balanced'])
  expect(run(quality, 80, 500)).toEqual(['light', 'minimal'])
  expect(run(quality, 2700, 20)).toEqual(['light', 'balanced', 'full'])
  expect(run(quality, 60, 100)).toEqual(['balanced'])
  // An upgrade that struggled straight away must not lead to a rapid loop.
  expect(run(quality, 900, 20)).toEqual([])
  expect(run(quality, 800, 20)).toEqual(['full'])
})

test('context loss steps down immediately and a stable 25 fps still allows recovery', () => {
  const quality = new AdaptiveQuality()
  expect(quality.lost()).toBe(2)
  expect(quality.lost()).toBe(3)
  expect(quality.lost()).toBe(3)
  expect(run(quality, 1500, 20)).toEqual([])
  expect(run(quality, 30000, 40)).toEqual(['light', 'balanced', 'full'])
})

test('thinning needles preserves all bough endpoints and every lamp', () => {
  function build(thin: boolean) {
    const model = new Model(760000, 1040000)
    const ties: Bough[] = []
    pine(model, ties, thin)
    return { vertices: model.geometry().attributes.position.count, lights: model.lights, ties }
  }
  const full = build(false)
  const small = build(true)
  expect(small.vertices).toBeLessThan(full.vertices * 0.55)
  expect(small.ties).toEqual(full.ties)
  expect(small.lights).toEqual(full.lights)
})

test('two actual GL losses recover in place with smaller uploads, the same zoom, ornaments and draft', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || /WebGL: INVALID|shader error/i.test(m.text())) errors.push(m.text())
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.clock.setFixedTime(new Date(2031, 11, 24, 12))
  await page.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', {
      get() {
        throw new Error('storage blocked')
      },
    })
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 1 })
    Object.defineProperty(navigator, 'deviceMemory', { value: 1 })
    const proto = WebGL2RenderingContext.prototype
    proto.bufferData = new Proxy(proto.bufferData, {
      apply(method, gl, args) {
        const canvas = gl.canvas
        const size = args[1]?.byteLength
        if (canvas.id === 'winter' && size >= 1_000_000)
          canvas.dataset.upload = String(Number(canvas.dataset.upload || 0) + size)
        return Reflect.apply(method, gl, args)
      },
    })
  })
  await sceneRequests(page)
  await page.goto('/')
  const canvas = page.locator('#winter')
  await expect(page.locator('#welcome')).toBeHidden()
  await expect(canvas).toHaveAttribute('data-quality', 'full')
  await expect(page.locator('.pendant')).toHaveCount(3)
  await page.locator('#plus').click()
  await expect(page.locator('#minus')).toBeEnabled()
  await page.getByText('写留言', { exact: true }).click()
  await page.getByLabel('祝福内容').fill('下雪了')
  const anchors = () =>
    page.locator('.pendant').evaluateAll((pins) => pins.map((p) => p.getAttribute('style')))
  const positions = await anchors()
  let bytes = Number(await canvas.getAttribute('data-upload'))
  let width = Number(await canvas.getAttribute('width'))
  for (const name of ['light', 'minimal']) {
    const restore = await loseContext(page)
    await canvas.evaluate((node) => {
      node.dataset.upload = '0'
    })
    await restore()
    await expect(canvas).toHaveAttribute('data-quality', name)
    const after = await canvas.evaluate((c: HTMLCanvasElement) => ({
      bytes: Number(c.dataset.upload),
      width: c.width,
      error: c.getContext('webgl2')!.getError(),
    }))
    expect(after.error).toBe(0)
    expect(after.bytes).toBeGreaterThan(0)
    expect(after.bytes).toBeLessThan(bytes * 0.85)
    expect(after.width).toBeLessThan(width)
    bytes = after.bytes
    width = after.width
    expect(await anchors()).toEqual(positions)
    await expect(page.getByLabel('祝福内容')).toHaveValue('下雪了')
  }
  await page.keyboard.press('Escape')
  await expect(page.locator('#minus')).toBeEnabled()
  await page.locator('#reset').click()
  // Let the reduced-motion frame settle the zoom before enabling animation.
  await page.evaluate(() => new Promise(requestAnimationFrame))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const draws = await canvas.evaluate(async (node: HTMLCanvasElement) => {
    const gl = node.getContext('webgl2')!
    const draw = gl.drawElements
    let heavy = 0
    gl.drawElements = function (mode, count, type, offset) {
      if (count > 600000) heavy++
      draw.call(this, mode, count, type, offset)
    }
    const frames = async (n: number) => {
      for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame)
    }
    await frames(5)
    heavy = 0
    await frames(5)
    const still = heavy
    document.querySelector<HTMLButtonElement>('#plus')!.click()
    await frames(3)
    gl.drawElements = draw
    return { still, moving: heavy }
  })
  expect(draws.still).toBe(0)
  expect(draws.moving).toBeGreaterThan(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('#reset').click()
  await page.locator('.pendant[data-id="1"]').click()
  await expect(page.locator('.body')).toHaveText('UI test 2')
  await page.locator('.send').click()
  await expect(page.locator('.postcard')).toHaveJSProperty('naturalHeight', 1792)
  expect(errors).toEqual([])
})

test('a manual retry shortly after a loss uses less memory and the hint expires', async ({ page }) => {
  await sceneRequests(page)
  const now = Date.now()
  await page.clock.setFixedTime(now)
  await page.goto('/')
  await expect(page.locator('#welcome')).toBeHidden()
  await loseContext(page)
  await page.locator('#retry').click()
  await expect(page.locator('#winter')).toHaveAttribute('data-quality', 'light')
  await page.clock.setFixedTime(now + 121000)
  await page.reload()
  await expect(page.locator('#winter')).toHaveAttribute('data-quality', 'full')
})
