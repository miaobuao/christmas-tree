import {
  DynamicDrawUsage,
  InstancedMesh,
  type BufferGeometry,
  type Material,
  type Matrix4,
  type Scene,
} from 'three'

// A rigid part is drawn once per geometry, regardless of how many wishes use
// it. Photos and handwriting still live on the individual moving frames.
export function instances(scene: Scene, material: Material) {
  const batches = new Map<BufferGeometry, InstancedMesh>()

  function begin() {
    for (const batch of batches.values()) batch.count = 0
  }
  function add(geometry: BufferGeometry, matrix: Matrix4) {
    let batch = batches.get(geometry)
    if (!batch || batch.count === batch.instanceMatrix.count) {
      const old = batch
      const capacity = old ? old.count * 2 : 4
      batch = new InstancedMesh(geometry, material, capacity)
      batch.instanceMatrix.setUsage(DynamicDrawUsage)
      batch.count = old?.count ?? 0
      batch.frustumCulled = false
      if (old) {
        batch.instanceMatrix.array.set(old.instanceMatrix.array)
        old.removeFromParent()
        old.dispose()
      }
      batches.set(geometry, batch)
      scene.add(batch)
    }
    batch.setMatrixAt(batch.count++, matrix)
  }
  function end() {
    for (const batch of batches.values()) {
      batch.visible = batch.count > 0
      if (batch.visible) batch.instanceMatrix.needsUpdate = true
    }
  }
  return { begin, add, end }
}
