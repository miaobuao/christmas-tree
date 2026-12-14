import { ExtrudeGeometry, Shape } from 'three'
import type { Ornament } from '../model'
import { Model, V, polar, turn, finish, random, type Vec } from './geometry'
const { gilt, glass, light } = finish
const gold = 0xffbc55

export function star(b: Model, outer: number, inner: number, depth: number) {
  const outline = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? inner : outer
    return V(Math.sin((i * turn) / 10) * r, Math.cos((i * turn) / 10) * r, 0)
  })
  for (const side of [1, -1]) {
    const center = V(0, 0, depth * side)
    for (let i = 0; i < 10; i++) {
      const a = outline[i],
        c = outline[(i + 1) % 10]
      b.tri(a, c, center, i % 2 ? 0xffbd42 : 0xffed91, i % 2 ? gilt : light)
      b.rod(a, c, outer * 0.033, 0xffeda6, light, 1, 6)
      b.rod(
        a
          .clone()
          .multiplyScalar(0.72)
          .add(V(0, 0, depth * side * 0.33)),
        c
          .clone()
          .multiplyScalar(0.72)
          .add(V(0, 0, depth * side * 0.33)),
        outer * 0.013,
        0xfff9cf,
        light,
        1,
        5,
      )
      if (i % 2 === 0) b.bulb(a, outer * 0.76, 0xffc162)
    }
  }
}

export function bow(b: Model, w: number, color: number) {
  const shine = color === gold ? gilt : 0
  for (const sign of [1, -1]) {
    // Closed, tapered satin loops, with a second edge catching the light.
    const loop = new Shape()
    loop.moveTo(0, 0.01)
    loop.bezierCurveTo(0.3, 0.28, 0.8, 0.54, 0.79, 0.19)
    loop.bezierCurveTo(0.78, -0.13, 0.34, -0.06, 0, 0.02)
    loop.lineTo(0.036, 0.068)
    loop.bezierCurveTo(0.5, 0.011, 0.72, 0.01, 0.72, 0.202)
    loop.bezierCurveTo(0.7, 0.361, 0.34, 0.195, 0, 0.01)
    const geo = new ExtrudeGeometry(loop, { depth: 0.26, bevelEnabled: false, curveSegments: 7 })
    b.part(geo, V(0, 0, -w * 0.12), V(w * sign, w, w), color, shine)
    b.box(V(sign * w * 0.26, -w * 0.165, 0), w * 0.23, w * 0.65, w * 0.047, color, shine, sign * 0.66, 0.3)
    b.box(
      V(sign * w * 0.19, -w * 0.2, 0.06 * w),
      w * 0.018,
      w * 0.53,
      w * 0.022,
      0xffbb48,
      gilt,
      sign * 0.66,
      0.3,
    )
  }
  b.ball(V(), 0.17 * w, color, shine, w * 0.148, 0.165 * w)
}

export function present(b: Model, w: number, h: number, d: number, paper: number, ribbon = gold) {
  const wrap = ribbon === gold ? gilt : 0
  b.box(V(), w, h, d, paper)
  b.box(V(0, h * 0.4, 0), w * 1.055, h * 0.22, d * 1.05, paper)
  b.box(V(0, h * 0.28, 0), w * 1.007, h * 0.015, d * 1.008, 0x492519)
  b.box(V(), w * 1.06, h * 1.04, d * 0.155, ribbon, wrap)
  b.box(V(), w * 0.155, h * 1.046, d * 1.06, ribbon, wrap)
  for (const sign of [-1, 1]) {
    b.box(V(sign * w * 0.438, 0, 0), w * 0.008, h * 1.01, d * 1.01, 0xe5b968, gilt)
    b.box(V(0, sign * h * 0.436, 0), w * 1.02, h * 0.012, d * 1.015, 0xe4ae56, gilt)
  }
  b.group(V(0, h * 0.553, 0), 0, () => bow(b, w * 0.555, ribbon), -0.33)
}

