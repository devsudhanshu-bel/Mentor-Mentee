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
    plugins: [
      react(),
      tailwindcss(),
    ],
    server: {
      proxy: {
        '/uploads': { target: backendOrigin, changeOrigin: true },
      },
    },
  }
})
