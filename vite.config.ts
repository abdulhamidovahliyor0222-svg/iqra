import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Deployed to Cloudflare Pages at the site root (kiip-uzbek-prep.pages.dev)
export default defineConfig({
  base: '/',
  plugins: [react()],
  build: { outDir: 'dist', sourcemap: false },
})
