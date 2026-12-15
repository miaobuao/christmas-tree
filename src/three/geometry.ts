import {
  BoxGeometry,
  BufferAttribute,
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
  // Keep positions exact for picking. Normals and colour need much less
  // precision. Two aligned streams also let the shadow pass read just XYZ.
  private positions: Float32Array
  private shading: Int16Array
  private indices: Uint16Array | Uint32Array
  private count = 0
  private used = 0
  constructor(estimate = 512, indexCount = estimate * 3) {
    this.positions = new Float32Array(estimate * 3)
    this.shading = new Int16Array(estimate * 8)
    this.indices = estimate < 65536 ? new Uint16Array(indexCount) : new Uint32Array(indexCount)
  }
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
    const i = this.count * 3
    if (i === this.positions.length) {
      const positions = new Float32Array(i * 2)
      const shading = new Int16Array(this.shading.length * 2)
      positions.set(this.positions)
      shading.set(this.shading)
      this.positions = positions
      this.shading = shading
    }
    this.positions[i] = p.x
    this.positions[i + 1] = p.y
    this.positions[i + 2] = p.z
    const j = this.count * 8,
      a = this.shading
    a[j] = Math.round(n.x * 32767)
    a[j + 1] = Math.round(n.y * 32767)
    a[j + 2] = Math.round(n.z * 32767)
    // Signed fixed point leaves headroom for sunlit tips brighter than white.
    const k = (16384 / 255) * shade
    a[j + 4] = Math.round(((color >> 16) & 255) * k)
    a[j + 5] = Math.round(((color >> 8) & 255) * k)
    a[j + 6] = Math.round((color & 255) * k)
    a[j + 7] = style
    return this.count++
  }
  private index(value: number) {
    const a = this.indices
    if (this.used === a.length || (value >= 65535 && a instanceof Uint16Array)) {
      const size = this.used === a.length ? a.length * 2 : a.length
      this.indices =
        value >= 65535 || a instanceof Uint32Array ? new Uint32Array(size) : new Uint16Array(size)
      this.indices.set(a)
    }
    this.indices[this.used++] = value
  }
  face(a: number, b: number, c: number) {
    this.index(a)
    this.index(b)
    this.index(c)
  }
  quad(a: number, b: number, c: number, d: number) {
    this.face(a, b, d)
    this.face(b, c, d)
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
      for (const i of shape.index.array) this.index(start + i)
    } else {
      for (let i = 0; i < pos.count; i++) this.index(start + i)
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
  geometry() {
    const geo = new BufferGeometry()
    const buffer = new InterleavedBuffer(this.shading.subarray(0, this.count * 8), 8)
    geo.setAttribute('position', new BufferAttribute(this.positions.subarray(0, this.count * 3), 3))
    geo.setAttribute('normal', new InterleavedBufferAttribute(buffer, 3, 0, true))
    geo.setAttribute('pigment', new InterleavedBufferAttribute(buffer, 4, 4))
    geo.setIndex(new BufferAttribute(this.indices.subarray(0, this.used), 1))
    geo.computeBoundingSphere()
    return geo
  }
  mesh(material: Material) {
    return new Mesh(this.geometry(), material)
  }
}
