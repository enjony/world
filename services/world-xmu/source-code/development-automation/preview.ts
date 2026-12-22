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
          server.middlewares.use(async (req, res, next) => {
            const url = new URL(req.url ?? "/", "http://localhost");
            if (url.pathname === "/") url.pathname = "/index.html";
            if (url.pathname === "/sky-view" || url.pathname === "/campus")
              url.pathname = "/campus.html";
            if (
              url.pathname === "/assets/osm-siming.json" &&
              (req.method === "GET" || req.method === "HEAD")
            ) {
              const file = Bun.file(resolve(output, "client/assets/osm-siming.json.gz"));
              const data = Bun.gunzipSync(await file.bytes());
              res.writeHead(200, {
                "Content-Type": "application/json",
                "Content-Length": data.length,
              });
              res.end(req.method === "HEAD" ? undefined : data);
              return;
            }
            // Keep already compressed binary slices intact.
            if (/^\/assets\/(materials\/)?[\w-]+\.(bin|part)$/.test(url.pathname)) {
              delete req.headers["accept-encoding"];
              res.setHeader("Content-Type", "application/octet-stream");
            }
            // Serve the workstation-built sidecars that Nginx selects in production.
            if (
              /^\/(?:index\.html|campus\.html|issues\.html|favicon\.svg|assets\/[\w-]+\.(?:js|css))$/.test(
                url.pathname,
              )
            ) {
              const accepted = (req.headers["accept-encoding"] ?? "")
                .toLowerCase()
                .split(",")
                .map((value) => value.trim())
                .filter((value) => !/;\s*q=0(?:\.0*)?$/.test(value))
                .map((value) => value.split(";")[0]!.trim());
              const suffix = accepted.includes("br")
                ? ".br"
                : accepted.includes("gzip")
                  ? ".gz"
                  : "";
              res.setHeader("Vary", "Accept-Encoding");
              // Avoid Vite's automatic gzip on an explicit q=0 as well.
              delete req.headers["accept-encoding"];
              req.url = url.pathname + suffix + url.search;
            }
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
