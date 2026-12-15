import {
  DepthTexture,
  DoubleSide,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  Scene,
  WebGLRenderTarget,
  type WebGLRenderer,
  type ShaderMaterial,
} from 'three'
import { polar, V } from './geometry'

function smooth(low: number, high: number, value: number) {
  const x = Math.max(0, Math.min(1, (value - low) / (high - low)))
  return x * x * (3 - 2 * x)
}

// The village keeps the visitor's civil time. Its winter day is art directed,
// without needing coordinates or a location permission.
export function winterLight(hour: number, show = 0) {
  const daylight = smooth(5.85, 8.22, hour) * (1 - smooth(16.05, 18.32, hour)) * (1 - show)
  const twilight = Math.sin(Math.PI * daylight)
  const sunHeight = Math.sin(((hour - 7.08) * Math.PI) / 10.11) * 0.75
  const sun = polar(Math.PI + (12.1 - hour) * 0.246, sunHeight, 1).normalize()
  const nightHour = hour < 12 ? hour + 24 : hour
  const moon = polar(
    Math.PI - 0.315 + (nightHour - 19) * 0.109,
    0.225 + 0.225 * Math.cos((nightHour - 24) * 0.29),
    1,
  ).normalize()
  const elevation = smooth(0.025, 0.31, daylight)
  const light = moon.clone().lerp(sun, elevation)
  const direction = light
  direction.y = Math.max(0.32, direction.y)
  direction.normalize()
  return { daylight, twilight, sun, moon, direction }
}

// Only static meshes cast into the cached depth pass. An orbit, a flame or
// a snowfall can animate freely without redrawing the shadow map every frame.
export function atmosphere(
  renderer: WebGLRenderer,
  casters: Mesh[],
  surfaces: ShaderMaterial[],
  sky: ShaderMaterial,
) {
  const resolution = innerWidth < 760 ? 1536 : 2048
  const depth = new DepthTexture(1, 1)
  const buffer = new WebGLRenderTarget(1, 1, { depthTexture: depth })
  const world = new Scene()
  const solid = new MeshBasicMaterial({ side: DoubleSide, colorWrite: false })
  const shadows = casters.map((source) => new Mesh(source.geometry, solid))
  world.add(...shadows)
  const view = new OrthographicCamera(-18, 18, 18, -18, 0.1, 95)
  const matrix = new Matrix4()
  const direction = V()
  const time = { solarColor: { value: V() }, daylight: { value: 0 }, twilight: { value: 0 } }
  const lighting = {
    ...time,
    lightAxis: { value: direction },
    lightProjection: { value: matrix },
    shadowAtlas: { value: null as DepthTexture | null },
    texel: { value: 0 },
  }
  for (const material of surfaces) Object.assign(material.uniforms, lighting)
  Object.assign(sky.uniforms, time)
  let mix = 0
  let revision = 0
  let previous = -1
  let current = winterLight(0)
  function update(date: Date, dark: boolean, dt: number) {
    const to = dark ? 1 : 0
    const blend = to > mix ? Math.min(to, mix + dt * 1.45) : Math.max(to, mix - dt * 0.79)
    const second = date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds()
    if (second === previous && mix === blend) return current
    mix = blend
    previous = second
    const light = (current = winterLight(second / 3600, mix))
    const airMass = 1 / Math.sqrt(0.00135 + Math.max(0, light.sun.y) ** 2)
    time.solarColor.value.set(1, Math.exp(-0.041 * airMass), Math.exp(-0.106 * airMass))
    if (time.daylight.value !== light.daylight) revision++
    time.daylight.value = light.daylight
    time.twilight.value = light.twilight
    sky.uniforms.moon.value.copy(light.moon)
    sky.uniforms.sun.value.copy(light.sun)
    if (direction.distanceToSquared(light.direction) > 0.00006) {
      revision++
      direction.copy(light.direction)
      if (!lighting.texel.value) return light
      view.position.copy(direction).multiplyScalar(43)
      view.position.y += 3
      view.lookAt(0, 3, 0)
      view.updateMatrixWorld()
      matrix.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse)
      renderer.setRenderTarget(buffer)
      renderer.render(world, view)
      renderer.setRenderTarget(null)
    }
    return light
  }
  return {
    update,
    get revision() {
      return revision
    },
    release() {
      buffer.dispose()
      solid.dispose()
    },
    reset(scale: number) {
      // Rebind changed meshes before releasing the previous shadow atlas.
      shadows.forEach((shadow, i) => {
        shadow.geometry = casters[i].geometry
      })
      const size = resolution * scale
      if (size) buffer.setSize(size, size)
      else buffer.dispose()
      lighting.shadowAtlas.value = size ? depth : null
      lighting.texel.value = size ? 1 / size : 0
      previous = -1
      direction.set(0, 0, 0)
    },
  }
}
