// Local static preview. Production uses Nginx and never starts Vite.
import { preview } from "vite";
import { startBackend } from "../backend-service";
import { configFile, output } from "./config";
import { resolve } from "node:path";

const stop = await startBackend();
try {
  const server = await preview({
    configFile,
    appType: "mpa",
    plugins: [
      {
        name: "preview-static-pages",
        configurePreviewServer(server) {
          server.middlewares.use((req, _res, next) => {
            const url = new URL(req.url ?? "/", "http://localhost");
            if (url.pathname === "/") req.url = "/index.html" + url.search;
            if (url.pathname === "/campus") req.url = "/campus.html" + url.search;
            next();
          });
          return () => {
            server.middlewares.use(async (req, res, next) => {
              if (req.method !== "GET" && req.method !== "HEAD") return next();
              const page = Bun.file(resolve(output, "client/404.html"));
              res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
              res.end(req.method === "HEAD" ? undefined : await page.text());
            });
          };
        },
      },
    ],
    build: { outDir: resolve(output, "client") },
    preview: {
      host: "127.0.0.1",
      port: Number(process.env.VITE_PORT ?? process.env.WORLD_XMU_VITE_PORT ?? 5298),
      strictPort: true,
      // Preserve the browser's same-origin Host for feedback, as in dev and Nginx.
      proxy: {
        "/api": { target: "http://127.0.0.1:" + (process.env.PORT ?? 3022), changeOrigin: false },
      },
    },
  });
  server.printUrls();
  for (const signal of ["SIGTERM", "SIGINT"] as const)
    process.once(signal, () => Promise.all([server.close(), stop()]));
} catch (error) {
  await stop();
  throw error;
}
