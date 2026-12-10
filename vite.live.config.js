import { defineConfig } from "vite";

// Serve the exact compiled production snapshot from dist, not React source.
// The snapshot is copied there by npm run build:live before preview starts.
export default defineConfig({
  publicDir: false,
  preview: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": { target: "http://127.0.0.1:5000", changeOrigin: true },
      "/socket.io": {
        target: "http://127.0.0.1:5000", changeOrigin: true, ws: true,
      },
    },
  },
});
