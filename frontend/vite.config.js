import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

const backend = process.env.DESORA_DEV_API || 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    host: '127.0.0.1',
    proxy: {
      '/api': backend,
      '/django-admin': backend,
      '/static': backend,
      '/media': backend,
    },
  },
})
