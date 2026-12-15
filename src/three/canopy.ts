import {
  BufferAttribute,
  BufferGeometry,
  Matrix4,
  Frustum,
  Vector3,
  OrthographicCamera,
  Points,
  Scene,
  ShaderMaterial,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three'
import { api } from '../api'
import type { OpenWish } from '../app'
import { designs, type Branches, type Change, type Pin } from '../branches'
import { $, cap, toast } from '../dom'
import type { Wish } from '../model'
import type { hanging } from './hanging'
import { keepsake } from './keepsake'
import { branchFor } from './placement'
import { surfaces } from './surface'
import { radius } from './tree'

// Bake the actual meshes once, in memory. No downloaded sprites or photo
// textures are needed to see the entire tree from a distance.
function atlas(renderer: WebGLRenderer) {
  const studio = new Scene()
  const light = surfaces(true)
  const camera = new OrthographicCamera(0, 6, 6, 0, 0.1, 20)
  camera.position.z = 8
  for (const [i, design] of designs.entries()) {
    const { mesh } = keepsake(design, light)
    mesh.position.set((i % 6) + 0.5, Math.floor(i / 6) + 0.5, 0)
    mesh.rotation.set(0.09, -0.17, -0.065)
    mesh.scale.setScalar(0.91)
    studio.add(mesh)
  }
  const target = new WebGLRenderTarget(6 * 128, 6 * 128, { samples: 2 })
  renderer.setRenderTarget(target)
  renderer.render(studio, camera)
  renderer.setRenderTarget(null)
  studio.traverse((part) => {
    if ('geometry' in part && part.geometry instanceof BufferGeometry) part.geometry.dispose()
  })
  light.dispose()
  return target
}

function sprites(renderer: WebGLRenderer) {
  let sheet = atlas(renderer)
  renderer.domElement.addEventListener('webglcontextlost', () => sheet.dispose())
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    sheet = atlas(renderer)
    material.uniforms.sheet.value = sheet.texture
  })
  const material = new ShaderMaterial({
    uniforms: { sheet: { value: sheet.texture }, pixels: { value: 1 } },
    transparent: true,
    depthWrite: true,
    vertexShader: `
      uniform float pixels;
      attribute float design;
      varying float size,glint;
      varying vec2 tile;
      void main(){
        vec4 view = modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*view;
        size=pixels*projectionMatrix[1][1]/(-view.z);
        tile=vec2(mod(design,6.),floor(design/6.));
        float edge=abs(dot(normalize(position.xz),normalize(cameraPosition.xz)));
        float spark=fract(dot(position,vec3(82.37,131.17,89.03)));
        glint=(.12+.88*smoothstep(.35,.99,edge))*(.22+.78*pow(spark,5.));
        gl_PointSize=clamp(size,1.,128.);
        if(design>254.) gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      uniform sampler2D sheet;
      varying float size,glint;
      varying vec2 tile;
      void main(){
        // Below a few pixels, integrate a tiny highlight instead of aliasing
        // the transparent holes in the models. Each point keeps its own depth.
        if(size<3.){
          vec2 p=gl_PointCoord*2.-1.;
          if(size>1. && dot(p,p)>1.)discard;
          float gold=fract(dot(tile,vec2(.43,.71)));
          vec3 tint=mix(vec3(.41,.69,.74),vec3(1.,.81,.51),gold);
          gl_FragColor=vec4(tint,clamp(size*size*.55,.07,.95)*mix(glint,1.,smoothstep(1.,3.,size)));
        } else {
          vec2 uv=clamp(vec2(gl_PointCoord.x,1.-gl_PointCoord.y),.006,.994);
          vec4 c=texture2D(sheet,(tile+uv)/vec2(6.));
          if(c.a<.42)discard;
          gl_FragColor=vec4(c.rgb/c.a,1.);
        }
      }`,
  })
  return material
}

