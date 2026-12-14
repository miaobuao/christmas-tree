import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Euler,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  Matrix3,
  Matrix4,
  Mesh,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type Material,
} from 'three'

export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
export type Vec = Vector3
export const turn = 2 * Math.PI
export const polar = (a: number, y: number, r: number) => V(Math.sin(a) * r, y, Math.cos(a) * r)
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const finish = {
  paint: 0,
  gilt: 1,
  glass: 2,
  frost: 3,
  spruce: 4,
  light: 5,
  ground: 6,
  mountain: 7,
  bronze: 8,
  lantern: 9,
} as const
export interface Bulb {
  p: Vec
  size: number
  color: number
  type: number
  phase: number
}
const cube = new BoxGeometry()
const globe = new SphereGeometry(1, 16, 11)
const pearl = new SphereGeometry(1, 8, 5)
const low = new SphereGeometry(1, 6, 4)
const curvy = new TorusGeometry(1, 0.09, 6, 22)
const up = V(0, 1, 0)
const cylinders = new Map<string, CylinderGeometry>()
function frustum(top: number, segments: number) {
  const key = top + ',' + segments
  if (!cylinders.has(key)) cylinders.set(key, new CylinderGeometry(top, 1, 1, segments))
  return cylinders.get(key)!
}

// Bake local transforms into indexed triangles. Thousands of separate parts
// become one draw per rigid body while movable ornaments keep their own pivots.
export class Model {
  // Keep the vertex data in the same layout on the CPU and GPU. In
  // particular, each needle has three unique vertices, even on phones.
  private vertices: Float32Array
  private count = 0
  constructor(estimate = 512) {
    this.vertices = new Float32Array(estimate * 10)
  }
  private indices: number[] = []
  private local = new Matrix4()
  private point = V()
  private normal = V()
  private normalMatrix = new Matrix3()
  private transform = new Matrix4()
  private euler = new Euler()
  private q = new Quaternion()
  lights: Bulb[] = []

  group(at: Vec, yaw: number, make: () => void, pitch = 0, roll = 0, scale = 1) {
    const parent = this.local
    this.local = parent
      .clone()
      .multiply(
        new Matrix4().compose(
          at,
          this.q.setFromEuler(this.euler.set(pitch, yaw, roll, 'YXZ')),
          V(scale, scale, scale),
        ),
      )
    make()
    this.local = parent
  }
  bulb(at: Vec, size: number, color = 0xffaa46, type = 0) {
    this.lights.push({
      p: at.clone().applyMatrix4(this.local),
      size,
      color,
      type,
      phase: this.lights.length * 3.711,
    })
  }
  localVertex(point: Vec, normal: Vec, color: number, style = 0, shade = 1) {
    return this.vertex(
      point.applyMatrix4(this.local),
      normal.transformDirection(this.local),
      color,
      style,
      shade,
    )
  }
  vertex(p: Vec, n: Vec, color: number, style = 0, shade = 1) {
    const i = this.count * 10
    if (i === this.vertices.length) {
      const larger = new Float32Array(i * 2)
      larger.set(this.vertices)
      this.vertices = larger
    }
    const a = this.vertices
    a[i] = p.x
    a[i + 1] = p.y
    a[i + 2] = p.z
    a[i + 3] = n.x
    a[i + 4] = n.y
    a[i + 5] = n.z
    a[i + 6] = (((color >> 16) & 255) * shade) / 255
    a[i + 7] = (((color >> 8) & 255) * shade) / 255
    a[i + 8] = ((color & 255) * shade) / 255
    a[i + 9] = style
    return this.count++
  }
  face(a: number, b: number, c: number) {
    this.indices.push(a, b, c)
  }
  quad(a: number, b: number, c: number, d: number) {
    this.indices.push(a, b, d, b, c, d)
  }
  tri(a: Vec, b: Vec, c: Vec, color: number, style = 0) {
    const n = V().subVectors(b, a).cross(V().subVectors(c, a)).normalize()
    n.transformDirection(this.local)
    const i = this.vertex(this.point.copy(a).applyMatrix4(this.local), n, color, style)
    this.vertex(this.point.copy(b).applyMatrix4(this.local), n, color, style)
    this.vertex(this.point.copy(c).applyMatrix4(this.local), n, color, style)
    this.face(i, i + 1, i + 2)
  }
  part(shape: BufferGeometry, at: Vec, scale: Vec, color: number, style = 0, rotate?: Quaternion) {
    const start = this.count
    const m = this.transform.compose(at, rotate ?? this.q.identity(), scale).premultiply(this.local)
    const nm = this.normalMatrix.getNormalMatrix(m)
    const pos = shape.getAttribute('position'),
      norm = shape.getAttribute('normal')
    for (let i = 0; i < pos.count; i++) {
      this.vertex(
        this.point.fromBufferAttribute(pos, i).applyMatrix4(m),
        this.normal.fromBufferAttribute(norm, i).applyNormalMatrix(nm),
        color,
        style,
      )
    }
    if (shape.index) {
      for (const i of shape.index.array) this.indices.push(start + i)
    } else {
      for (let i = 0; i < pos.count; i++) this.indices.push(start + i)
    }
  }
  box(at: Vec, w: number, h: number, d: number, color: number, style = 0, roll = 0, pitch = 0, yaw = 0) {
    this.part(
      cube,
      at,
      V(w, h, d),
      color,
      style,
      this.q.setFromEuler(this.euler.set(pitch, yaw, roll, 'YXZ')),
    )
  }
  ball(at: Vec, r: number, color: number, style = 0, height = r, depth = r, detail = 1) {
    this.part(detail > 1 ? globe : detail ? pearl : low, at, V(r, height, depth), color, style)
  }
  ring(at: Vec, r: number, color: number, horizontal = false) {
    this.part(
      curvy,
      at,
      V(r, r, r),
      color,
      finish.gilt,
      this.q.setFromAxisAngle(V(1, 0, 0), horizontal ? Math.PI / 2 : 0),
    )
  }
  rod(a: Vec, b: Vec, rad: number, color: number, style = 0, taper = 1, segments = 7) {
    const axis = V().subVectors(b, a),
      length = axis.length()
    if (length < 0.0001) return
    this.part(
      frustum(taper, segments),
      V().lerpVectors(a, b, 0.5),
      V(rad, length, rad),
      color,
      style,
      this.q.setFromUnitVectors(up, axis.normalize()),
    )
  }
  wire(points: Vec[], rad: number, color: number, style = 0, steps = points.length * 2, sides = 5) {
    const path = new CatmullRomCurve3(points)
    this.part(new TubeGeometry(path, steps, rad, sides, false), V(), V(1, 1, 1), color, style)
  }
  mesh(material: Material) {
    const geo = new BufferGeometry()
    const buffer = new InterleavedBuffer(this.vertices.subarray(0, this.count * 10), 10)
    geo.setAttribute('position', new InterleavedBufferAttribute(buffer, 3, 0))
    geo.setAttribute('normal', new InterleavedBufferAttribute(buffer, 3, 3))
    geo.setAttribute('pigment', new InterleavedBufferAttribute(buffer, 4, 6))
    geo.setIndex(this.indices)
    geo.computeBoundingSphere()
    return new Mesh(geo, material)
  }
}
