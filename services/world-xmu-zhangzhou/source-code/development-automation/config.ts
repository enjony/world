import { engineChunks } from "./engine";
import { partsPlugin } from "./parts";
import { resolve } from "node:path";
import type { InlineConfig } from "vite";

export const root = resolve(import.meta.dir, "../..");
export const web = resolve(root, "source-code/frontend-web-ux");
export const client = resolve(root, "dist/client");
export const site =
  process.env.WORLD_XMU_ZHANGZHOU_ORIGIN ?? "https://world-xmu-zhangzhou.leikunx.com";
export const options: InlineConfig = {
  root: web,
  configFile: false,
  envFile: false,
  appType: "mpa",
  resolve: {
    alias: [{ find: /^three$/, replacement: resolve(root, "node_modules/three/src/Three.js") }],
  },
  plugins: [
    partsPlugin(root),
    {
      name: "zhangzhou-entry",
      transformIndexHtml: (html) => html.replaceAll("%ORIGIN%", site),
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url && /^\/campus(?:\.html)?(?:\?|$)/.test(req.url))
            req.url = req.url.replace(/^\/campus(?:\.html)?/, "/index.html");
          next();
        });
      },
    },
  ],
  build: {
    outDir: client,
    emptyOutDir: true,
    target: "es2022",
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 99,
    rollupOptions: { output: { manualChunks: engineChunks(), onlyExplicitManualChunks: true } },
  },
  server: {
    host: "127.0.0.1",
    port: Number(process.env.VITE_PORT ?? 5300),
    strictPort: true,
    fs: { allow: [root] },
    proxy: { "/api/": "http://127.0.0.1:" + (process.env.PORT ?? 3024) },
  },
};
