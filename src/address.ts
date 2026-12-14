// An empty ID always denotes the public tree. An invalid ID must
// never be interpreted as an empty one.
export const idPattern = /^[0-9a-f]{64}$/
export const treePath = (id: string) => (id ? '/t/' + id : '/')
export const apiRoot = (id: string) => (id ? '/api/trees/' + id : '/api')
export const keyType = { name: 'ECDSA', namedCurve: 'P-256' } as const
export const signatureType = { name: 'ECDSA', hash: 'SHA-256' } as const

// Bind each proof to the exact tree, method and resource. Signatures used
// to check a login cannot authorize a deletion.
export const proofBytes = (method: string, path: string, time: string, body = '') =>
  new TextEncoder().encode(['wishing-tree-v1', method, path, time].join('\n') + (body ? '\n' + body : ''))
