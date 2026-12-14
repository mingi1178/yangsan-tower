import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 690,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules\/three\// },
            { name: 'plans', test: /\/data\/overrides\// },
            { name: 'scene', test: /\/src\/(?:world\/|sim\/|model\.ts$)/ },
          ],
        },
      },
    },
  },
})
