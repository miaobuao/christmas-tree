import { test, expect } from '@playwright/test'
import { createTree, submit } from './helpers'

// Miniflare accepts these documentation-only IPs in place of its localhost
// default. The production Worker always uses Cloudflare's connecting IP.
test('ten claims per IP in a rolling day, even with concurrent requests', async ({ request }) => {
  const claim = (ip: string, password = '雪') =>
    request.post('/api/trees', { headers: { 'CF-Connecting-IP': ip }, data: { password } })
  const ip = '192.0.2.52'
  expect((await claim(ip, '')).status()).toBe(400)
  for (let i = 0; i < 9; i++) expect((await claim(ip)).status()).toBe(201)
  const attempts = await Promise.all([claim(ip), claim(ip), claim(ip)])
  expect(attempts.map((r) => r.status()).sort()).toEqual([201, 429, 429])
  const limited = attempts.find((r) => r.status() === 429)!
  expect(Number(limited.headers()['retry-after'])).toBeGreaterThan(86000)
  expect((await claim('192.0.2.53')).status()).toBe(201)
})

test('rapid posts share an IP budget across trees and the browser solves a single-use challenge', async ({
  page,
  request,
}) => {
  const tree = await createTree(request)
  const headers = { 'CF-Connecting-IP': '192.0.2.68' }
  await page.setExtraHTTPHeaders(headers)
  await page.goto(tree.path)
  await expect(page.locator('#count')).toHaveText('0')
  const create = (proof = '') =>
    request.post('/api/wishes', {
      headers: { ...headers, 'X-Tree-Work': proof },
      multipart: { kind: 'message', text: '雪夜' },
    })
  expect((await create()).status()).toBe(201)
  const post = () =>
    request.post(tree.api + '/wishes', { headers, multipart: { kind: 'gift', gift: 'meteor' } })
  expect((await post()).status()).toBe(428)
  await page.locator('[data-compose="message"]').click()
  const sent = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith('/wishes'))
  await submit(page, '小雪', '星星')
  const proof = (await sent).headers()['x-tree-work']
  expect(proof).toBeTruthy()
  expect(
    (
      await request.post(tree.api + '/wishes', {
        headers: { ...headers, 'X-Tree-Work': proof },
        multipart: { kind: 'message', text: '夜' },
      })
    ).status(),
  ).toBe(428)
  expect((await create(proof)).status()).toBe(428)
  expect(
    (
      await request.post(tree.api + '/wishes', {
        headers: { 'CF-Connecting-IP': '192.0.2.69' },
        multipart: { kind: 'message', text: '月' },
      })
    ).status(),
  ).toBe(201)
  await expect(page.locator('#count')).toHaveText('2')
})
