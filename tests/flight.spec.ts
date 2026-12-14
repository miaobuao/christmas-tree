import { test, expect, type Page } from '@playwright/test'
import { sceneRequests } from './helpers'

test.use({ reducedMotion: 'no-preference', viewport: { width: 900, height: 680 } })

async function takeoff(page: Page, id: number) {
  // Capture the very first frame in the same JS task as the click.
  const origin = page.locator(`[data-id="${id}"]`)
  const before = await origin.evaluate((el) => {
    const box = el.getBoundingClientRect()
    ;(el as HTMLButtonElement).click()
    const first = document.querySelector('.flight')!.getBoundingClientRect()
    return {
      dx: Math.abs(box.x + box.width / 2 - first.x - first.width / 2),
      dy: Math.abs(box.y + box.height / 2 - first.y - first.height / 2),
      width: first.width,
      lifted: el.hasAttribute('data-lifted'),
      hidden: getComputedStyle(document.querySelector('#content')!).opacity,
    }
  })
  expect(before.dx).toBeLessThan(4)
  expect(before.dy).toBeLessThan(4)
  expect(before.lifted).toBe(true)
  expect(before.hidden).toBe('0')
  return before.width
}

test('a photo opens from its branch, returns on Escape and reverses mid-flight', async ({ page }) => {
  test.setTimeout(60000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const photo = {
    kind: 'photo',
    shape: 'classic',
    id: 1,
    text: '春天再见',
    created: Date.now(),
    author: '雪',
    mine: false,
    gift: null,
  }
  await page.route('**/api/wishes?filter=all', (r) =>
    r.fulfill({ json: { items: [photo], total: 1, more: false } }),
  )
  await page.route(/\/api\/wishes\/1\/(photo|thumb)$/, (r) =>
    r.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="620" height="410"><rect width="100%" height="100%" fill="red"/></svg>',
    }),
  )
  await page.goto('/')
  await expect(page.locator('.pendant')).toBeVisible()
  const size = await takeoff(page, 1)
  await expect(page.locator('.reader:not(.flying)')).toBeVisible()
  const final = await page.locator('.portrait canvas').boundingBox()
  expect(final!.width).toBeGreaterThan(size * 2)
  await expect(page.locator('.body')).toHaveText(photo.text)
  await expect(page.locator('.flight')).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(page.locator('.reader.flying .flight')).toBeVisible()
  await expect(page.locator('dialog')).toBeHidden()
  await expect(page.locator('.pendant')).toBeVisible()
  await takeoff(page, 1)
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog')).toBeHidden()
  await expect(page.locator('[data-lifted],.flight')).toHaveCount(0)
  await takeoff(page, 1)
  await expect(page.locator('.reader:not(.flying)')).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.mouse.click(7, 10)
  await expect(page.locator('dialog')).toBeHidden()
  await expect(page.locator('.pendant')).toBeVisible()
  expect(errors).toEqual([])
})

test('3D lifts a real mesh, restores it and unwraps a second gift on tap', async ({ page }) => {
  test.setTimeout(45000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('WebGL: INVALID')) errors.push(m.text())
  })
  await sceneRequests(page)
  await page.goto('/')
  await expect(page.locator('#welcome')).toBeHidden({ timeout: 12000 })
  await takeoff(page, 3)
  const canvas = await page.locator('.flight canvas').elementHandle()
  expect(await canvas!.evaluate((el) => !!(el as HTMLCanvasElement).getContext('webgl2'))).toBe(true)
  await expect(page.locator('.reader:not(.flying) .parcel')).toBeVisible({ timeout: 10000 })
  expect(await canvas!.evaluate((el) => el === document.querySelector('.parcel canvas'))).toBe(true)
  await page.locator('.close').click()
  await expect(page.locator('dialog')).toBeHidden()
  await expect(page.locator('[data-lifted]')).toHaveCount(0)
  await takeoff(page, 2)
  await page.locator('.reader:not(.flying) .parcel').click()
  await expect(page.locator('#winter')).toHaveAttribute('data-show', 'firework')
  await expect(page.locator('.unwrapped .body')).toContainText('UI test 1')
  await expect(page.locator('[data-lifted],.flight')).toHaveCount(0)
  expect(errors).toEqual([])
})
