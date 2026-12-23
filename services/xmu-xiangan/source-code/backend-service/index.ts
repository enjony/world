import { resolve } from "node:path";

export function startBackend(
  client = resolve(import.meta.dir, "../../dist/client"),
  port = Number(process.env.PORT ?? 3023),
  apiOnly = false,
) {
  return Bun.serve({
    hostname: process.env.HOST ?? "127.0.0.1",
    port,
    fetch(request) {
      const path = new URL(request.url).pathname;
      if (request.method !== "GET" && request.method !== "HEAD")
        return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
      if (path === "/api/health") return Response.json({ service: "xmu-xiangan", status: "ok" });
      if (apiOnly) return new Response("Not found", { status: 404 });
      if (
        /^\/materials\/[a-z0-9_]+\.jpg$/.test(path) ||
        path === "/bench.glb" ||
        path === "/campus.js" ||
        path === "/campus.glb"
      )
        return new Response(Bun.file(resolve(client, path.slice(1))));
      if (["/", "/index.html", "/campus", "/campus.html"].includes(path))
        return new Response(Bun.file(resolve(client, "index.html")));
      return new Response("Not found", { status: 404 });
    },
  });
}

if (import.meta.main)
  console.log(startBackend(undefined, undefined, process.env.NODE_ENV === "production").url.href);
