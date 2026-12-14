import { score, type Challenge } from './work'

// Yield between batches. A phone can stop this Worker without touching WebGL.
self.onmessage = async ({ data: { seed, bits } }: MessageEvent<Challenge>) => {
  const batch = 64
  for (let start = 0; ; start += batch) {
    const proofs = Array.from({ length: batch }, (_, i) => seed + ':' + (start + i))
    const results = await Promise.all(proofs.map(score))
    const index = results.findIndex((value) => value >= bits)
    if (index >= 0) {
      self.postMessage(proofs[index])
      return
    }
  }
}
