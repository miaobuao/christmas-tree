import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    rolldownOptions: {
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
