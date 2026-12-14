import { ExtrudeGeometry, LatheGeometry, Shape, Vector2 } from 'three'
import type { Charm } from '../model'
import { Model, V, finish, polar, turn, type Vec } from './geometry'
import { bow, star } from './trinkets'

const { gilt, glass, frost } = finish
const gold = 0xf5b344,
  cream = 0xffefd4,
  red = 0xc30923,
  green = 0x09614a,
  ink = 0x20142a
const signs = [-1, 1]
function bead(b: Model, p: Vec, r: number, color = gold) {
  b.ball(p, r, color, color === gold ? gilt : glass, r, r, 2)
}
function face(b: Model, y: number, z: number, d: number) {
  for (const s of signs) {
    bead(b, V(s * d, y, z), 0.025, ink)
    b.ball(V(s * d - 0.007, y + 0.009, z + 0.023), 0.007, 0xffffff, finish.light)
  }
}
function piping(b: Model, points: Vec[], r = 0.012, color = cream, style: number = 0) {
  b.wire(points, r, color, style, Math.max(9, points.length * 3), 7)
}
function puff(b: Model, p: Vec, w: number, h: number, d: number, color = cream) {
  b.ball(p, w, color, frost, h, d, 2)
}
function trim(b: Model, c: Vec, r: number, w: number) {
  for (let i = 0; i < 16; i++) puff(b, c.clone().add(polar((i * turn) / 16, 0, r)), w, w, w)
}
function ribbon(b: Model, p: Vec, scale: number, color = red) {
  b.group(p, 0, () => bow(b, scale, color), -0.13, -0.09)
  bead(b, p.clone().add(V(0, 0, 0.035)), scale * 0.105)
}
function rosette(b: Model, p: Vec, r: number) {
  b.group(p, 0, () => star(b, r, r * 0.47, r * 0.24))
}

