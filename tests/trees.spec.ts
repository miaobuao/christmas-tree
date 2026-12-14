import { test, expect } from '@playwright/test'
import { createTree, loginAs, submit } from './helpers'
import { keyType, proofBytes, signatureType } from '../src/address'

test('claim on a phone, share without the password, rotate it and revoke the other browser', async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 320, height: 620 })
  await page.goto('/')
  await expect(page.locator('#admin')).toBeHidden()
  await page.getByText('领取自己的树').click()
  const password = crypto.randomUUID()
  if (process.env.TREE_STILLS) await page.screenshot({ path: process.env.TREE_STILLS + '/choose.png' })
  await expect(page.locator('form input[type=password]')).toHaveCount(1)
  const name = page.getByLabel('树名（选填）')
  await expect(name).toHaveValue('')
  await page.getByRole('button', { name: '随机取名' }).click()
  const first = await name.inputValue()
  expect(first.length).toBeGreaterThan(1)
  await page.getByRole('button', { name: '随机取名' }).click()
  expect(await name.inputValue()).not.toBe(first)
  await name.fill('小鹿 <i>邮局</i>')
  const input = page.getByLabel('管理员密码', { exact: true })
  await input.fill(password)
  await page.getByRole('button', { name: '显示密码' }).click()
  await expect(input).toHaveAttribute('type', 'text')
  await expect(input).toHaveValue(password)
  await page.getByRole('button', { name: '隐藏密码' }).click()
  await expect(input).toHaveAttribute('type', 'password')
  await page.getByText('点亮我的树').click()
  const address = await page.getByLabel('圣诞树地址').inputValue()
  expect(new URL(address).pathname).toMatch(/^\/t\/[0-9a-f]{64}$/)
  expect(address).not.toContain(password)
  await expect(page.locator('input[type=password]')).toHaveCount(0)
  await page.getByRole('button', { name: /进入我的树/ }).click()
  await expect(page).toHaveURL(address)
  await expect(page.locator('#admin')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#count')).toHaveText('0')
  await expect(page.locator('h1')).toHaveText('小鹿 <i>邮局</i>')
  await expect(page.locator('h1 i')).toHaveCount(0)
  await expect(page.getByText('领取自己的树')).toHaveCount(0)
  await page.locator('#share').click()
  await expect(page.getByLabel('分享链接')).toHaveValue(address)
  await page.locator('.close').click()
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(password)
  expect(await page.context().cookies()).toEqual([])

  const guest = await browser.newPage({ reducedMotion: 'reduce' })
  await guest.goto(address)
  await expect(guest.locator('h1')).toHaveText('小鹿 <i>邮局</i>')
  await expect(guest.locator('#admin')).toHaveAttribute('aria-pressed', 'false')
  const api = '/api/trees/' + address.split('/').pop()
  const before = (await (await page.request.get(api + '/wishes')).json()).treeCreated
  expect(new Date(before).toISOString()).toBe(before)
  await page.locator('#admin').click()
  await name.fill('绒雪小屋')
  await page.getByText('保存树名').click()
  await expect(guest.locator('h1')).toHaveText('绒雪小屋')
  const manifest = await (await guest.request.get(api + '/manifest.webmanifest')).json()
  expect(manifest).toMatchObject({
    name: '绒雪小屋',
    start_url: new URL(address).pathname,
    id: new URL(address).pathname,
  })
  await page.locator('#admin').click()
  await name.fill('')
  await page.getByText('保存树名').click()
  await expect(guest.locator('h1')).toHaveText('专属心愿树')
  expect((await guest.request.patch(api + '/settings', { data: { name: '访客' } })).status()).toBe(403)
  await guest.getByText('送礼物', { exact: true }).click()
  const id = await submit(guest, '阿雪', '寄给你的礼物')
  await expect(page.locator('#count')).toHaveText('1')
  await guest.locator('.pendant').click()
  await expect(guest.locator('.remove')).toBeHidden()
  await guest.locator('.close').click()
  const root = '/api/trees/' + address.split('/').pop()
  expect((await guest.request.delete(root + '/wishes/' + id)).status()).toBe(403)
  await loginAs(guest, password)
  await guest.reload()
  await expect(guest.locator('#admin')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#admin').click()
  await page.getByText('更改管理员密码').click()
  const form = page.locator('.password-edit')
  await form.getByLabel('当前密码').fill('wrong')
  await form.getByLabel('新密码', { exact: true }).fill('雪')
  await form.getByLabel('确认新密码').fill('夜')
  await form.locator('.primary').click()
  await expect(form.locator('.error')).toHaveText(/不一致/)
  await form.getByLabel('确认新密码').fill('雪')
  await form.locator('.primary').click()
  await expect(form.locator('.error')).toHaveText(/不正确/)
  await form.getByLabel('当前密码').fill(password)
  await form.locator('.primary').click()
  await expect(form).toBeHidden()
  await expect(guest.locator('#admin')).toHaveAttribute('aria-pressed', 'false')
  await guest.locator('#admin').click()
  await guest.getByLabel('管理员密码').fill(password)
  await guest.locator('form .primary').click()
  await expect(guest.locator('.error')).toContainText('不正确')
  await guest.locator('.close').click()
  await loginAs(guest, '雪')
  await guest.locator('#admin').click()
  await guest.getByText('退出本机登录').click()
  await guest.reload()
  await expect(guest.locator('#admin')).toHaveAttribute('aria-pressed', 'false')
  await page.goto(address + '?wish=' + id)
  await page.getByText('摘下心愿', { exact: true }).click()
  await page.getByText('确认摘下').click()
  await expect(guest.locator('#count')).toHaveText('0')
  expect((await (await page.request.get(api + '/wishes')).json()).treeCreated).toBe(before)
  await page.getByText('回到公共树').click()
  await expect(page.locator('#admin')).toBeHidden()
  await page.getByText('回到我的树').click()
  await expect(page).toHaveURL(address)
  await expect(page.locator('#admin')).toHaveAttribute('aria-pressed', 'true')
  await guest.close()
})

