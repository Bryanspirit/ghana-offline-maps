import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/gss': {
        target: 'https://statsbank.statsghana.gov.gh/api/v1/en',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/gss/, ''),
      }
    }
  }
})
