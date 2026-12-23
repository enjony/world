import { resolve } from "node:path";

const service = "world-xmu-xiangan";

export async function version(file?: string) {
  const local = { version: "0.1.0", commitId: "local", buildTime: "local", githubLink: "" };
  if (!file) return local;
  const release = await Bun.file(file).json();
  for (const key of Object.keys(local)) {
    if (typeof release?.[key] !== "string" || !release[key])
      throw new Error("Missing release field " + key);
  }
  return {
    version: release.version,
    commitId: release.commitId,
    buildTime: release.buildTime,
    githubLink: release.githubLink,
  };
}

// Production only routes /api/ here. Local previews can serve the exact built assets too.
export async function createApp(root?: string, versionFile?: string) {
  const release = await version(versionFile);
  return async (request: Request): Promise<Response> => {
    if (!["GET", "HEAD"].includes(request.method))
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    const { pathname: path, search } = new URL(request.url);
    const api =
      path === "/api/health"
        ? { service, status: "ok", campus: 377508 }
        : path === "/api/version"
          ? { service, ...release }
          : undefined;
    if (api) return Response.json(api, { headers: { "Cache-Control": "no-store" } });
    if (root && path === "/campus.html")
      return new Response(null, { status: 308, headers: { Location: "/campus" + search } });
    if (root && (path === "/sky-view/" || path === "/sky_view/"))
      return new Response(null, { status: 308, headers: { Location: path.slice(0, -1) + search } });
    if (root && path === "/index.html")
      return new Response(null, { status: 308, headers: { Location: "/" + search } });
    if (
      root &&
      ([
        "/",
        "/campus",
        "/sky-view",
        "/sky_view",
        "/favicon.svg",
        "/robots.txt",
        "/sitemap.xml",
      ].includes(path) ||
        /^\/assets\/[\w.-]+\.(?:js|css|webp|bin|glb)$/.test(path))
    ) {
      const file = resolve(
        root,
        ["/", "/campus", "/sky-view", "/sky_view"].includes(path) ? "index.html" : path.slice(1),
      );
      const original = Bun.file(file);
      if (await original.exists()) {
        const headers = new Headers({
          "Cache-Control": /-[a-zA-Z0-9_-]{8}\.[a-z0-9]+$/.test(path)
            ? "public, max-age=31536000, immutable"
            : "no-cache",
          "Content-Type": path.endsWith(".glb")
            ? "model/gltf-binary"
            : original.type || "application/octet-stream",
          "X-Content-Type-Options": "nosniff",
        });
        if (/\.(js|css|glb|bin)$/.test(path)) {
          headers.set("Vary", "Accept-Encoding");
          const allowed = (request.headers.get("accept-encoding") ?? "")
            .toLowerCase()
            .split(",")
            .map((item) => item.trim());
          for (const [coding, suffix] of [
            ["br", ".br"],
            ["gzip", ".gz"],
          ] as const) {
            if (
              !allowed.some((entry) => {
                const [name, quality] = entry.split(/\s*;\s*q\s*=/);
                return name === coding && (quality === undefined || Number(quality) > 0);
              })
            )
              continue;
            const sidecar = Bun.file(file + suffix);
            if (await sidecar.exists()) {
              headers.set("Content-Encoding", coding);
              return new Response(sidecar, { headers });
            }
          }
        }
        return new Response(original, { headers });
      }
    }
    return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-cache" } });
  };
}

export async function startBackend(
  client = resolve(import.meta.dir, "../../dist/client"),
  port = Number(process.env.PORT ?? 3023),
  apiOnly = false,
  versionFile = process.env.BACKEND_VERSION_FILE,
) {
  return Bun.serve({
    hostname: process.env.HOST ?? "127.0.0.1",
    port,
    fetch: await createApp(apiOnly ? undefined : client, versionFile),
    maxRequestBodySize: 8192,
  });
}

if (import.meta.main) {
  const apiOnly = process.env.NODE_ENV === "production" || process.argv.includes("--api-only");
  if (apiOnly && !process.env.BACKEND_VERSION_FILE)
    throw Error("Expected version.json for production");
  const server = await startBackend(undefined, undefined, apiOnly);
  console.log(service, server.url.href);
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.once(signal, () => server.stop(true));
}
