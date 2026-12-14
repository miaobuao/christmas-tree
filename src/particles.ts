import { skyFragment, skyVertex } from './aurora'
import type { View } from './scene'
import { portrait } from './dom'

// One point per particle. Position, radius, color and lens profile share a
// streaming buffer so an entire frame needs only a single draw call.
export const Snow = 0,
  Glow = 1,
  Star = 2,
  Bokeh = 3,
  Dust = 4
const stride = 7
const vertex = `#version 300 es
layout(location=0) in vec3 pos;
layout(location=1) in vec4 style;
uniform vec3 screen;
out vec3 color;
flat out int shape;
void main() {
  vec2 p = pos.xy / screen.xy;
  gl_Position = vec4(2.0 * p.x - 1.0, 1.0 - 2.0 * p.y, 0., 1.);
  gl_PointSize = max(1., pos.z * screen.z);
  color = style.rgb;
  shape = int(style.a);
}`
const fragment = `#version 300 es
precision highp float;
in vec3 color;
flat in int shape;
out vec4 result;
void main() {
  vec2 p = abs(gl_PointCoord * 2. - 1.);
  float r = dot(p, p);
  if (r > 1.) discard;
  float light;
  if (shape == 0) {
    light = .8 * exp(-3.8 * r) + .2 * exp(-18. * r);
  } else if (shape == 1) {
    light = .26 * exp(-3.6 * r) + .44 * exp(-12. * r) + .3 * exp(-56. * r);
  } else if (shape == 2) {
    float d = min(p.x, p.y);
    float arm = exp(-115. * d) * (1. - sqrt(r));
    light = arm * 1.7 + .9*exp(-380.*r) + .24*exp(-15.*r);
  } else if (shape == 3) {
    light = (1.-smoothstep(.4,1.,r)) * (.6 + .35 * r);
  } else {
    light = 1.-smoothstep(.06,1.,r);
  }
  result = vec4(color * light, 1.);
}`

function makeProgram(gl: WebGL2RenderingContext, vert = vertex, frag = fragment) {
  const program = gl.createProgram()!
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, frag],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader)!)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program)!)
  return program
}

function gpu(gl: WebGL2RenderingContext, data: Float32Array) {
  const program = makeProgram(gl)
  let curtains: WebGLProgram | undefined
  const screen = gl.getUniformLocation(program, 'screen')
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.STREAM_DRAW)
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride * 4, 0)
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride * 4, 12)
  gl.enableVertexAttribArray(0)
  gl.enableVertexAttribArray(1)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE)
  return (end: number, width: number, height: number, pixel: number, view: View, aurora: number) => {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (aurora >= 0 && aurora < 10) {
      curtains ??= makeProgram(gl, skyVertex, skyFragment)
      gl.useProgram(curtains)
      gl.uniform3f(
        gl.getUniformLocation(curtains, 'sky'),
        aurora,
        gl.drawingBufferHeight,
        Number(portrait.matches),
      )
      gl.uniform4f(
        gl.getUniformLocation(curtains, 'frame'),
        view.x * pixel,
        view.y * pixel,
        view.w * pixel,
        view.h * pixel,
      )
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.useProgram(program)
    }
    if (!end) return
    gl.uniform3f(screen, width, height, pixel)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, end)
    gl.drawArrays(gl.POINTS, 0, end / stride)
  }
}

// Low-power fallback. Reuse a tiny atlas of soft sprites instead of allocating
// radial gradients for every snowflake in every frame.
function software(canvas: HTMLCanvasElement, data: Float32Array) {
  const ctx = canvas.getContext('2d', { alpha: false })!
  const atlas = new Map<number, HTMLCanvasElement>()
  function sprite(shape: number, tone: number) {
    const key = shape * 10 + tone
    if (atlas.has(key)) return atlas.get(key)!
    const tile = document.createElement('canvas')
    tile.width = tile.height = 80
    const g = tile.getContext('2d')!
    const rgb = ['197,220,255', '255,181,76', '255,244,204', '255,118,151', '135,255,218'][tone]
    const gradient = g.createRadialGradient(40, 40, 0, 40, 40, 40)
    gradient.addColorStop(0, `rgba(${rgb},1)`)
    gradient.addColorStop(0.4, `rgba(${rgb},${shape === Glow || shape === Star ? 0.2 : 0.65})`)
    gradient.addColorStop(1, `rgba(${rgb},0)`)
    g.fillStyle = gradient
    g.fillRect(0, 0, 80, 80)
    if (shape === Star) {
      g.fillStyle = '#fffbe8'
      g.beginPath()
      g.moveTo(40, 0)
      for (const [x, y] of [
        [42, 38],
        [80, 40],
        [42, 42],
        [40, 80],
        [38, 42],
        [0, 40],
        [38, 38],
      ])
        g.lineTo(x, y)
      g.fill()
    }
    atlas.set(key, tile)
    return tile
  }
  return (end: number, width: number, height: number, pixel: number) => {
    ctx.setTransform(pixel, 0, 0, pixel, 0, 0)
    ctx.clearRect(0, 0, width, height)
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < end; i += stride) {
      const r = data[i + 3],
        g = data[i + 4],
        b = data[i + 5],
        size = data[i + 2]
      const tone = g > r && g > b ? 4 : b > r ? 0 : g < b ? 3 : b < r * 0.51 ? 1 : 2
      ctx.globalAlpha = Math.min(1, Math.max(r, g, b))
      ctx.drawImage(sprite(data[i + 6], tone), data[i] - size / 2, data[i + 1] - size / 2, size, size)
    }
  }
}

export type RGB = readonly [number, number, number]
export function particles(canvas: HTMLCanvasElement) {
  const data = new Float32Array(24000 * stride)
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    powerPreference: 'low-power',
  })
  let draw = gl ? gpu(gl, data) : software(canvas, data)
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault())
  canvas.addEventListener('webglcontextrestored', () => {
    if (gl) draw = gpu(gl, data)
  })
  let width = 0,
    height = 0,
    pixel = 1,
    end = 0
  function resize() {
    width = innerWidth
    height = innerHeight
    pixel = Math.min(devicePixelRatio, gl ? 2 : 1.35, Math.sqrt(3300000 / (width * height)))
    canvas.width = Math.round(width * pixel)
    canvas.height = Math.round(height * pixel)
  }
  resize()
  window.addEventListener('resize', resize)
  function put(x: number, y: number, size: number, rgb: RGB, brightness: number, shape = Dust) {
    if (
      brightness < 0.012 ||
      x < -size ||
      y < -size ||
      x > width + size ||
      y > height + size ||
      end >= data.length
    )
      return
    data[end++] = x
    data[end++] = y
    data[end++] = size
    data[end++] = rgb[0] * brightness
    data[end++] = rgb[1] * brightness
    data[end++] = rgb[2] * brightness
    data[end++] = shape
  }
  return {
    put,
    hasGPU: Boolean(gl),
    flush(view: View, aurora: number) {
      draw(end, width, height, pixel, view, aurora)
      end = 0
    },
  }
}
