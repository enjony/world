import { resolve } from "node:path";

export function pages(root: string) {
  const client = resolve(root, "dist/client");
  return async (request: Request) => {
    if (!["GET", "HEAD"].includes(request.method))
      return new Response("Method not allowed", { status: 405 });
    const path = new URL(request.url).pathname;
    if (
      /^\/(?:assets\/(?:materials\/)?[\w.-]+\.(?:js|css|webp|json|glb|bin|ttf|txt)|favicon\.(?:svg|ico)|favicon-192\.png|apple-touch-icon\.png|robots\.txt|sitemap\.xml)$/.test(
        path,
      )
    ) {
      const file = Bun.file(resolve(client, "." + path));
      if (!(await file.exists())) return new Response("Not found", { status: 404 });
      const headers = {
        "Content-Type": file.type,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control":
          /\.(?:js|css|webp)$/.test(path) && !path.startsWith("/assets/projection-")
            ? "public,max-age=31536000,immutable"
            : "no-cache",
      };
      return serveAsset(request, client, path, new Response(file, { headers }));
    }
    const name =
      path === "/campus.html"
        ? "campus.html"
        : path === "/" || path === "/index.html"
          ? "index.html"
          : "404.html";
    const file = Bun.file(resolve(client, name));
    if (!(await file.exists())) return new Response("Not found", { status: 404 });
    return new Response(request.method === "HEAD" ? null : file, {
      status: name === "404.html" ? 404 : 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  };
}

async function serveAsset(request: Request, client: string, path: string, resource: Response) {
  if (/^\/assets\/[a-zA-Z0-9_-]+\.(js|css|glb|bin)$/.test(path)) {
    resource.headers.set("Vary", "Accept-Encoding");
    const accept = (request.headers.get("accept-encoding") ?? "")
      .split(",")
      .map((v) => v.trim().split(";")[0]);
    for (const encoding of ["br", "gzip"]) {
      if (!accept.includes(encoding)) continue;
      const compressed = Bun.file(
        resolve(client, "." + path + (encoding === "br" ? ".br" : ".gz")),
      );
      if (await compressed.exists()) {
        resource.headers.set("Content-Encoding", encoding);
        // Bun otherwise advertises the .gz or .br sidecar as the filename.
        // WebKit may then return compressed bytes to the binary model loaders.
        resource.headers.set("Content-Disposition", "inline");
        resource.headers.set(
          "Content-Type",
          path.endsWith(".bin")
            ? "application/octet-stream"
            : path.endsWith(".glb")
              ? "model/gltf-binary"
              : path.endsWith(".js")
                ? "text/javascript"
                : "text/css",
        );
        return new Response(request.method === "HEAD" ? null : compressed, {
          headers: resource.headers,
        });
      }
    }
  }
  return request.method === "HEAD" ? new Response(null, resource) : resource;
}
