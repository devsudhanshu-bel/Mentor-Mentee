import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  // Public uploads (e.g. /uploads/avatars/...) are stored as relative URLs and
  // served by the backend. Forward them in dev so <img src="/uploads/..."> works.
  let backendOrigin = 'http://localhost:5000'
  try {
    if (env.VITE_API_URL) backendOrigin = new URL(env.VITE_API_URL).origin
  } catch {
    // keep the default
  }

  return {
    // Production builds drop console.log/info/debug calls so personal data
    // is never logged in the browser. console.error/warn are kept.
    // (Vite 8 bundles with Rolldown, so this is a treeshake option.)
    build: {
      rolldownOptions: {
        treeshake:
          mode === 'production'
            ? { manualPureFunctions: ['console.log', 'console.info', 'console.debug'] }
            : undefined,
      },
    },
    plugins: [
      react(),
      tailwindcss(),
    ],
    worker: { format: 'es' },
    server: {
      proxy: {
        '/uploads': { target: backendOrigin, changeOrigin: true },
      },
    },
  }
})