// Red sugar spirals follow the tangent through the entire bend. Each band
// is a strip on the tube itself, including along the inside of the hook.
function candy(b: Model) {
  b.group(
    V(0.005, 0, 0),
    0,
    () => {
      const bend = 0.154,
        radius = 0.067,
        straight = 0.724
      const length = straight + Math.PI * bend + 0.079
      const segments = 104,
        sides = 28
      for (let i = 0; i <= segments; i++) {
        const distance = (i * length) / segments
        const t = Math.min(Math.PI, Math.max(0, (distance - straight) / bend))
        const center = V(
          -bend * Math.cos(t),
          -0.435 +
            Math.min(straight, distance) +
            bend * Math.sin(t) -
            Math.max(0, distance - straight - Math.PI * bend),
          0,
        )
        if (!i || i === segments) puff(b, center, radius, radius, radius)
        for (let j = 0; j < sides; j++) {
          const a = (j / sides + distance * 3.6) * turn
          const n = V(Math.cos(t) * Math.cos(a), -Math.sin(t) * Math.cos(a), Math.sin(a))
          const k = j % (sides / 2)
          const index = b.localVertex(
            center.clone().addScaledVector(n, radius),
            n,
            k < 5 || k === 7 ? 0xe40924 : 0xfff6e4,
          )
          if (i) {
            const next = index + (j === sides - 1 ? 1 - sides : 1)
            b.quad(index - sides, next - sides, next, index)
          }
        }
      }
      ribbon(b, V(-bend, 0.085, 0.09), 0.207, gold)
      for (const s of signs) bead(b, V(-bend + s * 0.038, 0.055, 0.133), 0.03, red)
    },
    0,
    -0.36,
  )
}
function ginger(b: Model) {
  const cookie = 0xbc5420
  const outline = new Shape()
  outline.moveTo(-0.113, 0.153)
  outline.bezierCurveTo(-0.177, 0.14, -0.34, 0.21, -0.395, 0.127)
  outline.bezierCurveTo(-0.469, 0.012, -0.29, -0.055, -0.174, -0.044)
  outline.lineTo(-0.164, -0.138)
  outline.bezierCurveTo(-0.22, -0.258, -0.388, -0.384, -0.23, -0.454)
  outline.bezierCurveTo(-0.088, -0.504, -0.071, -0.312, 0, -0.269)
  outline.bezierCurveTo(0.071, -0.312, 0.088, -0.504, 0.23, -0.454)
  outline.bezierCurveTo(0.388, -0.384, 0.22, -0.258, 0.164, -0.138)
  outline.lineTo(0.174, -0.044)
  outline.bezierCurveTo(0.29, -0.055, 0.469, 0.012, 0.395, 0.127)
  outline.bezierCurveTo(0.34, 0.21, 0.177, 0.14, 0.113, 0.153)
  outline.closePath()
  const shape = new ExtrudeGeometry(outline, {
    depth: 0.092,
    bevelThickness: 0.027,
    bevelSize: 0.019,
    bevelSegments: 3,
    curveSegments: 10,
  })
  b.part(shape, V(0, 0, -0.046), V(1, 1, 1), cookie)
  b.ball(V(0, 0.29, 0), 0.227, cookie, 0, 0.222, 0.094, 2)
  face(b, 0.314, 0.088, 0.082)
  piping(b, [V(-0.085, 0.25, 0.092), V(0, 0.204, 0.096), V(0.085, 0.25, 0.092)], 0.014)
  for (const s of signs) {
    bead(b, V(0.13 * s, 0.255, 0.077), 0.028, 0xff5864)
    for (const [x, y, dx, dy] of [
      [0.287, 0.071, 0.02, 0.083],
      [0.173, -0.307, 0.084, -0.046],
    ]) {
      piping(
        b,
        Array.from({ length: 7 }, (_, i) => {
          const f = i / 3 - 1,
            wave = i % 2 ? 0.014 : -0.014
          return V(s * (x + dx * f + (dx < 0.04 ? wave : 0)), y + dy * f + (dx > 0.04 ? wave : 0), 0.079)
        }),
        0.015,
      )
    }
  }
  ribbon(b, V(0, 0.092, 0.108), 0.158, red)
  for (const [i, c] of [green, red, green].entries()) bead(b, V(0, 0.013 - i * 0.094, 0.092), 0.033, c)
}
function deer(b: Model) {
  for (const s of signs) {
    const point = (x: number, y: number) => V(s * x, y, -0.046)
    const wood = 0x844017
    piping(
      b,
      [point(0.114, 0.107), point(0.216, 0.234), point(0.225, 0.357), point(0.252, 0.467)],
      0.034,
      wood,
    )
    bead(b, point(0.252, 0.468), 0.034, gold)
    for (const [x, y, a, c] of [
      [0.221, 0.3, 0.354, 0.434],
      [0.207, 0.219, 0.38, 0.324],
      [0.235, 0.402, 0.155, 0.476],
    ]) {
      piping(b, [point(x, y), point((x + a) * 0.5, (y + c) * 0.5 - 0.025), point(a, c)], 0.025, wood)
      bead(b, point(a, c), 0.024, gold)
    }
    b.group(
      V(0.298 * s, 0.064, 0),
      0,
      () => {
        b.ball(V(), 0.158, 0xb8632a, 0, 0.076, 0.064, 2)
        b.ball(V(0, 0, 0.04), 0.102, 0xffb295, 0, 0.045, 0.03, 2)
      },
      0,
      s * 0.57,
    )
  }
  b.ball(V(0, -0.101, 0), 0.31, 0xc17238, 0, 0.325, 0.225, 2)
  for (const s of signs) puff(b, V(s * 0.085, -0.24, 0.165), 0.12, 0.117, 0.057)
  face(b, -0.066, 0.208, 0.11)
  bead(b, V(0, -0.205, 0.258), 0.092, 0xef1024)
  b.ball(V(0, -0.38, 0), 0.211, green, 0, 0.056, 0.118, 2)
  bead(b, V(0, -0.431, 0.093), 0.062)
}
function cap(b: Model) {
  // Rings of a bent cone follow the folded tip of the felt.
  const rows = [
    [0, -0.237, 0.354, 0.26],
    [0, -0.13, 0.34, 0.235],
    [-0.026, 0.068, 0.277, 0.193],
    [0.023, 0.239, 0.221, 0.149],
    [0.157, 0.316, 0.136, 0.098],
    [0.294, 0.259, 0.093, 0.087],
    [0.375, 0.072, 0.031, 0.038],
  ]
  for (let i = 0; i < rows.length; i++) {
    const [x, y, w, d] = rows[i],
      a = i < 3 ? 0 : (i - 2) * 0.655
    for (let j = 0; j < 24; j++) {
      const t = (j * turn) / 24,
        n = V(Math.cos(t) * Math.cos(a), -Math.cos(t) * Math.sin(a), Math.sin(t))
      const p = V(x + n.x * w, y + n.y * w, n.z * d)
      const k = b.localVertex(p, n, red, 0, 1 - 0.032 * Math.cos(6 * t))
      if (i) {
        const next = k + (j === 23 ? -23 : 1)
        b.quad(k - 24, next - 24, next, k)
      }
    }
  }
  puff(b, V(0, -0.254, 0), 0.395, 0.105, 0.298)
  for (let i = 0; i < 22; i++)
    puff(
      b,
      V(0.332 * Math.cos((i * turn) / 22), -0.258, 0.236 * Math.sin((i * turn) / 22)),
      0.081,
      0.102,
      0.081,
    )
  puff(b, V(0.378, 0.034, 0), 0.119, 0.117, 0.115)
  rosette(b, V(-0.093, -0.047, 0.236), 0.095)
}
function santa(b: Model) {
  puff(b, V(0, -0.192, 0), 0.309, 0.303, 0.228)
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.35
    puff(b, V(0.236 * Math.sin(a), -0.168 - 0.236 * Math.cos(a), 0.112), 0.091, 0.095, 0.095)
  }
  b.ball(V(0, 0.005, 0.065), 0.263, 0xf4a577, 0, 0.228, 0.193, 2)
  b.group(V(0, 0.334, 0.04), 0, () => cap(b), 0, 0.09, 0.78)
  face(b, 0.026, 0.25, 0.089)
  for (const s of signs) {
    puff(b, V(s * 0.106, -0.132, 0.248), 0.141, 0.062, 0.066)
    puff(b, V(s * 0.102, 0.084, 0.235), 0.056, 0.014, 0.018)
  }
  b.ball(V(0, -0.063, 0.277), 0.072, 0xff9066, 0, 0.052, 0.061, 2)
  ribbon(b, V(0, -0.325, 0.218), 0.132, green)
}
function stocking(b: Model) {
  b.group(
    V(0.016, 0, 0),
    0,
    () => {
      b.rod(V(-0.089, -0.229, 0), V(-0.089, 0.299, 0), 0.174, red, 0, 1.07, 24)
      b.ball(V(0.017, -0.277, 0), 0.283, red, 0, 0.181, 0.177, 2)
      puff(b, V(0.265, -0.29, 0), 0.14, 0.161, 0.172)
      puff(b, V(-0.169, -0.296, 0), 0.125, 0.146, 0.157)
      b.rod(V(-0.091, 0.241, 0), V(-0.091, 0.411, 0), 0.216, cream, frost, 1, 24)
      trim(b, V(-0.09, 0.252, 0), 0.17, 0.049)
      rosette(b, V(-0.086, 0.05, 0.196), 0.115)
      for (const y of [-0.08, -0.127]) b.ring(V(-0.09, y, 0), 0.177, gold, true)
      b.ring(V(-0.23, 0.438, 0), 0.068, gold)
    },
    0,
    -0.26,
  )
}
function bell(b: Model) {
  const points = [
    [0.016, 0.334],
    [0.132, 0.32],
    [0.23, 0.242],
    [0.27, 0.117],
    [0.282, -0.095],
    [0.32, -0.21],
    [0.406, -0.273],
    [0.414, -0.306],
    [0.389, -0.338],
    [0.361, -0.305],
    [0.297, -0.24],
    [0.021, 0.25],
  ]
  b.part(
    new LatheGeometry(
      points.map(([x, y]) => new Vector2(x, y)),
      40,
    ),
    V(),
    V(1, 1, 1),
    gold,
    gilt,
  )
  bead(b, V(0, -0.357, 0), 0.11)
  for (const [r, y] of [
    [0.286, -0.107],
    [0.387, -0.288],
    [0.241, 0.181],
  ])
    b.ring(V(0, y, 0), r, 0xffdf88, true)
  b.rod(V(0, -0.045, 0), V(0, 0.066, 0), 0.286, red, 0, 0.986, 36)
  for (let i = 0; i < 8; i++)
    b.group(polar((i * turn) / 8, 0.012, 0.286), (i * turn) / 8, () => rosette(b, V(), 0.046))
  b.ring(V(0, 0.394, 0), 0.084, gold)
  ribbon(b, V(0, 0.333, 0.14), 0.29)
}
function snowman(b: Model) {
  puff(b, V(0, -0.195, 0), 0.295, 0.284, 0.259)
  puff(b, V(0, 0.154, 0), 0.216, 0.204, 0.191)
  for (const [i, c] of [gold, ink, ink].entries())
    bead(b, V(0, -0.109 - i * 0.108, 0.253 - (i === 2 ? 0.025 : 0)), 0.027, c)
  b.rod(V(0, 0.28, 0), V(0, 0.313, 0), 0.273, ink, 0, 1, 24)
  b.rod(V(0, 0.297, 0), V(0, 0.494, 0), 0.173, ink, 0, 0.92, 24)
  b.rod(V(0, 0.303, 0), V(0, 0.368, 0), 0.175, red, 0, 1, 24)
  face(b, 0.159, 0.178, 0.071)
  b.rod(V(0, 0.094, 0.174), V(0.114, 0.085, 0.344), 0.04, 0xff7711, 0, 0.08, 14)
  b.ball(V(0, 0.006, 0), 0.235, red, 0, 0.063, 0.22, 2)
  b.box(V(-0.105, -0.123, 0.244), 0.103, 0.297, 0.042, red, 0, -0.197)
  for (let i = 0; i < 2; i++)
    b.box(V(-0.129, -0.206 - i * 0.033, 0.27), 0.104, 0.014, 0.01, gold, gilt, -0.197)
  for (const s of signs) b.rod(V(0.22 * s, -0.171, 0), V(0.407 * s, -0.044, 0), 0.021, 0x82431d, 0, 0.65)
}
function mitten(b: Model) {
  b.group(
    V(-0.034, 0, 0),
    0,
    () => {
      b.ball(V(0, 0.052, 0), 0.266, green, 0, 0.367, 0.153, 2)
      b.ball(V(0, -0.166, 0), 0.221, green, 0, 0.19, 0.134, 2)
      b.group(V(0.254, -0.028, 0.015), 0, () => b.ball(V(), 0.099, green, 0, 0.193, 0.093, 2), 0, -0.58)
      puff(b, V(0, -0.321, 0), 0.245, 0.111, 0.157)
      for (let i = 0; i < 6; i++) {
        const a = (turn * i) / 6
        const p = (r: number, t = 0) =>
          V(r * Math.sin(a) + t * Math.cos(a), 0.074 + r * Math.cos(a) - t * Math.sin(a), 0.167)
        b.rod(p(0), p(0.154), 0.012, cream)
        for (const s of signs) b.rod(p(0.086), p(0.118, s * 0.045), 0.01, cream)
      }
      bead(b, V(0, 0.074, 0.167), 0.033)
      b.ring(V(-0.158, -0.437, 0), 0.054, gold)
    },
    0,
    0.31,
  )
}
function wreath(b: Model) {
  b.ring(V(), 0.332, gold)
  for (let i = 0; i < 24; i++) {
    const a = (i * turn) / 24
    b.group(
      V(Math.sin(a) * 0.32, Math.cos(a) * 0.32, 0),
      0,
      () => {
        for (const s of signs)
          b.group(
            V(0.056 * s, 0, 0),
            0,
            () => b.ball(V(), 0.084, i % 2 ? green : 0x127259, 0, 0.141, 0.076),
            0,
            -0.53 * s,
          )
        if (i % 3 === 0) {
          bead(b, V(0, 0, 0.085), 0.054, red)
          bead(b, V(0.061, 0.037, 0.09), 0.033)
        }
      },
      0,
      -a,
    )
  }
  ribbon(b, V(0, 0.297, 0.128), 0.333)
  bead(b, V(0, 0.018, 0), 0.076)
  b.rod(V(0, 0.211, 0), V(0, 0.047, 0), 0.009, gold, gilt)
}
function drum(b: Model) {
  b.group(
    V(0, -0.056, 0),
    0,
    () => {
      b.rod(V(0, -0.294, 0), V(0, 0.289, 0), 0.342, red, 0, 1, 32)
      b.rod(V(0, 0.28, 0), V(0, 0.307, 0), 0.344, cream, 0, 1, 32)
      for (const s of signs) {
        b.rod(V(0, 0.246 * s, 0), V(0, 0.303 * s, 0), 0.363, green, 0, 1, 36)
        for (const y of [0.221, 0.305]) b.ring(V(0, y * s, 0), 0.34, gold, true)
        b.rod(V(-0.39 * s, 0.346, 0.11 * s), V(0.269 * s, 0.391, -0.054 * s), 0.02, 0x984e20)
        bead(b, V(0.28 * s, 0.391, -0.054 * s), 0.049)
      }
      for (let i = 0; i < 16; i++) {
        const s = i % 2 ? 1 : -1
        const a = polar((turn * i) / 16, 0.198 * s, 0.355)
        bead(b, a, 0.034)
        b.rod(a, polar((turn * (i + 1)) / 16, -0.198 * s, 0.355), 0.015, cream)
      }
    },
    0.24,
    -0.14,
  )
}
function horse(b: Model) {
  const wood = 0xd08741
  b.ball(V(-0.03, -0.058, 0), 0.292, wood, 0, 0.147, 0.114, 2)
  for (const s of signs) {
    b.rod(V(0.168 * s, -0.1, 0), V(0.26 * s, -0.342, 0), 0.064, wood, 0, 0.76, 12)
    b.ball(V(0.268 * s, -0.335, 0), 0.067, ink, 0, 0.045, 0.068)
  }
  piping(b, [V(-0.277, -0.017, 0), V(-0.41, -0.078, 0), V(-0.465, -0.208, 0)], 0.058, 0x672a1a)
  b.rod(V(0.133, -0.042, 0), V(0.222, 0.301, 0), 0.137, wood, 0, 0.68, 16)
  for (let i = 0; i < 5; i++) b.ball(V(0.056 + i * 0.015, 0.087 + i * 0.054, 0), 0.059, 0x6d2d1c)
  b.ball(V(0.27, 0.263, 0), 0.177, wood, 0, 0.117, 0.091, 2)
  b.ball(V(0.386, 0.206, 0), 0.087, 0xffdb9a, 0, 0.074, 0.094)
  b.rod(V(0.222, 0.332, 0), V(0.205, 0.465, 0), 0.054, wood, 0, 0.12)
  for (const s of signs) bead(b, V(0.28, 0.296, 0.084 * s), 0.023, ink)
  b.box(V(-0.036, -0.007, 0.021), 0.221, 0.186, 0.231, red)
  b.box(V(-0.036, 0.066, 0.024), 0.257, 0.052, 0.245, green)
  rosette(b, V(-0.036, -0.014, 0.141), 0.063)
  piping(
    b,
    [V(-0.46, -0.297, 0), V(-0.255, -0.37, 0), V(0, -0.4, 0), V(0.255, -0.37, 0), V(0.46, -0.297, 0)],
    0.043,
    red,
  )
  for (const s of signs) bead(b, V(0.46 * s, -0.297, 0), 0.044)
}

const makers: Record<Charm, (b: Model) => void> = {
  candy,
  ginger,
  deer,
  santa,
  hat: cap,
  stocking,
  bell,
  snowman,
  mitten,
  wreath,
  drum,
  horse,
}
export function charm(b: Model, shape: Charm) {
  if (shape === 'santa') b.group(V(0, -0.046, 0), 0, () => santa(b), 0, 0, 0.87)
  else makers[shape](b)
}
