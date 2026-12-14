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
            { name: 'simulation', test: /\/src\/(?:sim\/|world\/batch\.ts|model\.ts)/ },
            {
              name: 'scene',
              test: /\/src\/world\/(?!batch\.ts|district\.ts|edgeways\.ts|municipalApproach\.ts|municipalStadium\.ts|regionalRail\.ts|valleyBridges\.ts|valleyStreets\.ts|riverbeds\.ts|riverside\.ts)/,
            },
          ],
        },
      },
    },
  },
})
