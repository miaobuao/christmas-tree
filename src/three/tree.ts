import { Model, V, finish, polar, random, turn, type Vec } from './geometry'
import { bow, star } from './trinkets'

export const crown = 8.02
export const radius = (y: number) => (7.53 - y) * 0.421 + 0.12
const { spruce, frost, gilt, glass } = finish

// Fan the needles around the shoot. The darker inside faces and the brighter
// growing tips are separate vertices, so the same sprig works from every angle.
function spray(
  tree: Model,
  start: Vec,
  dir: Vec,
  length: number,
  shade: number,
  rnd: () => number,
  amount: number,
) {
  const lateral = V(-dir.z, 0, dir.x).normalize()
  const base = V(),
    end = V(),
    edge = V(),
    normal = V()
  for (let i = 0; i < amount; i++) {
    const t = (i + rnd()) / amount
    const side = i % 2 ? 1 : -1
    const reach = (0.07 + 0.104 * rnd()) * (1.14 - 0.48 * t)
    const across = side * (0.43 + rnd() * 0.59)
    const height = rnd() * 0.97 - 0.28
    base.copy(start).addScaledVector(dir, t * length)
    end
      .copy(base)
      .addScaledVector(dir, reach * (0.66 + t * 0.39))
      .addScaledVector(lateral, reach * across)
    end.y += reach * height
    normal.copy(lateral).multiplyScalar(across * 0.44)
    normal.y = 0.5 + height
    normal.addScaledVector(dir, 0.42).normalize()
    edge.copy(base).addScaledVector(dir, 0.017 + rnd() * 0.017)
    edge.y += 0.017 + rnd() * 0.022
    const green = [0x205044, 0x256350, 0x2d6a54, 0x3b7156, 0x38664c][Math.floor(rnd() * 5)]
    const k = shade * (0.77 + 0.36 * rnd())
    const a = tree.vertex(base, normal, 0x09261e, spruce, k)
    tree.vertex(edge, normal, green, spruce, k * 0.69)
    tree.vertex(end, normal, green, spruce, k * 1.29)
    tree.face(a, a + 1, a + 2)
  }
}

// A ribbon of settling snow with an irregular shoulder, overhanging on both
// sides of a bough. Nearby smaller pillows break up the outer edge.
function drift(b: Model, base: Vec, dir: Vec, len: number, w: number, rnd: () => number) {
  const cross = V(-dir.z, 0, dir.x).normalize()
  for (let j = 0; j <= 7; j++) {
    const t = j / 7,
      f = Math.pow(Math.sin(t * Math.PI), 0.46) * (0.79 + rnd() * 0.35)
    const c = base.clone().addScaledVector(dir, t * len)
    c.y += 0.03 * Math.cos(9 * t) + rnd() * 0.033
    const s = w * f
    const center = V()
    for (let i = 0; i < 7; i++) {
      const theta = (i - 3) * 0.75
      const p = center.copy(c).addScaledVector(cross, Math.sin(theta) * s * (0.88 + 0.18 * rnd()))
      p.y += Math.cos(theta) * s * 0.52
      const n = cross.clone().multiplyScalar(Math.sin(theta))
      n.y = Math.cos(theta)
      n.addScaledVector(dir, (t - 0.5) * 0.71).normalize()
      const a = b.vertex(p, n, 0xddeaff, frost, 0.85 + 0.14 * t)
      if (i > 0 && j > 0) b.quad(a - 8, a - 7, a, a - 1)
    }
  }
}

