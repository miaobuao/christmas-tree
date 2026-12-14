import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  build: {
    rolldownOptions: {
      input: {
        classic: resolve(import.meta.dirname, 'index.html'),
        model: resolve(import.meta.dirname, '3d/index.html'),
      },
      // A scene edit should leave the 3D engine in the browser cache.
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /\/three\/build\/three\.core\.js$/ },
            { name: 'three-webgl', test: /\/three\/build\/three\.module\.js$/ },
          ],
        },
      },
    },
  },
})
