import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages serves the project site from https://<user>.github.io/kiip-uzbek-prep/
export default defineConfig({
  base: '/kiip-uzbek-prep/',
  plugins: [react()],
  build: { outDir: 'dist', sourcemap: false },
})