function envelope(b: Model) {
  b.box(V(), 0.85, 0.541, 0.057, 0xffebb7)
  for (const sign of [-1, 1]) {
    b.box(V(0.392 * sign, 0, 0.031), 0.012, 0.494, 0.007, 0xba8140, gilt)
    b.box(V(0, 0.238 * sign, 0.031), 0.79, 0.009, 0.007, 0xba8140, gilt)
    b.rod(V(0.41 * sign, 0.26, 0.039), V(0.0, -0.063, 0.043), 0.013, 0xbe8a41, gilt)
    b.rod(V(0.41 * sign, -0.26, 0.036), V(0.105 * sign, -0.013, 0.035), 0.007, 0xbd864a)
  }
  b.ball(V(0, -0.043, 0.066), 0.109, 0x9d0322, glass, 0.106, 0.03, 2)
  b.ring(V(0, -0.043, 0.092), 0.076, 0xf9bc62)
  b.group(V(0, -0.043, 0.097), 0, () => star(b, 0.055, 0.027, 0.011))
}

// The mount is a separate surface, just in front of the enamel, for the
// circular photo print or a wax-sealed miniature letter.
export function pendantModel(b: Model, shape: Ornament, letter: boolean) {
  const ice = 0xc7f5ff
  const sphere = shape === 'ball'
  const radius = sphere ? 0.27 : 0.225
  const z = sphere ? 0.342 : 0.132
  const edge = shape === 'snow' ? ice : gold
  if (sphere) {
    b.ball(V(), 0.432, 0xd30725, glass, 0.432, 0.342, 2)
    b.rod(V(0, 0.401, 0), V(0, 0.486, 0), 0.098, gold, gilt, 0.8, 12)
    b.ring(V(0, 0.503, 0), 0.046, gold)
    for (let i = 0; i < 16; i++) {
      const angle = (turn * i) / 16
      b.ball(V(Math.sin(angle) * 0.348, Math.cos(angle) * 0.348, 0.205), 0.019, 0xffde7e, gilt)
    }
  } else if (shape === 'star') {
    star(b, 0.506, 0.297, 0.106)
  } else {
    for (let i = 0; i < 6; i++)
      b.group(
        V(),
        0,
        () => {
          b.rod(V(0, 0.197, 0), V(0, 0.5, 0), 0.03, ice, glass, 0.66, 6)
          for (const sign of [-1, 1]) {
            b.rod(V(0, 0.329, 0), V(0.109 * sign, 0.424, 0), 0.021, 0xf4fcff, gilt, 1, 6)
            b.rod(V(0, 0.236, 0), V(0.14 * sign, 0.302, 0), 0.021, ice, glass, 1, 6)
            b.ball(V(0.14 * sign, 0.302, 0), 0.023, gold, gilt)
          }
          b.ball(V(0, 0.45, 0), 0.036, ice, glass, 0.065, 0.036, 0)
          b.rod(V(0, 0.246, 0.03), V(0, 0.489, 0.026), 0.006, 0xe4ffff, light)
        },
        0,
        (turn * i) / 6,
      )
  }
  b.ball(V(0, 0, z - 0.066), radius + 0.021, sphere ? 0x94021d : 0x153967, glass, radius + 0.021, 0.065, 2)
  b.ring(V(0, 0, z - 0.008), radius + 0.018, edge)
  if (letter) b.group(V(0, 0, z + 0.012), 0, () => envelope(b), 0, 0, 0.4)
  return { radius, z: z + 0.003 }
}

export function frame(b: Model) {
  b.box(V(0, -0.035, 0), 0.747, 0.907, 0.052, 0xffefcf)
  b.box(V(0, 0.041, 0.032), 0.666, 0.666, 0.022, 0x6a4730)
  b.box(V(0, 0.417, 0.013), 0.075, 0.157, 0.116, 0xc8893e, gilt, 0.05)
  b.box(V(0, 0.432, 0.077), 0.084, 0.018, 0.02, 0x633212)
  b.ball(V(0, 0.432, 0.092), 0.018, 0xffdb9b, gilt)
}

export function trinket(b: Model, kind: 'message' | 'gift' | 'photo', ruby = false) {
  if (kind === 'message') envelope(b)
  if (kind === 'gift') present(b, 0.626, 0.542, 0.536, ruby ? 0xb60b20 : 0xeead43, ruby ? gold : 0xaf112c)
  if (kind === 'photo') frame(b)
}

