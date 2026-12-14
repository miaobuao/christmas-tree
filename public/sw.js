// A single worker handles the origin. Subscriptions and clicks stay tree-specific.
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

function destination(data) {
  if (data?.tree !== '' && !/^[a-f0-9]{64}$/.test(data?.tree)) return
  const url = new URL(data.tree ? '/t/' + data.tree : '/', self.location.origin)
  if (Number.isSafeInteger(data.wish) && data.wish > 0) url.searchParams.set('wish', String(data.wish))
  return url
}

self.addEventListener('push', (event) => {
  const data = event.data?.json()
  const url = destination(data)
  if (!url) return
  const updates = {
    message: '枝头多了一封信，来读一读吧。',
    photo: '树上夹了一张新照片。',
    gift: '有人给你留了一份圣诞礼物。',
    removed: '一件挂饰被摘下了。',
  }
  const body =
    data.count > 1
      ? '枝头有 ' + data.count + ' 处新变化，来看看吧。'
      : updates[data.kind] || '圣诞树有新变化。'
  event.waitUntil(
    self.registration.showNotification(data.name || '专属心愿树', {
      body,
      lang: 'zh-CN',
      tag: 'pine-' + (data.tree || 'public'),
      icon: '/icons/pine-192.png',
      data: { tree: data.tree, wish: data.wish },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const data = event.notification.data
  const url = destination(data)
  if (!url) return
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window' })
      const client = windows.find(
        (win) => new URL(win.url).pathname.replace(/\/$/, '') === url.pathname.replace(/\/$/, ''),
      )
      if (client) {
        await client.focus()
        client.postMessage({ type: 'open-wish', tree: data.tree, wish: data.wish })
        return
      }
      await self.clients.openWindow(url.href)
    })(),
  )
})
