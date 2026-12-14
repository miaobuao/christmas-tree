import { Model, V, random, polar, turn, finish, type Vec } from './geometry'
import { lantern, present, snowman } from './trinkets'
const { gilt, ground, mountain, frost, light } = finish
const ice = 0xe8f2ff
const timber = 0x532a24
const gold = 0xffbc55

function bank(x: number, z: number) {
  const r = Math.hypot(x, z)
  const wave = Math.sin(0.43 * x + 0.13 * z) * Math.sin(0.55 * z) + 0.32 * Math.cos(x * 1.3 + 0.57 * z)
  return (
    -0.049 +
    Math.max(0, Math.min(1, (r - 3) * 0.24)) * (0.105 + wave * 0.2) +
    Math.min(2, Math.max(0, r - 11) * 0.064)
  )
}
function snowfield(model: Model) {
  const step = 0.46,
    size = 133
  for (let i = 0; i < size; i++)
    for (let j = 0; j < size; j++) {
      const x = step * (i - 66),
        z = step * (j - 66)
      const h = bank(x, z)
      const n = V(
        bank(x - step, z) - bank(x + step, z),
        step * 2,
        bank(x, z - step) - bank(x, z + step),
      ).normalize()
      const a = model.vertex(V(x, h, z), n, ice, ground)
      if (i > 0 && j > 0) model.quad(a - size - 1, a - size, a, a - 1)
    }
}

// Three nested ridges. Shared points join at the seam so the camera can
// travel through 360 degrees without reaching an edge of the landscape.
function alps(b: Model) {
  const rnd = random(208)
  for (let ring = 0; ring < 3; ring++) {
    const count = 427,
      peaks: Vec[] = []
    const dist = 72 + ring * 19
    const phase = ring * 1.76
    for (let i = 0; i < count; i++) {
      const a = (i * turn) / count
      const ridge =
        0.64 * Math.abs(Math.sin(a * 9 + phase)) + 0.37 * Math.abs(Math.sin(a * 23 + phase)) + 0.1 * rnd()
      const height =
        4 + (1 - ridge * 0.77) * (dist * 0.161 + ring * 3.6) + 2.59 * Math.cos(5 * a + phase) + rnd() * 1.46
      peaks.push(polar(a, height, dist + 5 * rnd()))
    }
    let last = peaks
    for (let j = 0; j < 8; j++) {
      const next = last.map((p, i) => {
        const v = p.clone().multiplyScalar(0.951 - rnd() * 0.023)
        v.y = peaks[i].y - (j + 1) * (3.4 + ring * 0.43) - rnd() * 1.36
        return v
      })
      for (let i = 0; i < count; i++) {
        const k = (i + 1) % count
        const pale = j < 1 || (j < 3 && rnd() > 0.5)
        const color = ring === 0 ? (pale ? 0x7b96be : 0x213766) : pale ? 0xb2cae1 : 0x4d6797
        b.tri(last[i], next[i], last[k], color, mountain)
        b.tri(last[k], next[i], next[k], rnd() > 0.32 ? color : 0x3d5686, mountain)
      }
      last = next
    }
  }
}

function firLine(b: Model, p: Vec, height: number, lightness: number, near: boolean, rnd: () => number) {
  const sides = near ? 12 : 7,
    tiers = near ? 7 : 4
  if (near) b.rod(p, p.clone().add(V(0, height * 0.28, 0)), height * 0.025, 0x231f2e)
  for (let j = 0; j < tiers; j++) {
    const y = height * (0.12 + (0.71 * j) / tiers)
    const r = (height - y) * (0.18 + 0.058 * rnd())
    const peak = p.clone().add(V(0, Math.min(height, y + height * (0.23 + j * 0.014)), 0))
    const rot = rnd() * turn
    let first: Vec | undefined, prev: Vec | undefined, previousSnow: Vec | undefined
    const tip = peak.clone().add(V(0, 0.05, 0))
    for (let i = 0; i <= sides; i++) {
      const v =
        i === sides
          ? first!
          : polar(rot + (i * turn) / sides, y + rnd() * height * 0.073, r * (0.72 + rnd() * 0.39)).add(p)
      first ??= v
      const snow = v.clone().lerp(peak, 0.22 + 0.17 * rnd())
      snow.x += (snow.x - p.x) * 0.18
      snow.z += (snow.z - p.z) * 0.18
      if (prev) {
        b.tri(prev, v, peak, lightness)
        if (near || (j > 0 && rnd() < 0.37))
          b.tri(previousSnow!, snow, tip, near ? 0x889fbc : 0x4f6990, mountain)
      }
      prev = v
      previousSnow = snow
    }
  }
}

