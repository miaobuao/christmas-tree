import type { Material } from 'three'
import { isCharm, type Wish } from '../model'
import { pendant } from '../ornament'
import { Model, V, finish, turn } from './geometry'
import { charm } from './charms'
import { bow, frame, pendantModel, star } from './trinkets'

const { gilt, glass } = finish
const gold = 0xefad49

// The pocket is hollow. Its lining, gussets and overlapping folds leave a
// channel for the writing paper. The top fold has its own hinge at the lip.
function envelope(body: Model, flap: Model) {
  const left = V(-0.444, 0.26, 0.035),
    right = V(0.444, 0.26, 0.035)
  const lowerL = V(-0.444, -0.26, 0.035),
    lowerR = V(0.444, -0.26, 0.035)
  const point = V(0, -0.082, 0.036)
  body.box(V(0, 0, -0.049), 0.888, 0.52, 0.017, 0xca8a49)
  body.box(V(0, 0, -0.037), 0.874, 0.51, 0.01, 0x711629)
  body.tri(left, lowerL, point, 0xf5ca8b)
  body.tri(right, lowerR, point, 0xffdfa5)
  body.tri(lowerL, lowerR, V(0, 0.011, 0.06), 0xffe5b3)
  body.box(V(0, -0.256, 0), 0.886, 0.015, 0.093, 0xe8ac58)
  for (const s of [-1, 1]) {
    body.box(V(s * 0.438, 0, 0), 0.013, 0.51, 0.086, 0xd79744)
    body.rod(V(s * 0.417, 0.22, 0.039), V(s * 0.417, -0.228, 0.043), 0.004, gold, gilt)
    body.rod(V(s * 0.424, -0.245, 0.041), V(0, 0.009, 0.063), 0.006, 0xc18b43, gilt)
    body.rod(V(s * 0.433, 0.25, 0.039), V(0, -0.078, 0.04), 0.008, gold, gilt)
    body.rod(V(s * 0.43, -0.232, 0.041), V(0, -0.232, 0.042), 0.004, gold, gilt)
    for (let j = 0; j < 3; j++) {
      body.group(
        V(s * (0.133 + j * 0.042), -0.121 - j * 0.013, 0.069),
        0,
        () => {
          body.ball(V(), 0.041, j === 1 ? 0x06524a : 0x12604f, 0, 0.014, 0.014)
        },
        0,
        s * (j === 1 ? 0.48 : -0.54),
      )
    }
    body.ball(V(0.13 * s, -0.091, 0.085), 0.022, 0xb7071b, glass)
    body.ball(V(0.172 * s, -0.105, 0.081), 0.016, gold, gilt)
  }
  // A crimped wax edge surrounds the raised five-point stamp.
  const center = V(0, -0.073, 0.087)
  body.ball(center, 0.118, 0x970d20, glass, 0.113, 0.034, 2)
  for (let i = 0; i < 22; i++) {
    const a = (i * turn) / 22
    body.ball(
      V(0.103 * Math.cos(a), center.y + 0.099 * Math.sin(a), 0.089),
      0.019,
      0x9a0d1d,
      glass,
      0.02,
      0.02,
    )
  }
  body.ring(V(0, center.y, 0.118), 0.085, gold)
  body.group(V(0, center.y, 0.123), 0, () => star(body, 0.061, 0.031, 0.014))
  flap.tri(V(-0.445, 0, 0), V(0.445, 0, 0), V(0, -0.332, 0.017), 0xffeabe)
  for (const s of [-1, 1]) {
    flap.rod(V(s * 0.445, 0, 0.002), V(0, -0.332, 0.019), 0.008, gold, gilt)
    flap.rod(V(s * 0.38, -0.007, 0.003), V(0, -0.289, 0.018), 0.004, 0xd6923b, gilt)
  }
  flap.rod(V(-0.44, 0, 0), V(0.44, 0, 0), 0.009, gold, gilt)
}
function parcel(body: Model, lid: Model, ruby: boolean) {
  const paper = ruby ? 0xb70c25 : 0xefac40,
    band = ruby ? gold : 0xb30d24
  const sheen = ruby ? gilt : 0
  body.box(V(0, -0.246, 0), 0.626, 0.044, 0.536, paper)
  body.box(V(0, -0.217, 0), 0.582, 0.012, 0.496, 0xffcc74, finish.light)
  for (const s of [-1, 1]) {
    body.box(V(0, -0.045, s * 0.259), 0.626, 0.435, 0.018, paper)
    body.box(V(s * 0.304, -0.045, 0), 0.019, 0.435, 0.513, paper)
    body.box(V(0, -0.05, s * 0.27), 0.097, 0.44, 0.012, band, sheen)
    body.box(V(s * 0.316, -0.05, 0), 0.012, 0.44, 0.094, band, sheen)
    for (const t of [-1, 1]) {
      body.box(V(t * 0.272, -0.048, s * 0.271), 0.005, 0.424, 0.005, gold, gilt)
      body.box(V(s * 0.318, -0.048, t * 0.227), 0.005, 0.424, 0.005, gold, gilt)
    }
  }
  lid.box(V(), 0.662, 0.123, 0.571, paper)
  lid.box(V(0, -0.058, 0), 0.667, 0.012, 0.577, 0xb37739, gilt)
  lid.box(V(), 0.67, 0.13, 0.092, band, sheen)
  lid.box(V(), 0.092, 0.131, 0.583, band, sheen)
  lid.group(V(0, 0.085, 0), 0, () => bow(lid, 0.357, band), -0.31)
}

export function keepsake(wish: Pick<Wish, 'kind' | 'gift' | 'shape'>, material: Material) {
  const b = new Model(),
    joint = new Model()
  const shape = pendant(wish)
  const mount = shape && !isCharm(shape) ? pendantModel(b, shape, wish.kind === 'message') : undefined
  if (shape && isCharm(shape)) charm(b, shape)
  if (!shape) {
    if (wish.kind === 'gift') parcel(b, joint, wish.gift !== 'firework')
    else if (wish.kind === 'message') envelope(b, joint)
    else frame(b)
  }
  const mesh = b.mesh(material)
  if (!shape && wish.kind !== 'photo') {
    const hinge = joint.mesh(material)
    hinge.name = 'hinge'
    if (wish.kind === 'message') hinge.position.set(0, 0.261, 0.04)
    else hinge.position.set(0, 0.215, 0)
    mesh.add(hinge)
  }
  return { mesh, mount }
}