export function pine(b: Model) {
  const rnd = random(345)
  b.rod(V(), V(0, 7.61, 0), 0.23, 0x3d241a, 0, 0.12, 12)
  for (let layer = 0; layer < 15; layer++) {
    const y = 1.04 + layer * 0.44
    const reach = radius(y)
    const arms = Math.round(7 + reach * 4.1)
    const rotation = layer * 2.401
    for (let i = 0; i < arms; i++) {
      const a = (turn * (i + rnd() * 0.28)) / arms + rotation
      const arm = polar(a, 0, 1),
        side = polar(a + Math.PI / 2, 0, 1)
      const r = (0.86 + rnd() * 0.18) * reach
      const drop = 0.28 + r * 0.205
      const h = y + (rnd() - 0.5) * 0.24
      const arch = (t: number) => h + drop * (1 - t) ** 2 - 0.17 * Math.sin(Math.PI * t) + 0.06 * t
      const position = (t: number) => polar(a, arch(t), r * t)
      const end = position(1)
      const mid = position(0.56)
      b.rod(position(0), mid, 0.042, 0x2c2518, 0, 0.68, 5)
      b.rod(mid, end, 0.028, 0x1e3324, 0, 0.15, 5)
      // Dense secondary shoots are staggered along both sides of each stem.
      const sprays = Math.ceil(7 + r * 3.25)
      for (let j = 0; j < sprays; j++) {
        for (const sign of [-1, 1]) {
          const t = 0.13 + (0.84 * (j + rnd() * 0.45)) / sprays
          const p = position(t)
          const length = (0.19 + 0.24 * r) * (0.5 + 0.54 * Math.sin(t * Math.PI)) * (0.72 + rnd() * 0.4)
          const dir = arm
            .clone()
            .multiplyScalar(0.42 + t * 0.33)
            .addScaledVector(side, sign * (0.54 + 0.35 * rnd()))
          dir.y = (rnd() - 0.66) * 0.65 + 0.21 * t
          dir.normalize()
          const shade = 0.38 + 0.67 * t
          spray(b, p, dir, length, shade, rnd, Math.floor(11 + length * 16))
          // Forks along the outer half of the leader give a feathered edge.
          if (j > sprays * 0.34) {
            for (const fork of [-1, 1]) {
              const sub = p.clone().addScaledVector(dir, 0.46 * length)
              const rise = dir
                .clone()
                .addScaledVector(arm, 0.49 * fork)
                .addScaledVector(side, sign * -0.36 * fork)
              rise.y += 0.41 * fork + rnd() * 0.15
              spray(b, sub, rise.normalize(), length * 0.6, shade, rnd, 11)
            }
          }
        }
      }
      spray(b, mid, V().subVectors(end, mid).normalize(), r * 0.46, 0.95, rnd, 29)
      if (rnd() > 0.32) {
        const t = 0.43 + 0.25 * rnd()
        const start = position(t)
        start.y += 0.114
        const span = r * (0.96 - t)
        const orientation = arm.clone()
        orientation.y = 0.1
        drift(b, start, orientation, span, Math.min(0.245, 0.12 + 0.077 * r) * (0.7 + rnd() * 0.55), rnd)
        for (const sign of [-1, 1]) {
          const p = position(0.64 + rnd() * 0.19)
          p.y += 0.09
          drift(
            b,
            p,
            arm
              .clone()
              .addScaledVector(side, 0.52 * sign)
              .normalize(),
            r * 0.29,
            0.083 + 0.062 * rnd(),
            rnd,
          )
        }
      }
    }
  }
  for (let j = 0; j < 46; j++) {
    const a = j * 2.399
    const h = 7.12 + j * 0.012
    spray(b, V(0, h, 0), polar(a, 0.85 + 0.8 * rnd(), 0.83).normalize(), (7.8 - h) * 0.68, 1, rnd, 15)
  }
  garlands(b)
  ornaments(b)
  b.rod(V(0, 7.49, 0), V(0, crown, 0), 0.044, 0xe2a63c, gilt)
}

