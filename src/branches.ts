import { shapes, type Shape, type Wish } from './model'

// Compact tree pages contain just enough information to draw a silhouette.
// One letter per item, plus a new starting ID wherever a deletion leaves a gap.
// Wire codes are append-only. Both colours of gift have their own model.
export type Design = Pick<Wish, 'kind' | 'gift' | 'shape'>
export type Pin = Design & { id: number; author?: string; text?: string }
export const designs: Design[] = [
  { kind: 'message', shape: 'classic', gift: null },
  { kind: 'photo', shape: 'classic', gift: null },
  { kind: 'gift', shape: 'classic', gift: 'meteor' },
  { kind: 'gift', shape: 'classic', gift: 'firework' },
  ...Object.keys(shapes)
    .slice(1)
    .map((shape): Design => ({ kind: 'message', shape: shape as Shape, gift: null })),
  ...Object.keys(shapes)
    .slice(1)
    .map((shape): Design => ({ kind: 'photo', shape: shape as Shape, gift: null })),
]

const codes = {
  message: new Map<Shape, number>(),
  photo: new Map<Shape, number>(),
}
designs.forEach((design, i) => {
  if (design.kind !== 'gift') codes[design.kind].set(design.shape, i)
})
export function designCode(item: Design) {
  if (item.kind === 'gift') return item.gift === 'firework' ? 3 : 2
  if (item.shape && item.shape !== 'classic') return codes[item.kind].get(item.shape) ?? 0
  return item.kind === 'photo' ? 1 : 0
}

export const batchSize = 32768
export interface BranchPage {
  runs: number[]
  marks: string
}

export type Change = { id: number; code: number } // A negative code removes the item.

export function encode(rows: Iterable<Design & { id: number }>): BranchPage {
  const runs: number[] = []
  let next = 0,
    marks = ''
  for (const row of rows) {
    if (row.id !== next) runs.push(marks.length, row.id)
    marks += String.fromCharCode(65 + designCode(row))
    next = row.id - 1
  }
  return { runs, marks }
}

export function decode({ runs, marks }: BranchPage) {
  const ids = new Float64Array(marks.length)
  const codes = new Uint8Array(marks.length)
  let run = 0,
    id = 0
  for (let i = 0; i < marks.length; i++) {
    if (runs[run] === i) {
      id = runs[run + 1]
      run += 2
    }
    const index = marks.length - 1 - i
    ids[index] = id--
    codes[index] = marks.charCodeAt(i) - 65
  }
  return { ids, codes }
}
export type Branches = ReturnType<typeof decode>