test('tree namespaces, old links, devices and deletion signatures are isolated', async ({ request }) => {
  const [a, b] = await Promise.all([createTree(request), createTree(request)])
  expect(a.id).not.toBe(b.id)
  const keys = await crypto.subtle.generateKey(keyType, false, ['sign', 'verify'])
  const device = Buffer.from(await crypto.subtle.exportKey('raw', keys.publicKey)).toString('base64')
  const login = (api: string, password: string) =>
    request.post(api + '/admin', { headers: { 'X-Tree-Device': device }, data: { password } })
  async function sign(method: string, path: string, time = String(Date.now()), body = '') {
    const signature = await crypto.subtle.sign(
      signatureType,
      keys.privateKey,
      proofBytes(method, path, time, body),
    )
    return {
      headers: { Authorization: `Tree ${device}.${time}.${Buffer.from(signature).toString('base64')}` },
    }
  }
  for (const t of [a, b]) {
    const page = await request.get(t.path + '/')
    expect(page.headers()['referrer-policy']).toBe('no-referrer')
    expect(page.headers()['x-robots-tag']).toContain('noindex')
    const response = await request.post(t.api + '/wishes', {
      headers: { 'CF-Connecting-IP': t === a ? '192.0.2.81' : '192.0.2.82' },
      multipart: { kind: 'message', text: t === a ? 'A' : 'B' },
    })
    expect((await response.json()).id).toBe(1)
    const items = await (await request.get(t.api + '/wishes')).json()
    expect(items.total).toBe(1)
    expect(Object.keys(items.items[0]).sort()).toEqual([
      'author',
      'created',
      'gift',
      'id',
      'kind',
      'shape',
      'text',
    ])
    expect(items.items[0].text).toBe(t === a ? 'A' : 'B')
    expect((await (await request.get(t.api + '/branches')).json()).marks).toHaveLength(1)
  }
  expect((await login('/api', a.password)).status()).toBe(404)
  expect((await login(b.api, a.password)).status()).toBe(403)
  expect((await login(a.api, a.password)).status()).toBe(200)
  const settings = a.api + '/settings'
  const raw = JSON.stringify({ name: '星星邮局' })
  const patch = await sign('PATCH', settings, undefined, raw)
  expect((await request.patch(settings, { ...patch, data: '{}' })).status()).toBe(403)
  expect((await request.patch(settings, { ...patch, data: raw })).status()).toBe(200)
  expect((await request.patch(b.api + '/settings', { ...patch, data: raw })).status()).toBe(403)
  const path = a.api + '/wishes/1'
  const other = b.api + '/wishes/1'
  const proof = await sign('DELETE', path)
  expect((await request.delete(other, proof)).status()).toBe(403)
  expect((await request.delete(other, await sign('DELETE', other))).status()).toBe(403)
  expect((await request.delete(path, await sign('GET', path))).status()).toBe(403)
  expect((await request.delete(path, await sign('DELETE', path, String(Date.now() - 360000)))).status()).toBe(
    403,
  )
  expect((await request.delete(path, { headers: { Authorization: 'Bearer ' + a.password } })).status()).toBe(
    403,
  )
  const admin = a.api + '/admin'
  expect((await request.delete(admin, await sign('DELETE', admin))).status()).toBe(200)
  expect((await request.delete(path, proof)).status()).toBe(403)
  expect((await request.get('/api/trees')).status()).toBe(405)
  for (const bad of [
    '/t',
    '/t/',
    '/t/short',
    '/t/' + '0'.repeat(64),
    a.path + '/other',
    '/api/trees/short/wishes',
  ])
    expect((await request.get(bad)).status()).toBe(404)
})

test('with browser storage blocked, admin rights only last for this page', async ({ page }) => {
  const tree = await createTree(page.request)
  await page.addInitScript(() => {
    for (const name of ['indexedDB', 'localStorage'])
      Object.defineProperty(window, name, {
        get() {
          throw Error('blocked')
        },
      })
  })
  await page.goto(tree.path)
  await expect(page.locator('h1')).toHaveText('专属心愿树')
  await loginAs(page, tree.password)
  await expect(page.locator('#notice')).toContainText('仅本次有效')
  await page.reload()
  await expect(page.locator('#admin')).toHaveAttribute('aria-pressed', 'false')
})
