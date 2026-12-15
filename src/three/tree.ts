import { Model, V, finish, polar, random, turn, type Vec } from './geometry'
import { star } from './trinkets'

export const crown = 8.02
export const radius = (y: number) => (7.53 - y) * 0.421 + 0.12
const { spruce, frost, gilt } = finish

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
  scale = 1,
  thin = false,
) {
  const lateral = V(-dir.z, 0, dir.x).normalize()
  const base = V(),
    end = V(),
    edge = V(),
    normal = V()
  // Each spray has a tapered woody axis. The needles root on this axis
  // even in the very close camera used for densely decorated trees.
  for (let j = 0; j < 2; j++) {
    base.copy(start).addScaledVector(dir, j * length)
    for (let v = 0; v <= 3; v++) {
      const a = (v * turn) / 3
      normal.copy(lateral).multiplyScalar(Math.cos(a))
      normal.y = Math.sin(a)
      edge.copy(base).addScaledVector(normal, scale * (j ? 0.003 : 0.009))
      const index = tree.vertex(edge, normal, 0x4b3521, 0, shade)
      if (j && v) tree.quad(index - 5, index - 4, index, index - 1)
    }
  }
  const width = scale * (thin ? 2 : 1)
  for (let i = 0; i < amount; i++) {
    const t = (i + rnd()) / amount
    const side = i % 2 ? 1 : -1
    const reach = (0.07 + 0.104 * rnd()) * (1.14 - 0.48 * t) * scale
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
    edge.copy(base).addScaledVector(dir, (0.013 + rnd() * 0.012) * width)
    edge.y += (0.011 + rnd() * 0.016) * width
    const green = [0x1e4a35, 0x2b543a, 0x41674a, 0x466941, 0x375d3a][Math.floor(rnd() * 5)]
    const k = shade * (0.77 + 0.36 * rnd())
    // Always consume the same random sequence so the next bough and its
    // ornament ties stay exactly where they were at full detail.
    if (thin && i % 3 !== 0) continue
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
      p.y += Math.cos(theta) * s * (0.53 + 0.098 * Math.sin(t * 11 + theta))
      const n = cross.clone().multiplyScalar(Math.sin(theta))
      n.y = Math.cos(theta)
      n.addScaledVector(dir, (t - 0.5) * 0.71).normalize()
      const a = b.vertex(p, n, 0xddeaff, frost, 0.85 + 0.14 * t)
      if (i > 0 && j > 0) b.quad(a - 8, a - 7, a, a - 1)
    }
  }
}

export interface Bough {
  mid: Vec
  end: Vec
}

export function pine(b: Model, boughs: Bough[], thin = false) {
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
      const r = (0.795 + rnd() * 0.297 + 0.036 * Math.cos(3 * a + layer)) * reach
      const drop = 0.28 + r * 0.205
      const h = y + (rnd() - 0.5) * 0.326
      const arch = (t: number) => h + drop * (1 - t) ** 2 - 0.22 * Math.sin(Math.PI * t) + 0.06 * t
      const position = (t: number) => polar(a, arch(t), r * t)
      const end = position(1)
      const mid = position(0.56)
      boughs.push({ mid, end })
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
          spray(b, p, dir, length, shade, rnd, Math.floor(14 + length * 20), 1, thin)
          // Forks along the outer half of the leader give a feathered edge.
          if (j > sprays * 0.34) {
            for (const fork of [-1, 1]) {
              const sub = p.clone().addScaledVector(dir, 0.46 * length)
              const rise = dir
                .clone()
                .addScaledVector(arm, 0.49 * fork)
                .addScaledVector(side, sign * -0.36 * fork)
              rise.y += 0.41 * fork + rnd() * 0.15
              spray(b, sub, rise.normalize(), length * 0.6, shade, rnd, 11, 1, thin)
            }
          }
        }
      }
      spray(b, mid, V().subVectors(end, mid).normalize(), r * 0.46, 0.95, rnd, 29, 1, thin)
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
      const phase = a + 0.157 * i
      const y =
        h +
        (0.146 + 0.028 * Math.cos(i)) * Math.cos(6 * phase) +
        0.082 * Math.sin(3 * a + i) +
        0.043 * Math.sin(a * 2 + i * 0.79)
      const r = radius(y) + 0.215 + 0.04 * Math.cos(a * 13 + i) + 0.034 * Math.sin(a * 21)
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
    b.wire(path, 0.009, 0x8e673b, gilt, count * 2, 4)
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