// Spatial batches let the camera skip whole regions outside a magnified
// view. Preserve the ascending ID order inside each cell for live updates.
function partition(pages: Branches[]) {
  const population = pages.reduce((n, p) => n + p.ids.length, 0)
  if (population < 65536) return pages
  const n = Math.ceil(Math.sqrt(population / 16384))
  const counts = new Uint32Array(2 * n * n)
  const keys = new Uint32Array(population)
  let offset = 0
  for (const { ids } of pages) {
    for (let i = ids.length - 1; i >= 0; i--) {
      const { angle, y } = branchFor(ids[i])
      const azimuth = Math.floor(((angle / (2 * Math.PI) + 1) % 1) * 2 * n)
      const key = Math.floor(((y - 1) / 5.5) * n) * 2 * n + azimuth
      keys[offset++] = key
      counts[key]++
    }
  }
  const cells = Array.from(counts, (size) => ({ ids: new Float64Array(size), codes: new Uint8Array(size) }))
  offset = 0
  for (const { ids, codes } of pages) {
    for (let i = ids.length - 1; i >= 0; i--) {
      const key = keys[offset++]
      const target = --counts[key]
      cells[key].ids[target] = ids[i]
      cells[key].codes[target] = codes[i]
    }
  }
  return cells.filter((cell) => cell.ids.length)
}

// IDs stay in double precision on the CPU. Only XYZ and one byte for the
// design go to the GPU. Chunks let a live edit touch just one small buffer.
function block({ ids, codes }: Branches, material: ShaderMaterial, count = ids.length) {
  const positions = new Float32Array(ids.length * 3)
  const geometry = new BufferGeometry()
  const xyz = new BufferAttribute(positions, 3)
  const style = new BufferAttribute(codes, 1)
  geometry.setAttribute('position', xyz)
  geometry.setAttribute('design', style)
  const points = new Points(geometry, material)
  points.frustumCulled = count > 0
  function write(i: number, id: number, code: number) {
    const { angle, y, depth } = branchFor(id)
    const r = radius(y) + depth
    xyz.setXYZ(i, r * Math.sin(angle), y, r * Math.cos(angle))
    ids[i] = id
    codes[i] = code
  }
  for (let i = 0; i < count; i++) write(i, ids[i], codes[i])
  function upload() {
    geometry.setDrawRange(0, count)
    xyz.needsUpdate = style.needsUpdate = true
  }
  upload()
  return {
    ids,
    positions,
    points,
    style,
    get count() {
      return count
    },
    add({ id, code }: Change) {
      write(count++, id, code)
      upload()
    },
    remove(i: number) {
      ids.copyWithin(i, i + 1)
      ids[--count] = 0
      codes.copyWithin(i, i + 1)
      positions.copyWithin(i * 3, i * 3 + 3)
      upload()
    },
    dispose() {
      points.removeFromParent()
      geometry.dispose()
    },
  }
}
type Block = ReturnType<typeof block>

// Project on a tap, never once per point per animation frame. The camera
// faces the axis of the fir, so the back half is hidden behind its branches.
function pick(blocks: Block[], camera: PerspectiveCamera, x: number, y: number, diameter: number) {
  const m = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements
  const eye = camera.position
  const w = innerWidth / 2,
    h = innerHeight / 2
  const scale = diameter * h * camera.projectionMatrix.elements[5]
  const reach = cap(scale / 22, 12, 64)
  let best = reach * reach
  let match: { id: number; x: number; y: number; size: number } | undefined
  for (const { ids, positions, count } of blocks) {
    for (let i = 0; i < count; i++) {
      const a = positions[i * 3],
        b = positions[i * 3 + 1],
        c = positions[i * 3 + 2]
      if (a * eye.x + c * eye.z < 0) continue
      const z = m[3] * a + m[7] * b + m[11] * c + m[15]
      const px = w + (w * (m[0] * a + m[4] * b + m[8] * c + m[12])) / z
      const dx = px - x
      if (dx * dx >= best) continue
      const py = h - (h * (m[1] * a + m[5] * b + m[9] * c + m[13])) / z
      const dist = dx * dx + (py - y) ** 2
      if (dist < best) {
        best = dist
        match = { id: ids[i], x: px, y: py, size: cap(scale / z, 3, 128) }
      }
    }
  }
  return match
}