function garlands(b: Model) {
  const rnd = random(1706)
  for (let i = 0; i < 8; i++) {
    const h = i * 0.848 + 1.42
    const path: Vec[] = []
    const count = Math.round(17 + radius(h) * 24)
    for (let j = 0; j <= count; j++) {
      const a = (j * turn) / count
      const y = h + 0.18 * Math.cos(6 * a) + 0.085 * Math.sin(3 * a)
      const r = radius(y) + 0.228 + 0.035 * Math.cos(a * 21)
      const p = polar(a, y, r)
      path.push(p)
      if (j === count) continue
      const q = p.clone()
      q.y -= 0.02 + rnd() * 0.04
      b.bulb(q, 0.39 + rnd() * 0.24, j % 4 ? 0xffad49 : 0xffdc8c)
      if (j % 2 === 0) {
        b.ball(q, 0.035, 0xffebae, finish.light, 0.043, 0.035, 0)
        b.ball(p.clone().add(V(0, -0.11, 0)), 0.024, 0xebbc55, gilt, 0.025, 0.024, 0)
      }
      if (j % 7 === 0) b.bulb(q, 0.62, 0xffd68a, 2)
    }
    b.wire(path, 0.012, 0xc48a38, gilt, count * 2, 4)
    if (i < 6)
      b.wire(
        path.map((p) => p.clone().add(V(0, -0.11, 0))),
        0.007,
        0xd4a259,
        gilt,
        count * 2,
        3,
      )
  }
  for (let j = 0; j < 490; j++) {
    const y = 1 + rnd() * 6.4,
      r = radius(y) + rnd() * 0.41 - 0.21
    const p = polar(rnd() * turn, y, r)
    b.bulb(p, 0.16 + rnd() * 0.33, j % 6 ? 0xffae43 : 0xffe9b8)
  }
}

function ornaments(b: Model) {
  const rnd = random(561)
  const ruby = [0xca0b21, 0xe82a20, 0x900c22, 0xcb1d38]
  const gold = [0xfcc057, 0xd79c54, 0xf5ce8d]
  for (let i = 0; i < 10; i++) {
    const y = 1.11 + i * 0.605
    const count = Math.round(5 + radius(y) * 6)
    for (let j = 0; j < count; j++) {
      const a = ((j + 0.32 * rnd()) * turn) / count + i * 2.399
      const h = y + 0.19 * (rnd() - 0.5)
      const r = radius(h) + 0.065 + rnd() * 0.15
      const size = (0.104 + 0.091 * rnd()) * (0.71 + 0.119 * r)
      const pos = polar(a, h, r)
      const isGold = rnd() < 0.41
      const colors = isGold ? gold : ruby
      const color = colors[Math.floor(rnd() * colors.length)]
      const cap = pos.clone().add(V(0, size * 0.94, 0))
      b.ball(pos, size, color, isGold ? gilt : glass, size, size, 2)
      b.rod(cap, cap.clone().add(V(0, 0.06, 0)), size * 0.26, 0xe0ab50, gilt, 0.89, 8)
      b.rod(cap, cap.clone().add(V(0, 0.23, -0.01)), 0.006, 0xdfb66a, gilt, 1, 4)
      if (j % 4 === 0) b.bulb(pos.clone().add(polar(a - 0.76, size * 0.6, size * 0.87)), 0.23, 0xffd693, 2)
      if (j % 6 === 0 && i % 2 === 0) {
        const q = polar(a + 0.19, h + 0.29, radius(h + 0.29) + 0.2)
        b.group(q, a, () => bow(b, 0.35, 0xb91325), 0, (rnd() - 0.5) * 0.4)
      }
    }
  }
}

export function topper(b: Model) {
  star(b, 0.61, 0.265, 0.17)
  b.bulb(V(0, 0, 0.23), 3.2, 0xff9f2c, 1)
  b.bulb(V(0, 0, 0.24), 2.86, 0xffdc81, 2)
  b.bulb(V(0, 0, -0.23), 3.2, 0xff9f2c, 1)
  b.bulb(V(0, 0, -0.24), 2.86, 0xffdc81, 2)
}
