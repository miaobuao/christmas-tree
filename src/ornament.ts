import { isCharm, type Charm, isShape, type Ornament, type Wish } from './model'

export function pendant(wish: Wish): Ornament | undefined {
  return wish.kind !== 'gift' && isShape(wish.shape) && wish.shape !== 'classic' ? wish.shape : undefined
}

// One drawing for the picker, the illustrated tree, the book and the close-up.
// The photograph is a separate image so it can be viewed outside the circular crop.
let serial = 0
const radial = (count: number, part: string) =>
  Array.from(
    { length: count },
    (_, i) => `<g transform="rotate(${(360 * i) / count} 100 100)">${part}</g>`,
  ).join('')

function outline(shape: Ornament, gold: string, cold: string, red: string) {
  if (shape === 'ball')
    return `
    <rect x="82" y="3" width="36" height="23" rx="6" fill="${gold}" stroke="#ffebac"/>
    <circle cx="100" cy="100" r="87" fill="${red}" stroke="#ffc276" stroke-width="1.5"/>
    <path d="M22 91Q34 12 115 20Q56 25 22 91" fill="#fff6c8" opacity=".72"/>
    <path d="M179 122Q137 211 52 165Q124 198 179 122" fill="#ff824b" opacity=".86"/>
    <g fill="${gold}">${radial(16, '<path d="M100 23l3 8 -3 7 -3 -7Z"/><circle cx="114" cy="31" r="1.8"/>')}</g>
    <ellipse cx="58" cy="36" rx="17" ry="6" transform="rotate(-32 58 36)" fill="#fffbdd" opacity=".88"/>
    <circle cx="35" cy="56" r="4" fill="white"/>`
  if (shape === 'star')
    return radial(
      5,
      `
    <path d="M66 53L100 2L134 53L100 100Z" fill="${gold}"/>
    <path d="M100 2L134 53L100 100Z" fill="#903604" opacity=".48"/>
    <path d="M66 53L100 2L134 53M100 2V55" fill="none" stroke="#fff1b1" stroke-width="2"/>
    <path d="M77 53L100 17L122 53" fill="none" stroke="#fff5ad" stroke-width="1.5"/>
    <path d="M100 22l4 11 -4 8 -4 -8Z" fill="white"/>`,
    )
  return radial(
    6,
    `
    <path d="M100 5V58M77 16l23 21 23-21M70 39l30 17 30-17" fill="none" stroke="#46729b" stroke-width="11" stroke-linejoin="round"/>
    <path d="M100 5V58M77 16l23 21 23-21M70 39l30 17 30-17" fill="none" stroke="${cold}" stroke-width="8" stroke-linecap="round"/>
    <path d="M100 2V49M77 14l23 21 23-21" fill="none" stroke="white" stroke-width="2"/>
    <path d="M100 1l7 11 -7 10 -7-10Z" fill="${cold}" stroke="white"/>
    <circle cx="68" cy="39" r="5" fill="${gold}"/>`,
  )
}

export function ornamentArt(
  shape: Ornament,
  photo?: string,
  extra = '',
  miniature?: (type: Charm) => string,
) {
  if (isCharm(shape)) {
    const src = miniature ? miniature(shape) : `/miniatures/${shape}.webp`
    return `<span class="toy ${shape} ${extra}"><img alt="" draggable="false" src="${src}"></span>`
  }
  const id = 'gem' + ++serial
  const gold = `url(#${id}g)`,
    cold = `url(#${id}i)`,
    red = `url(#${id}r)`
  const rim = shape === 'snow' ? cold : gold
  const r = shape === 'ball' ? 54 : 45
  return `<span class="jewel ${shape} ${extra}" style="--diameter:${r}%">
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <linearGradient id="${id}g" x2=".85" y2=".55">
          <stop stop-color="#99501b"/><stop offset=".18" stop-color="#ffcd62"/><stop offset=".32" stop-color="#fffed8"/><stop offset=".5" stop-color="#f4ad37"/><stop offset=".68" stop-color="#ae5412"/><stop offset=".83" stop-color="#ffea94"/><stop offset="1" stop-color="#ffcb4f"/>
        </linearGradient>
        <linearGradient id="${id}i" x2="1" y2=".7">
          <stop stop-color="#daffff"/><stop offset=".23" stop-color="#5db8ed"/><stop offset=".52" stop-color="#fff"/><stop offset=".83" stop-color="#7bcbf6"/><stop offset="1" stop-color="#f1ffff"/>
        </linearGradient>
        <radialGradient id="${id}r" cx=".31" cy=".19" r=".84">
          <stop stop-color="#fff0b8"/><stop offset=".115" stop-color="#ff5851"/><stop offset=".35" stop-color="#d20b20"/><stop offset=".62" stop-color="#940320"/><stop offset=".84" stop-color="#48031d"/><stop offset=".96" stop-color="#bb1121"/><stop offset="1" stop-color="#ff932a"/>
        </radialGradient>
      </defs>
      ${outline(shape, gold, cold, red)}
      <circle cx="100" cy="100" r="${r + 7}" fill="${rim}" stroke="#fff7bf" stroke-width="1.4"/>
      <circle cx="100" cy="100" r="${r + 2}" fill="${shape === 'ball' ? red : '#13345a'}" stroke="#79431f" stroke-width="2"/>
      ${
        photo
          ? ''
          : `<g stroke="#ad5b20" stroke-width="1.6" stroke-linejoin="round">
        <rect x="66" y="78" width="68" height="44" rx="3" fill="#fff1bf"/>
        <path d="M66 121l34-27 34 27M66 79l34 26 34-26" fill="#fff7de"/>
        <circle cx="100" cy="103" r="9" fill="${red}"/>
        <path d="M100 97l2 4 4 1 -4 2 -2 5 -2-5 -4-2 4-1Z" fill="#ffdf84" stroke="none"/></g>`
      }
    </svg>
    ${photo ? `<img draggable="false" src="${photo}" alt="">` : ''}
  </span>`
}
