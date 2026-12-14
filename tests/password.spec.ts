import { test, expect } from '@playwright/test'
import { passwordHash, checkPassword } from '../worker/password'

test('bcrypt uses PHC fields, random salts and the @phc/bcrypt wire format', async () => {
  const published = '$bcrypt$v=98$r=10$Fu+++1sHIGTodjyG4pF4Sw$QlOihTVOARhpV0EiWv4k10i5Pw5Hm0E'
  expect(await checkPassword('password', published)).toBe(true)
  const a = await passwordHash('雪')
  const b = await passwordHash('雪')
  expect(a).toMatch(/^\$bcrypt\$v=98\$r=12\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{31}$/)
  expect(a.split('$')[4]).not.toBe(b.split('$')[4])
  expect(await checkPassword('雪', a)).toBe(true)
  expect(await checkPassword('霜', a)).toBe(false)
  expect(await checkPassword('雪', a.replace('bcrypt', 'unknown'))).toBe(false)
})
test('bcrypt considers the entire passphrase including bytes after the first 72', async () => {
  const prefix = '光'.repeat(24)
  const value = prefix + '雪'.repeat(1024)
  const digest = await passwordHash(value)
  expect(digest).toContain(',pre=sha384$')
  expect(await checkPassword(value, digest)).toBe(true)
  expect(await checkPassword(value + 'x', digest)).toBe(false)
  expect(await checkPassword(prefix, digest)).toBe(false)
  expect(await checkPassword(value, await passwordHash(prefix))).toBe(false)
})
