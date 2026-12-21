import { fileURLToPath } from "node:url";
import { mapFile, mapFiles } from "./maps";
import { defineConfig } from "vite";
const port = Number(process.env.VITE_PORT ?? process.env.WORLD_XMU_VITE_PORT ?? 5298);
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  clearScreen: false,
  plugins: [
    {
      name: "campus-map-downloads",
      configureServer(server) {
        for (const file of mapFiles) {
          server.middlewares.use("/assets/" + file, (_req, res) => {
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.end(mapFile(file));
          });
        }
      },
    },
  ],
  server: {
    host: "127.0.0.1",
    port,
    strictPort: true,
    hmr: { port },
    proxy: { "/api": { target: "http://127.0.0.1:" + (process.env.PORT ?? 3022) } },
  },
  build: {
    outDir: fileURLToPath(new URL("../../dist/client", import.meta.url)),
    emptyOutDir: true,
  },
});
