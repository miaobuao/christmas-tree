import bcrypt from 'bcryptjs'

// Follow @phc/bcrypt's convention. v=98 denotes bcrypt 2b (ASCII 'b').
// PHC uses standard unpadded Base64, while bcrypt has a different alphabet.
const cost = 12
function toPHC(value: string, size: number) {
  return btoa(String.fromCharCode(...bcrypt.decodeBase64(value, size))).replace(/=+$/, '')
}
function toBcrypt(value: string) {
  const bytes = Uint8Array.from(atob(value), (c) => c.charCodeAt(0))
  return bcrypt.encodeBase64(bytes, bytes.length)
}

// Mark the preprocessing explicitly. A long password must not authenticate
// via its first 72 bytes or via the short Base64 string alone.
async function fullPassword(password: string, salt: string) {
  const bytes = new TextEncoder().encode('tree-password/' + salt + '/' + password)
  const digest = await crypto.subtle.digest('SHA-384', bytes)
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
}

export async function passwordHash(password: string) {
  const settings = await bcrypt.genSalt(cost)
  const salt = toPHC(settings.slice(7), 16)
  const long = bcrypt.truncates(password)
  const hash = await bcrypt.hash(long ? await fullPassword(password, salt) : password, settings)
  return [
    '',
    'bcrypt',
    'v=98',
    'r=' + cost + (long ? ',pre=sha384' : ''),
    salt,
    toPHC(hash.slice(29), 23),
  ].join('$')
}

export async function checkPassword(password: string, record: string) {
  const [empty, algorithm, version, params, salt, digest, extra] = record.split('$')
  if (empty !== '' || extra !== undefined || algorithm !== 'bcrypt' || version !== 'v=98') return false
  const match = /^r=(\d+)(,pre=sha384)?$/.exec(params)
  if (!match || !/^[A-Za-z0-9+/]{22}$/.test(salt) || !/^[A-Za-z0-9+/]{31}$/.test(digest)) return false
  const rounds = Number(match[1])
  if (rounds < 4 || rounds > 16 || !!match[2] !== bcrypt.truncates(password)) return false
  const encoded = ['', '2b', String(rounds).padStart(2, '0'), toBcrypt(salt) + toBcrypt(digest)].join('$')
  return bcrypt.compare(match[2] ? await fullPassword(password, salt) : password, encoded)
}
