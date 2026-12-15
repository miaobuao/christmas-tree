import { Group, type Material, type Scene } from 'three'
import { Model, V, random, polar, turn, finish, type Vec } from './geometry'
import { lantern, snowman, snowMound } from './trinkets'
const { gilt, ground, mountain, frost, light } = finish
const ice = 0xe8f2ff
const timber = 0x532a24
const gold = 0xffbc55

function bank(x: number, z: number) {
  const r = Math.hypot(x, z)
  const wave = Math.sin(0.43 * x + 0.13 * z) * Math.sin(0.55 * z) + 0.32 * Math.cos(x * 1.3 + 0.57 * z)
  return (
    -0.049 +
    0.014 * Math.sin(x * 5.8 + z * 2.1) * Math.cos(z * 3.21) +
    0.021 * Math.sin(z * 1.3 - x * 3.1) +
    0.096 * Math.exp(-((r - 9.28) ** 2) / 0.39) +
    Math.max(0, Math.min(1, (r - 3) * 0.24)) * (0.105 + wave * 0.2) +
    Math.min(2, Math.max(0, r - 11) * 0.064)
  )
}
function snowfield(model: Model, size: number) {
  const axis = (i: number) => {
    const d = (i - (size - 1) / 2) * (290 / (size - 1))
    return d * (0.076 + 0.00094 * Math.abs(d))
  }
  for (let i = 0; i < size; i++)
    for (let j = 0; j < size; j++) {
      const x = axis(i),
        z = axis(j),
        step = 0.089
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
function alps(b: Model, count: number) {
  const rnd = random(208)
  for (let ring = 0; ring < 3; ring++) {
    const peaks: Vec[] = []
    const dist = 72 + ring * 19
    const phase = ring * 1.76
    for (let i = 0; i < count; i++) {
      const a = (i * turn) / count
      const ridge =
        0.64 * Math.abs(Math.sin(a * 9 + phase)) +
        0.37 * Math.abs(Math.sin(a * 23 + phase)) +
        0.052 * rnd() +
        0.078 * Math.sin(41 * a + phase) +
        0.045 * Math.sin(87 * a + phase)
      const height =
        4 + (1 - ridge * 0.77) * (dist * 0.161 + ring * 3.6) + 2.59 * Math.cos(5 * a + phase) + rnd() * 0.84
      peaks.push(polar(a, height, dist + 5 * rnd()))
    }
    let last = peaks
    for (let j = 0; j < 8; j++) {
      const next = last.map((p, i) => {
        const v = p.clone().multiplyScalar(0.953 - rnd() * 0.014)
        v.y = peaks[i].y - (j + 1) * (3.4 + ring * 0.43) - rnd() * 0.96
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

// Neighbouring firs have down-swept whorls, broken clusters of shoots
// and snow caught on the shoulders of individual branches.
function forestFir(b: Model, p: Vec, h: number, rnd: () => number) {
  const green = 0x164237
  const lean = (rnd() - 0.5) * 0.047 * h
  const breadth = (0.175 + 0.057 * rnd()) * h
  b.rod(p, p.clone().add(V(lean, h * 0.986, 0)), 0.019 * h, 0x322721, 0, 0.047, 6)
  const axis = V(),
    normal = V(),
    pos = V()
  const levels = 13
  for (let j = 0; j < levels; j++) {
    const fraction = j / levels
    const arms = Math.round(11 - 5 * fraction)
    const y = h * (0.21 + 0.77 * fraction)
    for (let k = 0; k < arms; k++) {
      const a = j * 2.39 + (turn * (k + rnd() * 0.61)) / arms
      const reach = breadth * (1 - 0.94 * fraction) * (0.71 + 0.37 * rnd())
      const snowy = rnd() > 0.24
      const drop = (0.37 + rnd() * 0.39) * reach
      const base = y + (rnd() - 0.5) * h * 0.063
      const sine = Math.sin(a),
        cosine = Math.cos(a)
      const width = 0.29 + 0.11 * rnd()
      const steps = 8
      for (let l = 0; l <= steps; l++) {
        const t = l / steps
        const span = reach * width * (1 - t * 0.94) * (l % 2 ? 0.57 : 1)
        axis.set(
          p.x + lean * fraction + reach * t * sine,
          p.y + base - drop * t * (1.6 - t * 0.64) + t ** 5 * reach * 0.085,
          p.z + reach * t * cosine,
        )
        const w = reach * (0.04 + 0.16 * (1 - t)) * (0.84 + rnd() * 0.34)
        for (const side of [-1, 0, 1]) {
          const wing = span * side * (0.73 + rnd() * 0.5)
          const d = side === 0 ? 0 : reach * (0.13 * (1 - t) + 0.024)
          pos.set(
            axis.x + cosine * wing + sine * d,
            axis.y + (side === 0 ? w : -w * (0.7 + rnd())),
            axis.z - sine * wing + cosine * d,
          )
          normal.set(0.32 * sine + side * cosine, 0.65, 0.32 * cosine - side * sine).normalize()
          const i = b.vertex(pos, normal, green, finish.spruce, 0.43 + 0.7 * t + 0.18 * rnd())
          if (l && side !== -1) b.quad(i - 4, i - 3, i, i - 1)
        }
      }
      if (snowy) {
        const length = reach * (0.58 + rnd() * 0.3)
        const offset = (0.03 + 0.1 * rnd()) * reach
        for (let l = 0; l <= 5; l++) {
          const u = l / 5
          const t = (offset + length * u) / reach
          const shoulder = 0.172 * reach * (1 - t) * (0.72 + rnd() * 0.54) * Math.sin(0.05 + 3.08 * u) ** 0.48
          const span = t * reach
          axis.set(
            p.x + lean * fraction + span * sine,
            p.y + base - drop * t * (1.6 - t * 0.64) + reach * (0.05 + 0.155 * (1 - t)),
            p.z + span * cosine,
          )
          for (const side of [-1, 0, 1]) {
            pos.copy(axis)
            pos.x += cosine * side * shoulder
            pos.z -= sine * side * shoulder
            pos.y += shoulder * (side === 0 ? 0.78 : -0.67)
            normal
              .set(sine * 0.33 + side * cosine, side === 0 ? 1 : 0.21, cosine * 0.33 - side * sine)
              .normalize()
            const i = b.vertex(pos, normal, 0xc6d8ed, frost, 0.6 + t * 0.35)
            if (l && side !== -1) b.quad(i - 4, i - 3, i, i - 1)
          }
        }
      }
    }
  }
}

function firLine(b: Model, p: Vec, height: number, lightness: number, near: boolean, rnd: () => number) {
  if (near) return forestFir(b, p, height, rnd)
  const sides = 8,
    tiers = 5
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
        if (j > 0 && rnd() < 0.37) b.tri(previousSnow!, snow, tip, 0x4f6990, mountain)
      }
      prev = v
      previousSnow = snow
    }
  }
}

function forest(b: Model, sparse: boolean) {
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
    firLine(b, p, 3.5 + 7.5 * rnd(), 0x0b1d31, !sparse, rnd)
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

function dormer(b: Model) {
  b.box(V(0, 0, 0), 1.06, 1.03, 0.8, 0x53342b)
  windowLight(b, 0, 0.06, 0.403, 0.57, 0.61, 0xffbc60)
  for (const sign of [-1, 1]) {
    b.box(V(sign * 0.33, 0.61, 0.04), 0.982, 0.144, 1.14, 0x3b2e29, 0, -sign * 0.71)
    b.box(V(sign * 0.33, 0.731, 0.04), 1.046, 0.155, 1.18, ice, frost, -sign * 0.71)
  }
}
function chalet(b: Model, wide = false, seed = 0) {
  const rnd = random(107 + seed * 1019)
  const base = [0x714a37, 0x865232, 0x503228, 0x4c3931, 0x693932][seed % 5]
  const masonry = [0x8a7467, 0x755340, 0x76696a, 0x85492c][seed % 4]
  b.box(V(0, 1.65, 0), 5.7, 3.5, 4.8, base)
  b.box(V(0, 0.86, 0), 5.82, 1.74, 4.84, masonry)
  b.box(V(0, 1.85, 0), 6.03, 0.19, 5, 0x211d29)
  b.box(V(), 6.12, 0.34, 5, ice, frost)
  // Layered sill, projecting log courses, stone plinth and exposed rafters.
  for (let j = 0; j < 9; j++) {
    const y = 2.013 + j * 0.159
    b.box(V(0, y, 2.408), 5.713, 0.138, 0.061, j % 3 ? base : 0x64402f)
    for (const side of [-1, 1]) {
      b.box(V(side * 2.705, y, 2.493), 0.188, 0.125, 0.213 + (j % 2) * 0.19, base)
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.91
    b.box(V(x, 1.865, 2.58), 0.118, 0.186, 0.56, 0x402514)
    b.rod(V(x, 1.45, 2.445), V(x, 1.818, 2.825), 0.062, 0x472b20, 0, 1, 4)
  }
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.89
    b.ball(
      V(x, 0.068, 2.8 + rnd() * 0.48),
      0.47 + rnd() * 0.26,
      ice,
      frost,
      0.16 + rnd() * 0.23,
      0.39 + rnd() * 0.51,
    )
  }
  if (seed % 3 === 1) b.group(V(-1.43, 4.69, 2.879), 0, () => dormer(b))
  if (seed % 3 === 2) {
    b.group(V(1.7, 4.36, 2.84), 0, () => dormer(b))
    b.group(V(-1.7, 4.36, 2.84), 0, () => dormer(b))
  }
  for (let j = 0; j < 13; j++) {
    b.box(V(0, 3.39 + j * 0.186, 0), 5.76 - j * 0.44, 0.193, 4.76, base)
  }
  for (const s of [-1, 1]) {
    b.box(V(s * 1.68, 4.45, 0), 4.58, 0.27, 5.93, 0x321d25, 0, -s * 0.72)
    b.box(V(s * 1.68, 4.69, 0), 4.67, 0.37, 6.06, ice, frost, -s * 0.72)
    // The lip of the roof carries an uneven snow crust and a few icicles.
    for (let j = 0; j < 26; j++) {
      const x = s * (0.03 + j * 0.133)
      const y = 6.107 - j * 0.117
      b.ball(
        V(x, y, 3.008),
        0.123 + rnd() * 0.062,
        ice,
        frost,
        0.067 + rnd() * 0.081,
        0.103 + rnd() * 0.068,
        0,
      )
      if (rnd() > 0.64)
        b.rod(V(x, y - 0.096, 3.07), V(x, y - 0.21 - rnd() * 0.34, 3.073), 0.025, 0xd1edff, frost, 0.04, 4)
    }
    for (let j = 0; j < 6; j++)
      b.box(V(s * 3.04, 3.07, 2.42 - j * 0.968), 0.167, 0.221, 0.82, 0x3b2722, 0, -s * 0.72)
    b.box(V(s * 2.76, 1.6, 2.43), 0.18, 3.39, 0.17, 0x391f22)
    for (let j = 0; j < 12; j++) {
      const x = s * (0.08 + j * 0.303),
        y = 5.731 - j * 0.266
      b.bulb(V(x, y, 2.985), 0.601, 0xff9931)
      b.box(V(x, y, 2.973), 0.071, 0.118, 0.096, 0xffdf8e, light)
    }
    for (let i = 0; i < 7; i++) {
      const x = 0.27 + i * 0.447
      b.box(V(s * x, 5.594 - x * 0.878, 2.7), 0.126, 0.156, 0.73, 0x593829, 0, -s * 0.72)
    }
    windowLight(b, s * 1.81, 1, 2.45, 0.85, 0.89, rnd() > 0.16 ? 0xffc467 : 0x594939)
    windowLight(b, s * 1.81, 2.67, 2.42, 0.81, 0.96, rnd() > 0.28 ? 0xffaa42 : 0x6c4e39)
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
  if (!wide) {
    // A sheltered doorway, with a short overhanging snow cap.
    b.box(V(0, 2.379, 2.988), 2.31, 0.21, 1.43, 0x432820, 0, 0, 0.235)
    b.box(V(0, 2.56, 3.02), 2.4, 0.226, 1.52, ice, frost, 0, 0.235)
    for (const side of [-1, 1]) {
      b.box(V(side * 0.891, 1.074, 3.357), 0.149, 2.15, 0.151, 0x48251c)
      b.rod(V(side * 0.891, 1.59, 3.359), V(side * 0.54, 2.103, 3.36), 0.064, 0x543729, 0, 1, 4)
    }
  }
  if (wide) {
    b.box(V(0, 2.08, 2.81), 5.83, 0.13, 1, 0x4c2a24)
    for (let i = -11; i <= 11; i++) b.box(V(i * 0.24, 2.411, 3.242), 0.083, 0.68, 0.087, 0x482921)
    b.box(V(0, 2.748, 3.242), 5.85, 0.151, 0.17, ice, frost)
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 0.96
      b.box(V(x, 2.043, 3.245), 0.18, 0.23, 0.305, 0x442315)
      b.bulb(V(x, 2.706, 3.36), 0.59, 0xff9c31)
    }
  }
}

function village(b: Model) {
  const rnd = random(474)
  for (let i = 0; i < 21; i++) {
    const a = (i * turn) / 21,
      p = polar(a, 0.35 + rnd() * 0.27, 22.9 + rnd() * 5.77)
    if (p.z < 0 && Math.abs(p.x) < 20) continue
    b.group(p, a + Math.PI, () => chalet(b, i % 3 === 0, i), 0, 0, 0.66 + 0.53 * rnd())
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
    b.group(V(x, bank(x, z) - 0.15, z), yaw, () => chalet(b, s > 0.9, Math.round(Math.abs(x * 3))), 0, 0, s)
  }
  b.group(V(10.4, 0.927, -25), -0.26, () => {
    b.box(V(0, 3.56, 0), 2.56, 7.12, 2.56, 0x806f68)
    b.rod(V(0, 7.086, 0), V(0, 7.614, 0), 2.12, 0x392a26, 0, 0.81, 4)
    b.rod(V(0, 7.215, 0), V(0, 7.776, 0), 2.14, ice, frost, 0.78, 4)
    for (let side = 0; side < 4; side++)
      b.group(V(), (side * turn) / 4, () => {
        for (let i = -2; i <= 2; i++)
          b.box(V(i * 0.48, 6.91, 1.42), 0.121, 0.345, 0.297, 0x583721, 0, 0.0, -0.21)
        b.box(V(0, 5.401, 1.47), 2.963, 0.13, 0.195, ice, frost)
        for (const x of [-0.95, 0.95]) b.box(V(x, 6.136, 1.313), 0.152, 1.25, 0.164, 0x4c342b)
      })
    b.rod(V(0, 7.12, 0), V(0, 11.21, 0), 2.1, 0x1f365b, 0, 0.02, 4)
    for (let i = 0; i < 4; i++) {
      const at = polar((turn * i) / 4, 7.19, 2.1)
      b.rod(at, V(0, 11.32, 0), 0.052, 0x635144, finish.bronze, 0.27)
    }
    b.rod(V(0, 7.31, 0), V(0, 11.29, 0), 2.11, 0x94a7bf, frost, 0.01, 4)
    for (let i = 0; i < 4; i++) {
      b.group(V(), (i * Math.PI) / 2, () => {
        windowLight(b, 0, 4.43, 1.292, 0.49, 1.02, 0xffca77)
        b.ball(V(0, 6.14, 1.29), 0.55, 0xffe2a0, light, 0.55, 0.07)
        b.bulb(V(0, 6.14, 1.4), 2.05, 0xffa237, 1)
        for (let j = 0; j < 12; j++) {
          const theta = (turn * j) / 12
          b.box(
            V(0.455 * Math.sin(theta), 6.14 + 0.455 * Math.cos(theta), 1.377),
            j % 3 ? 0.029 : 0.044,
            j % 3 ? 0.058 : 0.089,
            0.018,
            0x462715,
            0,
            -theta,
          )
        }
        for (const x of [-1.16, 1.16]) b.box(V(x, 3.5, 1.29), 0.18, 7, 0.18, 0x4b3330)
        for (const y of [2.4, 5.3, 6.96]) {
          b.box(V(0, y, 1.3), 2.79, 0.16, 0.26, 0x3b2b2e)
          b.box(V(0, y + 0.1, 1.33), 2.82, 0.088, 0.3, ice, frost)
        }
      })
    }
    b.rod(V(0, 11.2, 0), V(0, 11.91, 0), 0.05, gold, gilt)
    b.bulb(V(0, 11.9, 0), 1.36, gold, 2)
  })
}

export function towerClock(scene: Scene, material: Material) {
  const tower = new Group()
  tower.position.set(10.4, 0.927, -25)
  tower.rotation.y = -0.26
  scene.add(tower)
  const faces = Array.from({ length: 4 }, (_, i) => {
    const face = new Group()
    tower.add(face)
    face.rotation.y = (turn * i) / 4
    const hands = [0.315, 0.431].map((length, j) => {
      const model = new Model()
      model.box(V(0, length * 0.4, 0), j ? 0.043 : 0.066, length, 0.023, 0x1b1420)
      model.ball(V(), 0.049, 0x302126)
      const hand = model.mesh(material)
      hand.position.set(0, 6.14, 1.387 + j * 0.026)
      face.add(hand)
      return hand
    })
    return hands
  })
  return (date: Date) => {
    const minutes = (date.getMinutes() + date.getSeconds() / 60) / 60
    for (const [short, long] of faces) {
      short.rotation.z = (-turn * (date.getHours() + minutes)) / 12
      long.rotation.z = -turn * minutes
    }
  }
}

function drifts(b: Model) {
  const rnd = random(606)
  for (let i = 0; i < 86; i++) {
    const at = polar(i * 2.399, 0, 8.94 + 0.68 * rnd())
    at.y = bank(at.x, at.z) - 0.086
    snowMound(b, at, V(0.47 + 0.69 * rnd(), 0.139 + 0.235 * rnd(), 0.48 + 0.71 * rnd()), i, 6)
  }
  for (const [x, z] of [
    [-5.86, 1.7],
    [6.7, -1.4],
    [4.63, 1.52],
  ]) {
    for (let i = 0; i < 12; i++) {
      const at = polar(i * 2.4, 0, 0.19 + rnd() * 0.61).add(V(x, 0, z))
      at.y = bank(at.x, at.z) - 0.05
      snowMound(b, at, V(0.21 + rnd() * 0.37, 0.072 + rnd() * 0.135, 0.21 + rnd() * 0.31), i, 6)
    }
  }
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

export function landscape(b: Model, sparse = false) {
  snowfield(b, sparse ? 131 : 291)
  drifts(b)
  alps(b, sparse ? 267 : 795)
  forest(b, sparse)
  village(b)
  fence(b)
  // Matching pools of lamplight, with no decoy parcels beneath the branches.
  for (const angle of [0.95, -0.91, 2.5, -2.46, 0.14, -0.31]) {
    lantern(b, polar(angle, 0, 3.18), Math.abs(angle) < 0.4 ? 0.78 : 1.09)
  }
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
