import { chunks } from "./chunks";
import { campusAssets } from "./parts";
import { resolve } from "node:path";
import type { InlineConfig } from "vite";
import { pageName, pages, type PageName } from "../frontend-web-ux/src/pages";

export const root = resolve(import.meta.dir, "../..");
export const web = resolve(root, "source-code/frontend-web-ux");
export const client = resolve(root, "dist/client");
export const site = new URL(
  process.env.WORLD_XMU_MALAYSIA_ORIGIN ?? "https://world-xmu-malaysia.leikunx.com",
).origin;
export function pageHTML(template: string, name: PageName) {
  const { title, description, path } = pages[name];
  const url = site + path;
  return template.replace(
    "<!-- campus-page -->",
    `<title>${title}</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${url}" />`,
  );
}
export const options: InlineConfig = {
  root: web,
  configFile: false,
  envFile: false,
  appType: "mpa",
  resolve: {
    alias: [{ find: /^three$/, replacement: resolve(root, "node_modules/three/src/Three.js") }],
  },
  plugins: [
    campusAssets(web),
    {
      name: "malaysia-entry",
      transformIndexHtml: (html, ctx) =>
        ctx.server ? pageHTML(html, pageName(new URL(ctx.originalUrl ?? ctx.path, site))) : html,
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const url = req.url ?? "/";
          const path = url.split("?")[0]!;
          if (path === "/index.html") {
            res.writeHead(308, { Location: "/" + url.slice(path.length) });
            res.end();
            return;
          }
          if (["/campus", "/campus.html", "/sky-view/"].includes(path)) {
            res.writeHead(308, { Location: "/sky-view" + url.slice(path.length) });
            res.end();
            return;
          }
          if (path === "/sky-view") req.url = "/index.html" + url.slice(path.length);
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
      output: { manualChunks: chunks(), onlyExplicitManualChunks: true },
      onwarn(warning, forward) {
        if (warning.code === "CIRCULAR_CHUNK") throw new Error(warning.message);
        forward(warning);
      },
    },
  },
  server: {
    host: "127.0.0.1",
    port: Number(process.env.VITE_PORT ?? 5302),
    strictPort: true,
    fs: { allow: [root] },
    proxy: { "/api/": "http://127.0.0.1:" + (process.env.PORT ?? 3026) },
  },
};