// Rounded, wind-packed snow. Perturb unit directions instead of longitude
// so neither the poles nor the closing seam split when the silhouette changes.
export function snowMound(b: Model, at: Vec, radii: Vec, seed: number, steps = 16) {
  const slices = steps * 2
  for (let i = 0; i <= steps; i++) {
    const lat = (i / steps - 0.5) * Math.PI
    for (let j = 0; j <= slices; j++) {
      const n = polar((j * turn) / slices, Math.sin(lat), Math.cos(lat))
      const { x, y, z } = n
      const broad =
        0.031 * Math.sin(4 * x + seed) * Math.cos(7 * y + 2 * z) + 0.019 * Math.sin(8 * z - 3 * x + seed)
      const speckle = 0.012 * Math.cos(x * 21 + y * 13 + seed) * Math.sin(23 * z - 17 * x)
      const p = n
        .clone()
        .multiply(radii)
        .multiplyScalar(1 + broad + speckle)
      p.y = Math.max(-radii.y * 0.9, p.y)
      p.add(at)
      n.x += 0.079 * Math.sin(15 * z + 9 * y + seed)
      n.z += 0.068 * Math.cos(17 * x + y * 8)
      const v = b.localVertex(p, n.normalize(), 0xf9fcff, finish.frost, 0.93 + 0.065 * y + speckle)
      if (i && j) b.quad(v - slices - 2, v - slices - 1, v, v - 1)
    }
  }
}

function wool(b: Model, red: number) {
  const stripe = 0xe3b976
  // The knitted loop crosses itself on the left shoulder.
  for (let i = 0; i <= 66; i++) {
    const a = (turn * i) / 66
    const y = 0.986 + 0.033 * Math.cos(a - 0.4) + 0.018 * Math.sin(3 * a)
    for (let j = 0; j <= 12; j++) {
      const t = (j * turn) / 12
      const r = 0.399 + 0.082 * Math.cos(t) + 0.011 * Math.sin(6 * a + t * 2)
      const p = polar(a, y + 0.126 * Math.sin(t), r)
      const n = polar(a, Math.sin(t), Math.cos(t))
      const k = b.localVertex(p, n, j === 2 ? 0xbca06c : red, 0, 0.91 + 0.08 * Math.sin(a * 16))
      if (i && j) b.quad(k - 14, k - 13, k, k - 1)
    }
  }
  for (let layer = 0; layer < 2; layer++) {
    const tail = (t: number, d: number) => {
      const x = -0.143 - 0.119 * Math.sin(t * 2.7 + layer * 0.68) + 0.105 * d - layer * 0.076
      const y = 1.06 - t * (layer ? 0.515 : 0.689) + d * 0.019
      const z =
        Math.sqrt(Math.max(0.158, 0.636 ** 2 - (y - 0.527) ** 2 - x * x)) +
        0.052 +
        0.018 * Math.sin(7 * d + t) -
        0.032 * layer
      return V(x, y, z)
    }
    for (let i = 0; i <= 32; i++) {
      for (let j = 0; j <= 8; j++) {
        const d = j / 4 - 1
        const k = b.localVertex(
          tail(i / 32, d),
          V(0.19 * Math.cos(6 * d), 0.67 - i * 0.038, 1).normalize(),
          [24, 25, 28, 30].includes(i) ? stripe : red,
          0,
          0.87 + 0.096 * Math.sin(j * 1.5),
        )
        if (i && j) b.quad(k - 10, k - 9, k, k - 1)
      }
    }
    for (let i = 0; i < 12; i++) {
      const p = tail(1, i / 5.5 - 1)
      b.rod(
        p,
        p.clone().add(V(0.017 * Math.sin(i * 7), -0.066 - 0.02 * Math.cos(i * 3), 0.01)),
        0.008,
        red,
        0,
        0.65,
        4,
      )
    }
  }
}

