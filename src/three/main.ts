import {
  InstancedMesh,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  Points,
  Scene,
  WebGLRenderer,
} from 'three'
import { detailBudget, mount } from '../app'
import { $, cap, reduced } from '../dom'
import { Model } from './geometry'
import { pine, topper, crown, type Bough } from './tree'
import { sky } from './sky'
import { glows, snowfall } from './glow'
import { surfaces } from './surface'
import { atmosphere } from './day'
import { landscape, foreground, towerClock } from './village'
import { canopy } from './canopy'
import { hanging } from './hanging'
import { branchFor } from './placement'
import { album } from './album'
import { orbit } from './orbit'
import { effects } from './effects'
import { optics } from './lens'
import { AdaptiveQuality, rememberLoss, retryLevel } from './quality'
import { loading, enter, recovering } from '../welcome'

export async function start() {
  await loading(2)
  const canvas = $<HTMLCanvasElement>('#winter')
  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    alpha: true,
    powerPreference: 'high-performance',
  })
  // Our shaders and photo maps already use display RGB, including when
  // rendering straight to the canvas without a post-processing pass.
  renderer.outputColorSpace = LinearSRGBColorSpace
  const quality = new AdaptiveQuality(retryLevel())
  let raf = 0,
    last = 0,
    clock = 0
  let suspended = false
  let resume: (() => void) | undefined
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    suspended = true
    cancelAnimationFrame(raf)
    raf = 0
    rememberLoss(quality.lost())
    recovering()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    suspended = false
    resume?.()
  })

  const scene = new Scene()
  const material = surfaces()
  const heaven = sky()
  scene.add(heaven)

  function make(model: Model, surface = material) {
    const mesh = model.mesh(surface)
    const glow = glows(model.lights)
    mesh.add(glow)
    scene.add(mesh)
    return { mesh, glow }
  }
  const boughs: Bough[] = []
  function fir(thin: boolean) {
    const model = thin ? new Model(370000, 650000) : new Model(760000, 1040000)
    boughs.length = 0
    pine(model, boughs, thin)
    return model
  }
  function town(sparse: boolean) {
    const model = sparse ? new Model(400000, 900000) : new Model(760000, 2150000)
    landscape(model, sparse)
    return model
  }
  await loading(3)
  let { thinNeedles } = quality.current
  const tree = make(fir(thinNeedles))
  await loading(4)
  let { sparseForest } = quality.current
  const village = make(town(sparseForest))
  const props = foreground.map(({ azimuth, build }) => {
    const surface = material.clone()
    surface.transparent = true
    const model = new Model()
    build(model)
    const part = make(model, surface)
    part.mesh.renderOrder = -1
    return { ...part, azimuth, surface }
  })
  const star = new Model()
  topper(star)
  const tip = make(star)
  tip.mesh.position.y = crown
  const snow = snowfall()
  scene.add(snow)

  await loading(5)
  function redraw() {
    if (!raf && !document.hidden && !suspended) raf = requestAnimationFrame(draw)
  }
  const control = orbit($('#stage'), redraw, (x, y, trail) => fx.scatter(x, y, trail))
  const { camera } = control
  // The two dense, rigid meshes can share a depth cache. All light sprites
  // and user content stay in the live scene, even at the lowest setting.
  const landscapeLayer = new Scene()
  landscapeLayer.add(tree.mesh, village.mesh)
  scene.add(landscapeLayer, tree.glow, village.glow)
  const lens = optics(renderer, camera, scene, landscapeLayer)
  const setClock = towerClock(scene, material)
  const daylight = atmosphere(
    renderer,
    [tree.mesh, village.mesh, ...props.map((p) => p.mesh)],
    [material, ...props.map((p) => p.surface)],
    heaven.material,
  )
  const fx = effects(camera, redraw)
  scene.add(fx.points)
  const lights = [tree.glow, village.glow, ...props.map((p) => p.glow), tip.glow, snow, fx.points]
  const pictures = album(renderer, () => lens.render())
  const ornaments = hanging(scene, material, redraw, camera, boughs, quality)

  const distant = canopy(scene, renderer, camera, redraw, ornaments.place)
  function population(count: number) {
    control.range(Math.max(5, 5 * Math.sqrt(count / detailBudget)))
    return count
  }
  function renderPrintFrame() {
    // Sharing from a reader restores its mesh immediately before this render.
    // Rebuild the instance buffers, including the formerly hidden print.
    distant.draw()
    ornaments.draw(Math.atan2(camera.position.x, camera.position.z), clock)
    lens.render()
  }
  const app = mount({
    images: {
      ...pictures,
      postcard() {
        if (suspended) throw new Error('正在恢复画面')
        // Keep the print dimensions fixed, but respect the current GPU budget.
        const snapshot = document.createElement('canvas')
        const saved = camera.clone()
        const edge = (snapshot.height = snapshot.width = Math.round(1332 * quality.current.scale))
        try {
          control.printFrame()
          setFrame(edge, edge)
          renderPrintFrame()
          snapshot.getContext('2d')!.drawImage(canvas, 0, 0)
          return snapshot
        } finally {
          camera.copy(saved)
          resize()
          renderPrintFrame()
        }
      },
      lift(wish, fromTree) {
        const subject = ornaments.lift(wish, fromTree)
        const restore = fromTree && distant.hide(wish.id)
        if (!restore) return subject
        return {
          ...subject,
          restore() {
            restore()
            subject.restore()
          },
        }
      },
    },
    play(effect) {
      control.home()
      fx.play(effect)
    },
    place(items, open) {
      distant.clear()
      population(items.length)
      ornaments.place(items, open)
    },
    index(pages, open) {
      ornaments.place([], open)
      return population(distant.index(pages, open))
    },
    patch(change) {
      return population(distant.patch(change))
    },
    reveal(id) {
      control.reveal(branchFor(id))
      window.setTimeout(() => {
        const item = $<HTMLButtonElement>(`#targets [data-id="${id}"]`)
        if (!item || item.hidden) return
        const rect = item.getBoundingClientRect()
        fx.scatter(rect.x + rect.width / 2, rect.y + rect.height / 2, false)
      }, 580)
    },
  })
  ornaments.star.onclick = () => app.play('meteor')

  function applyQuality() {
    if (suspended) return
    const next = quality.current
    // Keep the existing meshes, light strings and wish rigs. Only replace
    // geometry whose detail changed, and retire its old GPU buffers.
    if (sparseForest !== next.sparseForest) {
      sparseForest = next.sparseForest
      village.mesh.geometry.dispose()
      village.mesh.geometry = town(sparseForest).geometry()
    }
    if (thinNeedles !== next.thinNeedles) {
      thinNeedles = next.thinNeedles
      tree.mesh.geometry.dispose()
      tree.mesh.geometry = fir(thinNeedles).geometry()
    }
    daylight.reset(next.shadows)
    snow.geometry.setDrawRange(0, Math.round(next.snow * snow.geometry.attributes.position.count))
    heaven.material.uniforms.samples.value = next.skySamples
    canvas.dataset.quality = next.name
    resize()
  }
  function restartTiming() {
    last = 0
    quality.reset()
    redraw()
  }
  function resize() {
    if (suspended) return
    const ratio =
      Math.min(devicePixelRatio, 2, Math.sqrt(2480000 / (innerWidth * innerHeight))) * quality.current.scale
    setFrame(Math.round(innerWidth * ratio), Math.round(innerHeight * ratio))
    restartTiming()
  }
  function setFrame(width: number, height: number) {
    renderer.setSize(width, height, false)
    lens.resize(canvas.width, canvas.height, quality.current.optics)
    for (const pts of lights) pts.material.uniforms.height.value = canvas.height
  }
  function draw(stamp: number) {
    raf = 0
    if (document.hidden || suspended) return
    const interval = last ? stamp - last : 0
    const dt = interval ? Math.min(interval / 1000, 0.35) : 0.016
    last = stamp
    if (!reduced.matches) {
      if (quality.frame(interval)) {
        applyQuality()
        if (quality.current.name === 'full') rememberLoss(0)
      }
      clock += dt
    }
    const now = new Date()
    const light = daylight.update(now, document.body.classList.contains('showing'), reduced.matches ? 2 : dt)
    setClock(now)
    const phase = light.daylight > 0.85 ? 'day' : light.daylight < 0.04 ? 'night' : 'twilight'
    if (canvas.dataset.sky !== phase) canvas.dataset.sky = phase
    lens.day.value = light.daylight
    for (const points of lights) points.material.uniforms.daylight.value = light.daylight
    const { yaw, active } = control.update(dt)
    for (const { azimuth, mesh, surface, glow } of props) {
      const fade = cap((0.86 - Math.cos(yaw - azimuth)) * 4.9, 0, 1)
      mesh.visible = fade > 0
      surface.uniforms.opacity.value = glow.material.uniforms.opacity.value = fade
    }
    tip.mesh.rotation.y = yaw + Math.sin(clock * 0.68) * 0.5
    distant.draw()
    ornaments.draw(yaw, clock)
    heaven.position.copy(camera.position)
    heaven.material.uniforms.clock.value = clock
    heaven.material.uniforms.aurora.value = fx.draw(clock, dt)
    for (const g of lights) g.material.uniforms.clock.value = clock
    lens.render(reduced.matches || active ? undefined : daylight.revision)
    enter()
    if (active || !reduced.matches) redraw()
  }
  document.addEventListener('visibilitychange', restartTiming)
  reduced.addEventListener('change', restartTiming)
  window.addEventListener('resize', resize)
  window.setInterval(() => {
    if (reduced.matches) redraw()
  }, 15000)
  // While this context is lost, detach its GPU handles and dispose listeners.
  // The CPU data stays alive for Three to upload on the restored context.
  canvas.addEventListener('webglcontextlost', () => {
    lens.release()
    daylight.release()
    scene.traverse((part) => {
      if (part instanceof InstancedMesh) part.dispose()
      if (!(part instanceof Mesh || part instanceof Points)) return
      part.geometry.dispose()
      if (part.material instanceof MeshBasicMaterial) part.material.map?.dispose()
      part.material.dispose()
    })
  })
  resume = applyQuality
  applyQuality()
}
