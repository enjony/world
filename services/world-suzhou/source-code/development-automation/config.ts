import { regionAssets } from "./region-assets";
import { engineChunks } from "./engine";
import { cityAssets } from "./assets";
import { resolve } from "node:path";
import type { InlineConfig } from "vite";

export const root = resolve(import.meta.dir, "../..");
export const web = resolve(root, "source-code/frontend-web-ux");
export const client = resolve(root, "dist/client");
export const site = process.env.WORLD_SUZHOU_ORIGIN ?? "https://world-suzhou.leikunx.com";
export const options: InlineConfig = {
  root: web,
  configFile: false,
  envFile: false,
  appType: "mpa",
  resolve: {
    alias: [{ find: /^three$/, replacement: resolve(root, "node_modules/three/src/Three.js") }],
  },
  plugins: [
    cityAssets(root),
    regionAssets(root),
    {
      name: "suzhou-entry",
      transformIndexHtml: (html) => html.replaceAll("%ORIGIN%", site),
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url && /^\/map(?:\.html)?(?:\?|$)/.test(req.url))
            req.url = req.url.replace(/^\/map(?:\.html)?/, "/index.html");
          if (req.url && /^\/sky-view\/?(?:\?|$)/.test(req.url))
            req.url = req.url.replace(/^\/sky-view\/?/, "/white.html");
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
    rollupOptions: {
      input: { index: resolve(web, "index.html"), white: resolve(web, "white.html") },
      output: { manualChunks: engineChunks(), onlyExplicitManualChunks: true },
    },
  },
  server: {
    host: "127.0.0.1",
    port: Number(process.env.WORLD_SUZHOU_WEB_PORT ?? 5308),
    strictPort: true,
    fs: { allow: [root] },
    proxy: { "/api/": "http://127.0.0.1:" + (process.env.PORT ?? 3032) },
  },
};