export function snowman(b: Model) {
  const white = 0xfafaff,
    red = 0xc51630
  const snow = finish.frost
  snowMound(b, V(0, 0.52, 0), V(0.639, 0.624, 0.61), 1, 36)
  snowMound(b, V(0, 1.273, 0), V(0.463, 0.45, 0.45), 52, 26)
  const rnd = random(71)
  for (let i = 0; i < 17; i++) {
    const at = polar(i * 2.39, 0.076, 0.36 + rnd() * 0.27)
    snowMound(b, at, V(0.23, 0.13, 0.21).multiplyScalar(0.58 + rnd() * 0.67), i, 7)
  }
  for (const s of [-1, 1]) {
    b.ball(V(s * 0.158, 1.332, 0.411), 0.046, 0x160f14, glass)
    const a = V(s * 0.503, 0.742, 0),
      end = V(s * 0.996, 1.114, 0.1)
    const elbow = a
      .clone()
      .lerp(end, 0.6)
      .add(V(0, -0.021 * s, 0.018))
    b.rod(a, elbow, 0.047, 0x503226, 0, 0.85)
    b.rod(elbow, end, 0.039, 0x47281e, 0, 0.48)
    for (let j = 0; j < 4; j++) {
      const twig = elbow.clone().lerp(end, 0.15 + 0.22 * j)
      b.rod(
        twig,
        twig.clone().add(V(s * (0.067 + rnd() * 0.067), 0.137 * (j % 2 ? -0.15 : 1), rnd() * 0.104)),
        0.015,
        0x482922,
        0,
        0.28,
        4,
      )
    }
    b.rod(V(s * 0.81, 0.988, 0.057), V(s * 1.062, 1.013, 0.102), 0.028, 0x5b3832, 0, 0.63)
    b.rod(V(s * 0.887, 1.038, 0.09), V(s * 0.87, 1.18, 0.16), 0.025, 0x533027)
  }
  b.rod(V(0, 1.266, 0.437), V(0.048, 1.24, 0.8), 0.078, 0xff6f14, 0, 0.075, 12)
  for (let i = -2; i <= 2; i++) b.ball(V(i * 0.061, 1.107 + i * i * 0.014, 0.426), 0.019, 0x311e1e)
  for (let i = 0; i < 3; i++)
    b.ball(V(0, 0.79 - i * 0.231, 0.57 + (i === 1 ? 0.024 : 0)), 0.05, 0x282126, glass)
  b.group(
    V(0, 1.563, 0),
    0,
    () => {
      b.rod(V(0, 0, 0), V(0, 0.068, 0), 0.517, 0x142039, 0, 1, 26)
      b.rod(V(0, 0.037, 0), V(0, 0.47, 0), 0.304, 0x142037, 0, 1.1, 25)
      b.rod(V(0, 0.07, 0), V(0, 0.18, 0), 0.317, red, 0, 1.03, 24)
      b.ball(V(0, 0.481, 0), 0.34, white, snow, 0.065, 0.341)
      b.ball(V(-0.17, 0.15, 0.265), 0.068, gold, gilt)
    },
    0,
    -0.134,
  )
  wool(b, red)
}

export function lantern(b: Model, p: Vec, scale: number) {
  b.group(
    p,
    0,
    () => {
      const bronze = 0x664129
      b.rod(V(), V(0, 0.12, 0), 0.33, bronze, finish.bronze, 0.92, 6)
      b.rod(V(0, 0.11, 0), V(0, 0.773, 0), 0.233, 0xffdb81, finish.lantern, 1.13, 6)
      for (let i = 0; i < 6; i++) {
        const a = (i * turn) / 6
        b.rod(polar(a, 0.11, 0.246), polar(a, 0.787, 0.29), 0.027, bronze, finish.bronze)
      }
      for (const y of [0.074, 0.118, 0.745, 0.803]) {
        const radius = y > 0.5 ? 0.318 : 0.304
        b.rod(V(0, y, 0), V(0, y + 0.017, 0), radius, 0xb37f42, finish.bronze, 0.97, 6)
      }
      b.rod(V(0, 0.77, 0), V(0, 0.832, 0), 0.36, bronze, finish.bronze, 0.94, 6)
      b.rod(V(0, 0.823, 0), V(0, 1.045, 0), 0.31, bronze, finish.bronze, 0.2, 6)
      b.rod(V(0, 0.851, 0), V(0, 1.064, 0), 0.304, 0xd8eaff, finish.frost, 0.25, 6)
      b.ball(V(0, 1.096, 0), 0.083, gold, gilt)
      b.ring(V(0, 1.263, 0), 0.13, bronze)
      for (let i = 0; i < 6; i++) {
        const a = (turn * i) / 6
        b.ball(polar(a, 0.79, 0.333), 0.017, 0xc19350, gilt)
        b.ball(polar(a, 0.068, 0.324), 0.021, 0xb68740, gilt)
        b.rod(polar(a, 0.62, 0.28), polar(a + 0.425, 0.76, 0.25), 0.011, bronze, finish.bronze, 0.92, 5)
        b.rod(polar(a, 0.62, 0.28), polar(a - 0.425, 0.76, 0.25), 0.011, bronze, finish.bronze, 0.92, 5)
      }
      b.bulb(V(0, 0.48, 0), 2.91 * scale, 0xff932f, 1)
    },
    0,
    0,
    scale,
  )
}
