import { fileURLToPath } from "node:url";
import { mapFile, mapFiles } from "./maps";
import { defineConfig } from "vite";
const port = Number(process.env.VITE_PORT ?? process.env.WORLD_XMU_VITE_PORT ?? 5298);
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  clearScreen: false,
  plugins: [
    {
      name: "game-entry-preloads",
      apply: "build",
      transformIndexHtml(_html, { chunk, bundle }) {
        if (chunk?.name !== "main" || !bundle) return;
        const files = new Set<string>();
        function visit(file: string) {
          if (
            !bundle ||
            !chunk ||
            files.has(file) ||
            chunk.imports.includes(file) ||
            file === chunk.fileName
          )
            return;
          const source = bundle[file];
          if (source?.type !== "chunk") return;
          files.add(file);
          source.imports.forEach(visit);
        }
        for (const name of chunk.dynamicImports) {
          const item = bundle[name];
          if (item?.type === "chunk" && item.name === "App") visit(name);
        }
        return [...files].map((file) => ({
          tag: "link",
          attrs: { rel: "modulepreload", crossorigin: "", href: "/" + file },
        }));
      },
    },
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