export function canopy(
  scene: Scene,
  renderer: WebGLRenderer,
  camera: PerspectiveCamera,
  redraw: () => void,
  place: ReturnType<typeof hanging>['place'],
) {
  let material: ShaderMaterial | undefined
  let blocks: Block[] = []
  let open: OpenWish
  let total = 0,
    diameter = 0,
    selection = 0
  let tail: Block | undefined
  let near = false
  const view = new Matrix4(),
    previous = new Matrix4()
  const frustum = new Frustum()
  const p = new Vector3()
  let dirty = true
  function clear() {
    if (!blocks.length) return
    if (near) place([], open)
    near = false
    selection++
    for (const part of blocks) part.dispose()
    blocks = []
    total = 0
    tail = undefined
    redraw()
  }
  function draw() {
    if (!material || !total) return
    material.uniforms.pixels.value = (diameter * renderer.domElement.height) / 2
    // Once ornaments are large enough to inspect, draw the full 3D rigs for
    // every branch in the close-up. No limit or recency sampling is involved.
    const magnified = diameter * camera.projectionMatrix.elements[5] > 2.7 * Math.max(1, camera.aspect / 1.85)
    if (near !== magnified) {
      near = magnified
      for (const part of blocks) part.points.visible = !near
      if (!near) place([], open)
      dirty = true
    }
    if (!near) return
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (!dirty && previous.equals(view)) return
    dirty = false
    previous.copy(view)
    frustum.setFromProjectionMatrix(view)
    const visible: Pin[] = []
    for (const { points, style, ids, positions, count } of blocks) {
      if (points.frustumCulled && !frustum.intersectsObject(points)) continue
      for (let i = 0; i < count; i++) {
        p.fromArray(positions, i * 3)
        if (p.x * camera.position.x + p.z * camera.position.z < 0) continue
        p.applyMatrix4(view)
        if (Math.abs(p.x) > 1.2 || Math.abs(p.y) > 1.2) continue
        const design = designs[style.getX(i)]
        if (design) visible.push({ id: ids[i], ...design })
      }
    }
    place(visible, open, diameter)
  }
  function resize() {
    dirty = true
    diameter = 5.9 / Math.sqrt(Math.max(total, 1))
    redraw()
    return total
  }
  function index(pages: Branches[], read: OpenWish) {
    clear()
    open = read
    material ??= sprites(renderer)
    for (const page of partition(pages)) {
      const part = block(page, material)
      blocks.push(part)
      scene.add(part.points)
      total += part.count
    }
    return resize()
  }
  function find(id: number) {
    for (const part of blocks) {
      if (!part.count || (part.points.frustumCulled && (id < part.ids[0] || id > part.ids[part.count - 1])))
        continue
      const i = part.ids.indexOf(id)
      if (i !== -1) return { part, i }
    }
  }
  function patch(change: Change) {
    const hit = find(change.id)
    if (hit && change.code < 0) {
      hit.part.remove(hit.i)
      total--
    } else if (!hit && change.code >= 0) {
      if (!tail || tail.count === tail.ids.length) {
        tail = block({ ids: new Float64Array(1024), codes: new Uint8Array(1024) }, material!, 0)
        tail.points.visible = !near
        blocks.push(tail)
        scene.add(tail.points)
      }
      tail.add(change)
      total++
    }
    return resize()
  }

  $('#stage').addEventListener('click', async (e) => {
    if (near || !total || e.target !== renderer.domElement) return
    const hit = pick(blocks, camera, e.clientX, e.clientY, diameter)
    const seq = ++selection
    if (!hit) return
    try {
      const wish = await api<Wish>('/' + hit.id)
      if (seq !== selection || !find(hit.id) || document.querySelector('dialog[open]')) return
      const anchor = document.createElement('span')
      anchor.style.cssText = `position:absolute;left:${hit.x}px;top:${hit.y}px;width:${hit.size}px;height:${hit.size}px;transform:translate(-50%,-50%)`
      $('#targets').append(anchor)
      $('#sheet').addEventListener('close', () => anchor.remove(), { once: true })
      open(wish, anchor)
    } catch (err) {
      if (seq === selection) toast(err instanceof Error ? err.message : '无法读取这份心愿')
    }
  })
  function hide(id: number) {
    if (near) return
    const hit = find(id)
    if (!hit) return
    const { style } = hit.part
    const code = style.getX(hit.i)
    style.setX(hit.i, 255)
    style.needsUpdate = true
    redraw()
    return () => {
      const current = find(id)
      if (!current || current.part !== hit.part) return
      style.setX(current.i, code)
      style.needsUpdate = true
      redraw()
    }
  }
  return { index, patch, draw, clear, hide }
}
