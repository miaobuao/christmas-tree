import { BoxGeometry, CanvasTexture, Mesh, ShaderMaterial } from 'three'
import { $ } from '../dom'

type Format = 'letter' | 'tag' | 'caption'

// Only the ink and grain are rasterized. Both faces and the cut edge of
// the stock are lit in camera space, including the curl along the folds.
function paper(texture: CanvasTexture, format: Format) {
  const geo = new BoxGeometry(1, 1, 0.009, 36, 16, 1)
  const pos = geo.attributes.position
  if (format !== 'caption') {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i)
      const bend = 0.04 * x * x + 0.004 * Math.cos(y * 6) + 0.003 * Math.sin(x * 12 + y * 3)
      // Extend just the blank bottom margin into the pocket.
      if (format === 'letter' && y < -0.31) pos.setY(i, y + 3.53 * (y + 0.31))
      pos.setZ(i, pos.getZ(i) + bend)
    }
    geo.computeVertexNormals()
  }
  const ink = new ShaderMaterial({
    uniforms: { map: { value: texture }, pocket: { value: format === 'letter' ? 1 : 0 } },
    vertexShader: `
      varying vec2 coord;
      varying vec3 n;
      varying float edge;
      void main(){
        coord=uv;
        // Identify cut edges in the stock's local space. Perspective and
        // camera rotation must never replace the ink with the edge color.
        edge=1.-step(.5,abs(normal.z));
        n=normalize(normalMatrix*normal);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D map;
      uniform float pocket;
      varying vec2 coord;
      varying vec3 n;
      varying float edge;
      void main(){
        vec3 normal=normalize(n);
        vec3 color=texture2D(map,coord).rgb;
        if(edge>.5) color=vec3(.71,.52,.28);
        float light=.855+.182*max(0.,dot(normal,normalize(vec3(-.4,.7,1.))));
        float shade=mix(1.,.64+.36*smoothstep(.04,.33,coord.y),pocket);
        gl_FragColor=vec4(color*light*shade,1.);
      }
    `,
  })
  return new Mesh(geo, ink)
}

function rule(pen: CanvasRenderingContext2D, width: number, height: number, format: Format) {
  const stock = pen.createLinearGradient(0, 0, width * 0.31, height)
  stock.addColorStop(0, '#fffdf1')
  stock.addColorStop(0.52, '#fff2d8')
  stock.addColorStop(1, '#efcd98')
  pen.fillStyle = stock
  pen.fillRect(0, 0, width, height)
  if (format === 'caption') return
  pen.strokeStyle = '#bd8848'
  pen.lineWidth = 3
  pen.strokeRect(27, 24, width - 54, height - 48)
  pen.lineWidth = 1.5
  pen.strokeRect(37, 34, width - 74, height - 68)
  for (const x of [36, width - 36]) {
    for (const y of [34, height - 34]) {
      pen.save()
      pen.translate(x, y)
      pen.rotate(Math.PI / 4)
      pen.fillStyle = '#c88e40'
      pen.fillRect(-11, -11, 22, 22)
      pen.fillStyle = '#fce8ba'
      pen.fillRect(-5, -5, 10, 10)
      pen.restore()
    }
  }
  pen.save()
  pen.translate(width / 2, 69)
  pen.fillStyle = '#af753d'
  for (const s of [-1, 1]) {
    pen.fillRect(s * 39, 0, s * 115, 2)
    pen.fillRect(s * 166, -3, 6, 6)
  }
  for (let i = 0; i < 8; i++) {
    pen.rotate(Math.PI / 4)
    pen.beginPath()
    pen.moveTo(0, -(i % 2 ? 28 : 17))
    pen.lineTo(7, 0)
    pen.lineTo(-7, 0)
    pen.fill()
  }
  pen.restore()
}

function wrap(pen: CanvasRenderingContext2D, text: string, limit: number) {
  const rows: string[] = []
  const segments =
    typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
      : undefined
  for (const line of text.split('\n')) {
    let row = ''
    const chars = segments ? Array.from(segments.segment(line), (part) => part.segment) : Array.from(line)
    for (const char of chars) {
      if (row && pen.measureText(row + char).width > limit) {
        rows.push(row)
        row = ''
      }
      row += char
    }
    rows.push(row)
  }
  return rows
}

export function stationery(text: string, format: Format, nav: HTMLElement, refresh: () => void) {
  const canvas = document.createElement('canvas')
  const width = (canvas.width = 1200)
  const height = (canvas.height = format === 'letter' ? 795 : format === 'tag' ? 524 : 286)
  const context = canvas.getContext('2d')!
  const texture = new CanvasTexture(canvas)
  texture.anisotropy = 4
  const mesh = paper(texture, format)
  const font = getComputedStyle(document.documentElement).getPropertyValue('--pen')
  const prev = $<HTMLButtonElement>('.prev', nav),
    next = $<HTMLButtonElement>('.next', nav)
  const label = $('span', nav)
  const caption = format === 'caption'
  const rows = caption ? 2 : format === 'letter' ? 5 : 4
  let page = 0,
    disposed = false
  function paint() {
    rule(context, width, height, format)
    const max = caption ? 1150 : 1048
    let size = caption ? 103 : format === 'letter' ? 99 : 90
    let lines: string[]
    for (;;) {
      context.font = `400 ${size}px ${font}`
      lines = wrap(context, text, max)
      if (lines.length <= rows - 1 || size <= 64) break
      size -= 4
    }
    const pages = Math.ceil(lines.length / rows)
    page = Math.min(page, pages - 1)
    const visible = lines.slice(page * rows, (page + 1) * rows)
    const lineHeight = Math.min((caption ? height - 24 : height - 160) / visible.length, size * 1.48)
    const middle = caption ? height * 0.5 : format === 'letter' ? height * 0.46 : height * 0.556
    context.textBaseline = 'middle'
    context.textAlign = 'center'
    context.fillStyle = '#30253b'
    visible.forEach((line, i) =>
      context.fillText(line, width / 2, middle + (i - (visible.length - 1) * 0.5) * lineHeight, max),
    )
    texture.needsUpdate = true
    nav.hidden = pages <= 1
    prev.disabled = page === 0
    next.disabled = page === pages - 1
    label.textContent = `${page + 1} / ${pages}`
  }
  prev.onclick = () => {
    page--
    paint()
    refresh()
  }
  next.onclick = () => {
    page++
    paint()
    refresh()
  }
  paint()
  // Reflow once the user's actual glyphs have arrived, including CJK fonts.
  void document.fonts
    .load('400 72px LetterInk', text)
    .then(() => {
      if (disposed) return
      paint()
      refresh()
    })
    .catch(() => {})
  return {
    mesh,
    dispose() {
      disposed = true
      mesh.geometry.dispose()
      mesh.material.dispose()
      texture.dispose()
    },
  }
}
