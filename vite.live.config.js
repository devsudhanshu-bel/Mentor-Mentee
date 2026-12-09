import { defineConfig } from "vite";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Faithful copy of the public production frontend, with local API forwarding.
// This is a REFERENCE preview. For editable React HMR, use npm run dev.
const root = fileURLToPath(new URL("./live-release/", import.meta.url));
export default defineConfig({
  root: path.resolve(root),
  publicDir: false,
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": { target: "http://127.0.0.1:5000", changeOrigin: true },
      "/socket.io": { target: "http://127.0.0.1:5000", changeOrigin: true, ws: true },
    },
  },
});
