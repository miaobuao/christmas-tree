import { test, expect } from '@playwright/test'
import { winterLight } from '../src/three/day'

test('village time and the short gift night wrap continuously at midnight', () => {
  expect(winterLight(12).daylight).toBe(1)
  expect(winterLight(0).daylight).toBe(0)
  expect(winterLight(7).twilight).toBeGreaterThan(0.8)
  expect(winterLight(17).twilight).toBeGreaterThan(0.8)
  expect(winterLight(12, 1).daylight).toBe(0)
  expect(winterLight(24).moon.distanceTo(winterLight(0).moon)).toBeLessThan(0.0001)
})

test('the illustrated opening works before Three.js arrives and the sky follows the local clock', async ({
  page,
}) => {
  const issues: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error' || /WebGL: INVALID|shader error/i.test(m.text())) issues.push(m.text())
  })
  page.on('pageerror', (e) => issues.push(e.message))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  let resume!: () => void
  const waiting = new Promise<void>((resolve) => {
    resume = resolve
  })
  await page.route('**/assets/three-webgl-*.js', async (route) => {
    await waiting
    await route.continue()
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
  await expect(page.locator('.spruce path')).toHaveCount(3)
  await expect(page.locator('#welcome')).toBeVisible()
  if (process.env.TREE_STILLS) {
    await page.waitForTimeout(1150)
    await page.screenshot({ path: process.env.TREE_STILLS + '/loading.png' })
  }
  resume()
  await expect(page.locator('#welcome')).toBeHidden()
  for (const [hour, phase] of [
    [12, 'day'],
    [7, 'twilight'],
    [17, 'twilight'],
    [19, 'night'],
    [0, 'night'],
  ] as const) {
    await page.clock.setFixedTime(new Date(2031, 11, 24, hour))
    await expect(page.locator('#winter')).toHaveAttribute('data-sky', phase)
    if (process.env.TREE_STILLS) {
      await page.evaluate(async () => {
        for (let frame = 0; frame < 8; frame++) await new Promise(requestAnimationFrame)
      })
      await page.screenshot({ path: process.env.TREE_STILLS + '/light-' + hour + '.png' })
    }
  }
  expect(issues).toEqual([])
})
test('a failed engine download offers a retry on the same link', async ({ page }) => {
  await page.route('**/assets/three-webgl-*.js', (route) => route.abort())
  await page.goto('/?wish=123')
  await expect(page.locator('#retry')).toBeVisible()
  await expect(page.locator('#welcome p')).toContainText('未能载入')
  await expect(page).toHaveURL(/wish=123$/)
})
