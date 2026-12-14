export const kinds = { message: '留言', photo: '照片', gift: '礼物' }
export const shows = { firework: '星光烟花', aurora: '冬夜极光', meteor: '流星雨' }

export const shapes = { classic: '默认', ball: '琉璃球', star: '金星', snow: '雪花' } as const
export type Shape = keyof typeof shapes
export type Ornament = Exclude<Shape, 'classic'>
export function isShape(value: string): value is Shape {
  return Object.hasOwn(shapes, value)
}

export type Kind = keyof typeof kinds
export type Show = keyof typeof shows
export type Filter = Kind | 'all' | 'mine'

export interface Wish {
  id: number
  kind: Kind
  shape: Shape
  author: string
  text: string
  gift: Show | null
  created: number
  mine: boolean
}

export interface Page {
  items: Wish[]
  more: boolean
  total: number
}

export const limits = { author: 20, text: 280, photo: 900 * 1024, thumb: 64 * 1024 }