function forest(b: Model) {
  const rnd = random(196)
  for (let i = 0; i < 345; i++) {
    const a = turn * rnd(),
      r = 33 + rnd() * 22
    const p = polar(a, 1.3, r)
    firLine(b, p, 3 + rnd() * 6.7 + 0.85 * Math.cos(15 * a), 0x081325, false, rnd)
  }
  for (let i = 0; i < 65; i++) {
    const a = turn * rnd(),
      r = 19 + rnd() * 12
    const p = polar(a, 0.18, r)
    if (Math.abs(Math.sin(a)) * r < 19 && Math.cos(a) < -0.52) continue
    firLine(b, p, 3.5 + 7.5 * rnd(), 0x0b1d31, true, rnd)
  }
  for (const [x, z, h] of [
    [-5, -11, 5.6],
    [4.09, -12, 5.56],
    [7.43, -11, 4.8],
    [-7.4, -15, 6.95],
    [-14.3, -9, 11.6],
    [-13.7, -10, 8.6],
    [13.35, -8, 10.4],
    [14.8, -9, 12.8],
    [-9.4, 0.2, 10.3],
    [10.8, 0.5, 11.2],
    [9.1, -0.1, 6.8],
    [-8.2, 1.1, 6.2],
    [-11, 7, 7.3],
    [11, 7, 7.2],
  ]) {
    // The inner clear space contains the entire camera path.
    const s = Math.max(1, 18.7 / Math.hypot(x, z))
    firLine(b, V(x * s, bank(x * s, z * s) - 0.18, z * s), h * Math.sqrt(s), 0x091d2b, true, rnd)
  }
}

function windowLight(b: Model, x: number, y: number, z: number, w: number, h: number, color: number) {
  b.box(V(x, y, z), w + 0.16, h + 0.16, 0.085, 0x361e21)
  b.box(V(x, y, z + 0.065), w, h, 0.025, color, light)
  b.box(V(x, y, z + 0.094), 0.047, h, 0.035, timber)
  b.box(V(x, y + 0.05, z + 0.094), w, 0.048, 0.035, timber)
  b.box(V(x, y - h * 0.5 - 0.08, z + 0.13), w + 0.32, 0.145, 0.27, ice, frost)
  b.bulb(V(x, y, z + 0.17), w * 3.1, 0xffa039, 1)
}

