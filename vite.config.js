import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Points at the backend directly when running Vite on the host. Inside the
// frontend-dev container, docker-compose.yml overrides this to the
// container-network hostname (http://backend:4000) — "localhost" in there
// would mean the container itself, not the host or the backend container.
const API_PROXY_TARGET = process.env.API_PROXY_TARGET || 'http://localhost:4000';

// https://vitejs.dev/config/
export default defineConfig({
  // GitHub Pages serves the site under /<repo>/; the Pages workflow sets
  // PAGES_BASE. Everywhere else (dev, Vercel, Docker) it's the domain root.
  base: process.env.PAGES_BASE || '/',
  plugins: [react()],
  test: {
    // Backend has its own test/ dir using node:test, not Vitest — exclude it.
    exclude: ['server/**', 'node_modules/**'],
  },
  server: {
    proxy: {
      '/api/gss': {
        target: 'https://statsbank.statsghana.gov.gh/api/v1/en',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/gss/, ''),
      },
      '/api/districts': {
        target: API_PROXY_TARGET,
        changeOrigin: true,
      },
      '/api/countries': {
        target: API_PROXY_TARGET,
        changeOrigin: true,
      },
      '/api/models': {
        target: API_PROXY_TARGET,
        changeOrigin: true,
      },
      '/api/health': {
        target: API_PROXY_TARGET,
        changeOrigin: true,
      }
    }
  }
})
