import { WebGLRenderer } from 'three'
import { miniatures } from '../src/three/miniatures'

export function render() {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  renderer.setSize(512, 512)
  const result = miniatures(renderer)
  renderer.dispose()
  return result
}