function chalet(b: Model, wide = false) {
  const base = wide ? 0x673832 : 0x4d302f
  b.box(V(0, 1.65, 0), 5.7, 3.5, 4.8, base)
  b.box(V(0, 0.86, 0), 5.82, 1.74, 4.84, 0x66494a)
  b.box(V(0, 1.85, 0), 6.03, 0.19, 5, 0x211d29)
  b.box(V(), 6.12, 0.34, 5, ice, frost)
  for (let j = 0; j < 13; j++) {
    b.box(V(0, 3.39 + j * 0.186, 0), 5.76 - j * 0.44, 0.193, 4.76, base)
  }
  for (const s of [-1, 1]) {
    b.box(V(s * 1.68, 4.45, 0), 4.58, 0.27, 5.93, 0x321d25, 0, -s * 0.72)
    b.box(V(s * 1.68, 4.69, 0), 4.67, 0.37, 6.06, ice, frost, -s * 0.72)
    b.box(V(s * 2.76, 1.6, 2.43), 0.18, 3.39, 0.17, 0x391f22)
    for (let j = 0; j < 12; j++) {
      const x = s * (0.08 + j * 0.303),
        y = 5.731 - j * 0.266
      b.bulb(V(x, y, 2.985), 0.601, 0xff9931)
      b.box(V(x, y, 2.973), 0.071, 0.118, 0.096, 0xffdf8e, light)
    }
    windowLight(b, s * 1.81, 1, 2.45, 0.85, 0.89, 0xffc467)
    windowLight(b, s * 1.81, 2.67, 2.42, 0.81, 0.96, 0xffaa42)
    b.group(V(2.84 * s, 0, 0), (s * Math.PI) / 2, () => {
      for (const offset of [-1.13, 1.13]) windowLight(b, offset, 1.31, 0.12, 0.8, 1.24, 0xffb555)
    })
  }
  windowLight(b, 0, 4.43, 2.38, 0.8, 0.88, 0xffcf7a)
  // Exposed beams and shutters catch a narrow line of evening light.
  for (const side of [-1, 1]) {
    b.box(V(side * 1.38, 4.42, 2.458), 3.78, 0.125, 0.17, 0x241928, 0, -side * 0.72)
    for (const s of [-1, 1]) {
      for (const y of [1, 2.67]) {
        const x = (1.81 + s * 0.64) * side
        b.box(V(x, y, 2.509), 0.255, 1.074, 0.1, 0x382530)
        for (const dy of [-0.34, 0.34]) b.box(V(x, y + dy, 2.565), 0.25, 0.064, 0.048, 0x775347)
      }
    }
  }
  b.box(V(0, 3.55, 2.43), 5.38, 0.133, 0.14, 0x2f202a)
  b.box(V(0, 1, 2.48), 1.01, 2, 0.155, 0x38242a)
  windowLight(b, 0, 1.42, 2.592, 0.48, 0.548, 0xffad39)
  b.box(V(-1.53, 5.057, -1.26), 0.69, 2.44, 0.693, 0x433240)
  b.box(V(-1.53, 6.283, -1.26), 0.85, 0.21, 0.89, ice, frost)
  for (let j = 0; j < 6; j++) {
    b.bulb(V(-1.53 - j * 0.216, 6.47 + j * 0.406, -1.26), 1.16 + j * 0.35, 0xb9d6ff, 7)
  }
  for (let j = 0; j < 4; j++) b.box(V(0, 0.065 + j * 0.09, 3.12 - j * 0.19), 1.96, 0.12, 0.5, ice, frost)
  if (wide) {
    b.box(V(0, 2.08, 2.81), 5.83, 0.13, 1, 0x4c2a24)
    for (let i = -11; i <= 11; i++) b.box(V(i * 0.24, 2.411, 3.242), 0.083, 0.68, 0.087, 0x482921)
    b.box(V(0, 2.748, 3.242), 5.85, 0.151, 0.17, ice, frost)
  }
}

function village(b: Model) {
  const rnd = random(474)
  for (let i = 0; i < 21; i++) {
    const a = (i * turn) / 21,
      p = polar(a, 0.35 + rnd() * 0.27, 22.9 + rnd() * 5.77)
    if (p.z < 0 && Math.abs(p.x) < 20) continue
    b.group(p, a + Math.PI, () => chalet(b, i % 3 === 0), 0, 0, 0.66 + 0.53 * rnd())
  }
  for (const [x, z, s, yaw] of [
    [-14.3, -15, 1.02, 0.5],
    [-8.7, -18, 0.77, 0.34],
    [-4.3, -23, 0.81, 0.24],
    [7.76, -19, 0.739, -0.34],
    [13.36, -14, 0.986, -0.54],
    [18.42, -12, 0.86, -0.89],
    [-20, -11, 1.16, 0.67],
  ]) {
    b.group(V(x, bank(x, z) - 0.15, z), yaw, () => chalet(b, s > 0.9), 0, 0, s)
  }
  b.group(V(10.4, 0.927, -25), -0.26, () => {
    b.box(V(0, 3.56, 0), 2.56, 7.12, 2.56, 0x806f68)
    b.rod(V(0, 7.12, 0), V(0, 11.21, 0), 2.1, 0x1f365b, 0, 0.02, 4)
    b.rod(V(0, 7.31, 0), V(0, 11.29, 0), 2.11, 0x94a7bf, frost, 0.01, 4)
    for (let i = 0; i < 4; i++) {
      b.group(V(), (i * Math.PI) / 2, () => {
        windowLight(b, 0, 4.43, 1.292, 0.49, 1.02, 0xffca77)
        b.ball(V(0, 6.14, 1.29), 0.55, 0xffe2a0, light, 0.55, 0.07)
        b.bulb(V(0, 6.14, 1.4), 2.05, 0xffa237, 1)
        b.box(V(0, 6.34, 1.371), 0.062, 0.394, 0.05, 0x2c2346)
        b.box(V(0.163, 6.218, 1.371), 0.36, 0.062, 0.051, 0x2c2346, 0, 0.46)
      })
    }
    b.rod(V(0, 11.2, 0), V(0, 11.91, 0), 0.05, gold, gilt)
    b.bulb(V(0, 11.9, 0), 1.36, gold, 2)
  })
}

