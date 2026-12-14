import { test, expect } from '@playwright/test'
import { randomBytes, createECDH } from 'node:crypto'

test('push permission follows a click, each tree opts in separately, and a click opens the wish', async ({
  page,
  request,
  context,
}) => {
  const created = await request.post('/api/trees', {
    data: { password: 'x', name: '初雪邮局' },
    headers: { 'CF-Connecting-IP': '192.0.2.118' },
  })
  const { id } = await created.json()
  const api = '/api/trees/' + id
  const path = '/t/' + id
  const posted = await request.post(api + '/wishes', {
    multipart: { kind: 'message', text: '一封仅在树上读的来信' },
    headers: { 'CF-Connecting-IP': '192.0.2.118' },
  })
  const wish = (await posted.json()).id
  const subscription = {
    endpoint: 'https://web.push.apple.com/' + crypto.randomUUID(),
    keys: {
      p256dh: createECDH('prime256v1').generateKeys().toString('base64url'),
      auth: randomBytes(16).toString('base64url'),
    },
    expirationTime: null,
  }
  for (const endpoint of [
    'https://example.org/',
    'https://web.push.apple.com.example.org/x',
    'http://web.push.apple.com/x',
    'https://web.push.apple.com:4444/x',
  ]) {
    expect(
      (await request.put(api + '/push', { data: { subscription: { ...subscription, endpoint } } })).status(),
    ).toBe(400)
  }
  const config = await (await request.get(api + '/push')).json()
  expect(Object.keys(config)).toEqual(['publicKey'])
  expect(config.publicKey).toMatch(/^[a-zA-Z0-9_-]{87}$/)
  await page.addInitScript((sub) => {
    Object.defineProperty(Notification, 'permission', { get: () => sessionStorage.permission || 'default' })
    Notification.requestPermission = async () => (sessionStorage.permission = 'granted')
    const browser = { ...sub, toJSON: () => sub } as unknown as PushSubscription
    PushManager.prototype.getSubscription = async () => (sessionStorage.active ? browser : null)
    PushManager.prototype.subscribe = async (options) => {
      if (
        !options?.userVisibleOnly ||
        !(options.applicationServerKey instanceof Uint8Array) ||
        options.applicationServerKey.length !== 65
      )
        throw Error('Invalid push config')
      sessionStorage.active = 'yes'
      return browser
    }
  }, subscription)
  await page.goto(path)
  await expect(page.locator('#count')).toHaveText('1')
  await page.locator('#bell').click()
  if (process.env.TREE_STILLS) await page.screenshot({ path: process.env.TREE_STILLS + '/bell.png' })
  expect(await page.evaluate(() => Notification.permission)).toBe('default')
  await page.getByRole('checkbox').check()
  await page.getByText('开启通知', { exact: true }).click()
  await expect(page.locator('#bell')).toHaveAttribute('aria-pressed', 'true')
  const state = async (base: string) =>
    (await request.post(base + '/push', { data: { subscription } })).json()
  expect(await state(api)).toMatchObject({ removals: true, id: expect.stringMatching(/^[a-f0-9]{64}$/) })
  expect(await state('/api')).toMatchObject({ id: '' })
  await page.reload()
  await expect(page.locator('#bell')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#bell').click()
  await expect(page.getByRole('checkbox')).toBeChecked()
  await page.getByText('关闭这棵树的通知').click()
  await expect(page.locator('#bell')).toHaveAttribute('aria-pressed', 'false')
  expect((await state(api)).id).toBe('')
  expect(await page.evaluate(() => sessionStorage.active)).toBe('yes')
  const worker = context.serviceWorkers().find((w) => w.url().endsWith('/sw.js'))!
  const result = await worker.evaluate(
    async ({ id, wish }) => {
      const target = self as unknown as EventTarget & {
        registration: { showNotification: Function }
        clients: { matchAll: Function }
      }
      function simulate(type: string, data: object) {
        const waits: Promise<void>[] = []
        target.dispatchEvent(
          Object.assign(new Event(type), data, { waitUntil: (work: Promise<void>) => waits.push(work) }),
        )
        return Promise.all(waits)
      }
      let note!: { title: string; body: string; data: unknown }
      target.registration.showNotification = async (title: string, options: object) => {
        note = { title, ...options } as typeof note
      }
      await simulate('push', {
        data: {
          json: () => ({
            tree: id,
            wish,
            kind: 'message',
            name: '初雪邮局',
            count: 1,
            text: '不能展示',
            author: '不能展示',
          }),
        },
      })
      const [client] = await target.clients.matchAll({ type: 'window' })
      target.clients.matchAll = async () => [
        { url: client.url, focus: async () => {}, postMessage: (data: unknown) => client.postMessage(data) },
      ]
      await simulate('notificationclick', { notification: { data: note.data, close() {} } })
      return note
    },
    { id, wish },
  )
  expect(result.title).toBe('初雪邮局')
  expect(JSON.stringify(result)).not.toContain('不能展示')
  await expect(page.locator('.reader .body')).toHaveText('一封仅在树上读的来信')
})

test('a small phone can save and share the same instant, or copy just the link', async ({
  page,
  request,
}) => {
  const response = await request.post('/api/trees', {
    data: { password: 'x', name: '月亮小鹿的家' },
    headers: { 'CF-Connecting-IP': '192.0.2.119' },
  })
  const { id } = await response.json()
  await page.setViewportSize({ width: 320, height: 620 })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => sessionStorage.linksOnly !== 'yes' })
    Object.defineProperty(navigator, 'share', {
      value: async (data: ShareData) => {
        sessionStorage.share = JSON.stringify({
          url: data.url,
          type: data.files?.[0].type,
          when: data.files?.[0].lastModified,
        })
      },
    })
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          sessionStorage.clipboard = text
        },
      },
    })
  })
  await page.goto('/t/' + id)
  await expect(page.locator('h1')).toHaveText('月亮小鹿的家')
  const now = new Date('2031-12-24T11:32:10Z')
  await page.clock.setFixedTime(now)
  if (process.env.TREE_STILLS) await page.screenshot({ path: process.env.TREE_STILLS + '/small.png' })
  await page.locator('#share').click()
  const photo = page.locator('.postcard')
  await expect(photo).toHaveJSProperty('naturalWidth', 1440)
  await expect(photo).toHaveAttribute('alt', /月亮小鹿的家 · 拍摄于 2031/)
  if (process.env.TREE_STILLS) await page.screenshot({ path: process.env.TREE_STILLS + '/small-print.png' })
  await page.locator('.native').click()
  expect(await page.evaluate(() => JSON.parse(sessionStorage.share))).toEqual({
    type: 'image/jpeg',
    when: now.getTime(),
  })
  await page.evaluate(() => (sessionStorage.linksOnly = 'yes'))
  await page.locator('.native').click()
  expect(await page.evaluate(() => JSON.parse(sessionStorage.share))).toEqual({ url: page.url() })
  await page.locator('.copy').click()
  expect(await page.evaluate(() => sessionStorage.clipboard)).toBe(page.url())
})
