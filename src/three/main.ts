import { Scene, WebGLRenderer } from 'three'
import { mount } from '../app'
import { $, cap, reduced } from '../dom'
import { Model } from './geometry'
import { pine, topper, crown } from './tree'
import { sky } from './sky'
import { glows, snowfall } from './glow'
import { surfaces } from './surface'
import { landscape, foreground } from './village'
import { hanging } from './hanging'
import { album } from './album'
import { orbit } from './orbit'
import { effects } from './effects'
import { optics } from './lens'

function start() {
  $('#welcome a').setAttribute('href', '/' + location.search)
  const canvas = $<HTMLCanvasElement>('#winter')
  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    alpha: true,
    powerPreference: 'high-performance',
  })
  const scene = new Scene()
  const material = surfaces()
  const heaven = sky()
  scene.add(heaven)

  const make = (populate: (body: Model) => void, surface = material, estimate?: number) => {
    const model = new Model(estimate)
    populate(model)
    const mesh = model.mesh(surface)
    const glow = glows(model.lights)
    mesh.add(glow)
    scene.add(mesh)
    return { mesh, glow }
  }
  const tree = make(pine, material, 650000)
  const village = make(landscape, material, 280000)
  const props = foreground.map(({ azimuth, build }) => {
    const surface = material.clone()
    surface.transparent = true
    const part = make(build, surface)
    part.mesh.renderOrder = -1
    return { ...part, azimuth, surface }
  })
  const tip = make(topper)
  tip.mesh.position.y = crown
  const snow = snowfall()
  scene.add(snow)

  let raf = 0,
    clock = 0,
    last = 0
  let quality = 1,
    samples = 0,
    duration = 0
  let suspended = false
  function redraw() {
    if (!raf && !document.hidden && !suspended) raf = requestAnimationFrame(draw)
  }
  const control = orbit($('#stage'), redraw, (x, y, trail) => fx.scatter(x, y, trail))
  const { camera } = control
  const lens = optics(renderer, camera)
  const fx = effects(camera, redraw)
  scene.add(fx.points)
  const lights = [tree.glow, village.glow, ...props.map((p) => p.glow), tip.glow, snow, fx.points]
  const pictures = album(renderer, () => lens.render(scene))
  const ornaments = hanging(scene, material, pictures, redraw, camera)

  const app = mount({
    images: { ...pictures, lift: ornaments.lift },
    play(effect) {
      control.home()
      fx.play(effect)
    },
    place(items, open, latest) {
      ornaments.place(items, open)
      if (latest) {
        control.home()
        window.setTimeout(() => {
          const item = $<HTMLButtonElement>(`#targets [data-id="${latest.id}"]`)
          if (!item || item.hidden) return
          const rect = item.getBoundingClientRect()
          fx.scatter(rect.x + rect.width / 2, rect.y + rect.height / 2, false)
        }, 580)
      }
    },
  })
  ornaments.star.onclick = () => app.play('meteor')

  function resize() {
    const aspect = innerWidth / innerHeight
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(2480000 / (innerWidth * innerHeight))) * quality
    renderer.setSize(Math.round(innerWidth * ratio), Math.round(innerHeight * ratio), false)
    lens.resize(canvas.width, canvas.height)
    heaven.material.uniforms.moon.value.set(Math.min(0.396, 0.23 * aspect + 0.035), 0.319, -1)
    for (const pts of lights) pts.material.uniforms.height.value = canvas.height
    redraw()
  }
  function draw(stamp: number) {
    raf = 0
    if (document.hidden || suspended) return
    const dt = last ? Math.min((stamp - last) / 1000, 0.35) : 0.016
    // Ignore warm-up and isolated stalls. On a slow GPU reduce the
    // size of the drawing buffer, never the CSS size or touch targets.
    if (!reduced.matches && quality === 1 && ++samples > 6) {
      duration += dt
      if (samples === 36) {
        if (duration > 1.25) {
          quality = duration > 1.85 ? 0.72 : 0.85
          resize()
        } else {
          duration = 0
          samples = 6
        }
      }
    }
    last = stamp
    if (!reduced.matches) clock += dt
    const { yaw, active } = control.update(dt)
    for (const { azimuth, mesh, surface, glow } of props) {
      const fade = cap((0.86 - Math.cos(yaw - azimuth)) * 4.9, 0, 1)
      mesh.visible = fade > 0
      surface.uniforms.opacity.value = glow.material.uniforms.opacity.value = fade
    }
    tip.mesh.rotation.y = yaw + Math.sin(clock * 0.68) * 0.5
    ornaments.draw(yaw, clock)
    heaven.position.copy(camera.position)
    heaven.material.uniforms.clock.value = clock
    heaven.material.uniforms.aurora.value = fx.draw(clock, dt)
    for (const g of lights) g.material.uniforms.clock.value = clock
    lens.render(scene)
    if (!$('#welcome').hidden) $('#welcome').hidden = true
    if ((active || !reduced.matches) && !document.querySelector('dialog.reader[open]')) redraw()
  }
  document.addEventListener('visibilitychange', () => {
    last = 0
    redraw()
  })
  reduced.addEventListener('change', redraw)
  window.addEventListener('resize', resize)
  canvas.addEventListener('webglcontextlost', () => {
    suspended = true
    $('#welcome').hidden = false
  })
  canvas.addEventListener('webglcontextrestored', () => {
    suspended = false
    last = 0
    resize()
  })
  resize()
}
try {
  start()
} catch (err) {
  console.error(err)
  $('#welcome p').textContent = '当前设备无法启动 3D 场景'
  $('#welcome a').textContent = '用经典版打开同一棵树'
  for (const elem of document.querySelectorAll<HTMLElement>('header,footer')) elem.hidden = true
}
