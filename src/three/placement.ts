// Seven staggered tiers, spread across the projected width, with a second
// set of positions facing away from the opening camera.
const front = [
  [-0.54, 6.37],
  [0.59, 6.07],
  [-0.72, 5.51],
  [0.23, 5.31],
  [-0.99, 4.65],
  [-0.22, 4.74],
  [0.85, 4.64],
  [-1.03, 3.82],
  [-0.36, 3.87],
  [0.22, 4.02],
  [1, 3.77],
  [-0.97, 3.06],
  [-0.22, 3.13],
  [0.405, 3.27],
  [1.063, 2.97],
  [-1.044, 2.247],
  [-0.37, 2.37],
  [0.271, 2.452],
  [0.977, 2.181],
  [-1.027, 1.416],
  [-0.505, 1.532],
  [-0.033, 1.657],
  [0.472, 1.512],
  [0.989, 1.318],
]
const order = [9, 4, 14, 16, 1, 22, 7, 6, 12, 3, 18, 20, 0, 17, 11, 10, 5, 23, 2, 15, 8, 21, 13, 19]
// A position is a function of the immutable ID alone. Keep the art-directed
// opening tiers, then scatter further wishes over the entire cone using a
// low-discrepancy R2 sequence. Deletions leave the remaining points intact.
export function branchFor(id: number) {
  const i = id - 1
  const n = i - 2 * front.length
  if (n < 0) {
    const [angle, y] = front[order[i % front.length]]
    return { angle: angle + (i < front.length ? 0 : Math.PI), y, depth: 0.34, size: 1 }
  }
  const g = 1.324717957244746
  const u = (0.25 + n / g) % 1
  const v = (0.5 + n / (g * g)) % 1
  // The lower tiers have longer branches and more surface area.
  const y = 7.8 - Math.sqrt(1.4 ** 2 + (6.6 ** 2 - 1.4 ** 2) * v)
  const depth = 0.3 + 0.135 * ((n * 0.61803398875) % 1)
  const size = 0.46 + 0.33 / Math.sqrt(1 + n / 84)
  return { angle: u * 2 * Math.PI, y, depth, size }
}
