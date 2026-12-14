import { expect, test } from '@playwright/test'
import { decode, designCode, designs, encode } from '../src/branches'
import { branchFor } from '../src/three/placement'
import { shapes, type Shape } from '../src/model'

test('compact pages retain photo mounts, gaps, and IDs larger than 32 bits', () => {
  const choices = Object.keys(shapes) as Shape[]
  const items = Array.from({ length: choices.length * 2 }, (_, i) => ({
    id: 2 ** 37 - 11 * i,
    kind: i < choices.length ? ('message' as const) : ('photo' as const),
    shape: choices[i % choices.length],
    gift: null,
  }))
  const { ids, codes } = decode(encode(items))
  for (const [i, item] of items.reverse().entries()) {
    expect(ids[i]).toBe(item.id)
    expect(designs[codes[i]]).toMatchObject({ shape: item.shape, kind: item.kind })
  }
  const gift = { kind: 'gift', gift: 'firework', shape: 'classic' } as const
  expect(designs[designCode(gift)]).toEqual(gift)
  expect(decode(encode([])).ids).toHaveLength(0)
})

test('the tree loads every page and keeps its original branches across insertions and removals', async ({
  page,
}) => {
  const data = Array.from({ length: 241 }, (_, i) => ({
    id: i + 1,
    kind: 'message',
    shape: 'candy',
    created: Date.now(),
    author: 'QA',
    text: String(i + 1),
    mine: false,
    gift: null,
  })).reverse()
  let rows = data.slice(1)
  const pages: number[] = []
  await page.route('**/api/wishes?*', (r) => {
    const cursor = Number(new URL(r.request().url()).searchParams.get('before') || Infinity)
    const all = rows.filter((row) => row.id < cursor)
    pages.push(cursor)
    return r.fulfill({ json: { items: all.slice(0, 48), more: all.length > 48, total: rows.length } })
  })
  await page.setViewportSize({ width: 900, height: 640 })
  const target = page.locator('[data-id="1"]')
  const read = async () => {
    await expect(page.locator('#targets')).toHaveAttribute('aria-busy', 'false')
    await expect(page.locator('.pendant')).toHaveCount(rows.length)
    await expect(target).toBeVisible()
    await expect(page.locator('.pendant[data-id="163"]')).toHaveCount(1)
    return target.boundingBox()
  }
  await page.goto('/')
  const initial = await read()
  expect(pages).toContain(49)
  rows = data
  await page.reload()
  expect(await read()).toEqual(initial)
  await expect(page.locator('[data-id="241"]')).toHaveCount(1)
  rows = data.filter((row) => row.id !== 28 && row.id !== 210)
  await page.reload()
  expect(await read()).toEqual(initial)
  await expect(page.locator('[data-id="28"],[data-id="210"]')).toHaveCount(0)
  await page.locator('#plus').click()
  await expect.poll(async () => (await target.boundingBox())?.width).toBeGreaterThan(initial!.width)
  await page.keyboard.press('Home')
  await expect.poll(() => target.boundingBox()).toEqual(initial)
})

test('later IDs use all sides and heights while retaining their own locations', () => {
  const ids = [1, 24, 25, 48, 49, 82, 500, 3_000_000, 2 ** 32 + 1]
  const points = new Map(ids.map((id) => [id, branchFor(id)]))
  for (const id of ids.toReversed()) expect(branchFor(id)).toEqual(points.get(id))
  const cells = new Set<string>()
  for (let id = 1_000_000; id < 1_001_000; id++) {
    const { angle, y } = branchFor(id)
    cells.add(`${Math.floor((angle * 4) / Math.PI)}:${Math.floor(y)}`)
  }
  expect(cells.size).toBe(48)
})
