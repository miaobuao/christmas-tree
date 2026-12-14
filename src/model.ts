export const kinds = { message: '留言', photo: '照片', gift: '礼物' }
export const shows = { firework: '星光烟花', aurora: '冬夜极光', meteor: '流星雨' }

export const charms = {
  candy: '糖果棒',
  ginger: '姜饼人',
  deer: '麋鹿',
  santa: '圣诞老人',
  hat: '圣诞帽',
  stocking: '圣诞袜',
  bell: '铃铛',
  snowman: '雪人',
  mitten: '手套',
  wreath: '花环',
  drum: '小鼓',
  horse: '木马',
} as const
export type Charm = keyof typeof charms
export function isCharm(value: string): value is Charm {
  return Object.hasOwn(charms, value)
}
export const shapes = { classic: '默认', ball: '琉璃球', star: '金星', snow: '雪花', ...charms } as const
export type Shape = keyof typeof shapes
export type Ornament = Exclude<Shape, 'classic'>
export function isShape(value: string): value is Shape {
  return Object.hasOwn(shapes, value)
}

// The scale includes empty space in the silhouette. A fine hook needs
// a little more height than a solid disk to read at the same distance.
export function hangingScale(shape: Shape, kind: Kind) {
  if (!shape || shape === 'classic') return kind === 'photo' ? 0.72 : kind === 'message' ? 0.76 : 0.74
  switch (shape) {
    case 'candy':
      return 0.7
    case 'ball':
    case 'star':
    case 'drum':
    case 'wreath':
      return 0.53
    case 'snow':
    case 'bell':
    case 'hat':
      return 0.57
    default:
      return 0.62
  }
}

export type Kind = keyof typeof kinds
export type Show = keyof typeof shows
export type Filter = Kind | 'all'

export interface Wish {
  id: number
  kind: Kind
  shape: Shape
  author: string
  text: string
  gift: Show | null
  created: number
}

export interface Page {
  name?: string
  treeCreated?: string
  items: Wish[]
  more: boolean
  total: number
}

export const limits = { name: 24, author: 20, text: 280, photo: 900 * 1024, thumb: 64 * 1024 }