function fence(b: Model) {
  const dark = 0x332539
  for (let i = 0; i < 36; i++) {
    const a = (i * turn) / 36
    const p = polar(a, 0, 9.31)
    p.y = bank(p.x, p.z) - 0.05
    b.group(p, a, () => {
      b.box(V(0, 0.533, 0), 0.19, 1.18, 0.19, dark)
      b.ball(V(0, 1.138, 0), 0.19, ice, frost, 0.095, 0.179)
    })
    b.group(polar(a + turn / 72, 0.15, 9.26), a + turn / 72, () => {
      for (const y of [0.305, 0.747]) b.box(V(0, y, 0), 1.68, 0.138, 0.126, dark)
      b.box(V(0, 0.824, 0), 1.675, 0.067, 0.154, ice, frost)
      for (let j = 0; j < 8; j++) {
        b.bulb(V((j - 4) * 0.204, 0.65 + 0.162 * Math.cos((j * turn) / 8), -0.108), 0.415, 0xffaf42)
      }
    })
  }
}
function pole(b: Model, x: number, z: number, scale = 1) {
  const metal = 0x493432
  b.group(
    V(x, bank(x, z) - 0.09, z),
    0,
    () => {
      b.rod(V(), V(0, 0.254, 0), 0.438, metal, finish.bronze, 0.823, 10)
      b.rod(V(0, 0.254, 0), V(0, 0.406, 0), 0.35, metal, finish.bronze, 0.659, 10)
      b.rod(V(0, 0.406, 0), V(0, 1.112, 0), 0.219, metal, finish.bronze, 0.57, 12)
      b.rod(V(0, 1.11, 0), V(0, 4.15, 0), 0.109, metal, finish.bronze, 0.83, 10)
      for (const y of [0.451, 1.08, 1.25, 3.7, 3.88, 4.03])
        b.rod(V(0, y, 0), V(0, y + 0.065, 0), 0.153, 0xb38751, gilt)
      b.rod(V(0, 3.97, 0), V(0, 4.32, 0), 0.121, metal, finish.bronze, 2.77)
      lantern(b, V(0, 4.21, 0), 1.61)
    },
    0,
    0,
    scale,
  )
}

function christmas(b: Model) {
  const rnd = random(79)
  const wraps = [0x941328, 0x17413a, 0xdba35b, 0xd32423, 0x174d42, 0xb22225, 0x162641]
  for (let i = 0; i < 23; i++) {
    const a = (i * turn) / 23 + 0.16
    const y = 0.38 + 0.66 * rnd(),
      w = 0.63 + 0.32 * rnd()
    const pos = polar(a, y * 0.5, 2.39 + Math.sin(11 * a) * 0.48)
    b.group(pos, a + 0.64 * (rnd() - 0.5), () =>
      present(b, w, y, 0.74, wraps[i % wraps.length], i % 7 === 2 ? 0xaa1026 : gold),
    )
  }
  for (const a of [0.96, -0.84, 2.5, -2.46, 0.07]) lantern(b, polar(a, 0, 3.19), a === 0.07 ? 0.75 : 1.09)
}

export function landscape(b: Model) {
  snowfield(b)
  alps(b)
  forest(b)
  village(b)
  fence(b)
  christmas(b)
}

// Draw these separately so the foreground can clear the line of sight
// before the camera passes directly behind a lamp or the snowman.
export const foreground = [
  { azimuth: Math.atan2(-5.86, 1.7), build: (b: Model) => pole(b, -5.86, 1.7, 0.92) },
  { azimuth: Math.atan2(6.7, -1.4), build: (b: Model) => pole(b, 6.7, -1.4, 0.81) },
  {
    azimuth: Math.atan2(4.63, 1.52),
    build: (b: Model) => b.group(V(4.63, bank(4.63, 1.52) - 0.12, 1.52), -0.6, () => snowman(b), 0, 0, 1.13),
  },
]
