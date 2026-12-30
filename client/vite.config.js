import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Many pages read import.meta.env.VITE_API_URL directly. Without a .env
  // file that used to become "undefined/api/..." and every request failed
  // locally. Default to the local backend; .env / .env.production override.
  const apiUrl = env.VITE_API_URL || 'http://localhost:5000'

  return {
    plugins: [react(), tailwindcss()],
    base: '/',
    define: {
      'import.meta.env.VITE_API_URL': JSON.stringify(apiUrl),
    },
    server: { port: 5173 },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom'],
            charts: ['recharts'],
            motion: ['framer-motion'],
            icons: ['lucide-react']
          }
        }
      }
    }
  }
})
