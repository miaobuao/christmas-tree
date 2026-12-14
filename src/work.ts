export interface Challenge {
  seed: string
  bits: number
}

const encoder = new TextEncoder()
export async function score(proof: string) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(proof))
  return Math.clz32(new DataView(digest).getUint32(0))
}