export function topper(b: Model) {
  star(b, 0.61, 0.265, 0.17)
  b.bulb(V(0, 0, 0.23), 3.2, 0xff9f2c, 1)
  b.bulb(V(0, 0, 0.24), 2.86, 0xffdc81, 2)
  b.bulb(V(0, 0, -0.23), 3.2, 0xff9f2c, 1)
  b.bulb(V(0, 0, -0.24), 2.86, 0xffdc81, 2)
}
// Branches end at different depths. Start on the actual wood of the nearest
// bough, extend a soft tip to the tie, and keep it still as the ornament swings.
export function sprig(tree: Model, boughs: Bough[], hook: Vec, angle: number, id: number, scale = 1) {
  const base = V()
  const axis = V(),
    nearest = V()
  let distance = Infinity
  for (const { mid, end } of boughs) {
    axis.subVectors(end, mid)
    const t = nearest.subVectors(hook, mid).dot(axis) / axis.lengthSq()
    nearest.copy(mid).addScaledVector(axis, Math.max(0, Math.min(0.96, t)))
    const d = nearest.distanceToSquared(hook)
    if (d < distance) {
      distance = d
      base.copy(nearest)
    }
  }
  const rnd = random(id * 73 + 271)
  const outward = polar(angle, 0, 1)
  const across = polar(angle + Math.PI / 2, 0, 1)
  const length = Math.sqrt(distance)
  // At macro scale one full branch can span dozens of screen widths.
  // Grow the last few centimetres radially, then fan the needles out from
  // the tip. Only the fine inner stem runs back to the parent bough.
  if (scale < 0.32) {
    const root = base.clone()
    base.copy(hook).addScaledVector(outward, -Math.min(length * 0.8, 2.1 * scale))
    base.addScaledVector(across, (rnd() - 0.5) * scale * 0.62)
    base.y += scale * (0.22 + 0.31 * rnd())
    const fork = root.clone().lerp(base, 0.68)
    fork.y += length * 0.12
    tree.rod(root, fork, 0.005 * scale, 0x183a31, spruce, 0.7)
    tree.rod(fork, base, 0.0035 * scale, 0x214438, spruce, 0.62)
  }
  const elbow = base.clone().lerp(hook, 0.52)
  const span = base.distanceTo(hook)
  elbow.y += span * 0.09
  elbow.addScaledVector(across, (rnd() - 0.5) * 0.19 * span)
  const along = (f: number) =>
    f < 0.52 ? base.clone().lerp(elbow, f / 0.52) : elbow.clone().lerp(hook, (f - 0.52) / 0.48)
  if (scale < 0.32) {
    for (let j = 0; j < 12; j++) {
      const f = j / 12
      const start = along(f * 0.86)
      const side = (j % 2 ? -1 : 1) * (0.7 + rnd() * 0.48)
      const dir = outward
        .clone()
        .multiplyScalar(0.28 + rnd() * 0.58)
        .addScaledVector(across, side)
      dir.y = 0.15 + rnd() * 0.65
      const reach = (0.4 + rnd() * 0.56) * (1 - 0.65 * f) * scale
      const stem = dir.normalize()
      const edge = start.clone().addScaledVector(stem, reach)
      tree.rod(start, edge, 0.009 * scale, 0x31452a, spruce, 0.2, 4)
      spray(tree, start, stem, reach, 0.69 + 0.28 * rnd(), rnd, 32, scale * (1.9 - f))
    }
  }
  const tip = hook.clone().addScaledVector(outward, 0.069 * scale)
  tip.y += 0.025 * scale
  tree.rod(base, elbow, 0.022 * scale, 0x48301c, 0, 0.72)
  tree.rod(elbow, hook, 0.016 * scale, 0x334324, 0, 0.55)
  tree.rod(hook, tip, 0.009 * scale, 0x385125, 0, 0.35)
  const count = Math.max(4, Math.ceil(span * 9))
  for (let j = 0; j < count; j++) {
    const f = j / count
    const p = along(f)
    const direction = outward.clone().addScaledVector(across, (j % 2 ? 1 : -1) * (0.68 + rnd()))
    direction.y = 0.08 + rnd() * 0.64
    spray(
      tree,
      p,
      direction.normalize(),
      (0.18 + rnd() * 0.12) * (1 - f * 0.75) * scale,
      0.86,
      rnd,
      12,
      scale,
    )
  }
  spray(
    tree,
    hook,
    outward
      .clone()
      .add(V(0, 0.44, 0))
      .normalize(),
    0.075 * scale,
    0.94,
    rnd,
    9,
    scale,
  )
  tree.group(hook, angle, () => {
    tree.ring(V(0, -0.009 * scale, 0), 0.026 * scale, 0xeabc62)
    tree.ball(V(0, -0.032 * scale, 0), 0.014 * scale, 0xf9bd5b, gilt, 0.018 * scale, 0.014 * scale)
  })
}
