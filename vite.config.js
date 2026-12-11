import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => ({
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
}))
