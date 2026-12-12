import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:3001',
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const moduleId = id.replace(/\\/g, '/')
          if (moduleId.includes('/node_modules/recharts/') || moduleId.includes('/node_modules/d3-') || moduleId.includes('/node_modules/victory-vendor/')) return 'charts'
          if (moduleId.includes('/node_modules/@supabase/')) return 'supabase'
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(moduleId)) return 'react'
        },
      },
    },
  },
})
