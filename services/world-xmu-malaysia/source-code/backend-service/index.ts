import { mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";

const service = "world-xmu-malaysia";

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

// This campus receives private reports. Never expose report text, attachments
// or the retry receipt via a read route, and keep the data out of the release.
const submissionLimit = 1024 * 1024;
const imageLimit = 256 * 1024;
const categories = new Set(["scene", "controls", "performance", "idea", "other"]);
const fields = new Set(["message", "name", "receipt", "scene", "category"]);

function result(status: number, value: string | number) {
  return Response.json(typeof value === "number" ? { issue: { id: value } } : { error: value }, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function readReport(request: Request) {
  const values: Record<string, string> = Object.create(null);
  const images: File[] = [];
  const type = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  const data =
    type === "multipart/form-data"
      ? await request.formData()
      : type === "application/json"
        ? await request.json()
        : null;
  if (!data || typeof data !== "object" || Array.isArray(data)) return;
  for (const [key, value] of data instanceof FormData ? data : Object.entries(data)) {
    if (key === "images" && value instanceof File) {
      if (
        !value.size ||
        value.size > imageLimit ||
        value.type !== "image/jpeg" ||
        images.length >= 3
      )
        return;
      images.push(value);
    } else {
      if (!fields.has(key) || typeof value !== "string" || Object.hasOwn(values, key)) return;
      values[key] = value.trim();
    }
  }
  const { category, message, name = "", scene = "", receipt } = values;
  if (
    !category ||
    !categories.has(category) ||
    !message ||
    message.length < 2 ||
    message.length > 800 ||
    !/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(message) ||
    name.length > 32 ||
    scene.length > 180 ||
    /[\p{Cc}\p{Bidi_Control}]/u.test(name + scene + message.replace(/[\r\n\t]/g, "")) ||
    !receipt ||
    !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(receipt)
  )
    return;
  const digest = new Bun.CryptoHasher("sha256").update(
    JSON.stringify([category, message, name, scene]),
  );
  const pictures: Uint8Array[] = [];
  for (const file of images) {
    const bytes = await file.bytes();
    digest.update(String(bytes.length) + ":").update(bytes);
    const source = new Bun.Image(bytes, { maxPixels: 1280 * 1280 });
    const { format, width, height } = await source.metadata();
    if (format !== "jpeg" || width > 1280 || height > 1280) return;
    // Serialize only decoded pixels. Discard names, EXIF and trailing data.
    const picture = await source.jpeg({ quality: 84 }).bytes();
    if (picture.length > imageLimit * 2) return;
    pictures.push(picture);
  }
  return { receipt, category, message, name, scene, pictures, digest: digest.digest("hex") };
}

function inbox(directory: string, commit: string) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(resolve(directory, "feedback.sqlite"));
  db.exec(`PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=1500;
    PRAGMA max_page_count=131072;
    CREATE TABLE IF NOT EXISTS feedback(
      id INTEGER PRIMARY KEY, receipt TEXT UNIQUE NOT NULL, digest TEXT NOT NULL,
      category TEXT NOT NULL, message TEXT NOT NULL, name TEXT NOT NULL, scene TEXT NOT NULL,
      revision TEXT NOT NULL, created_at INTEGER NOT NULL DEFAULT(unixepoch())
    ) STRICT;
    CREATE TABLE IF NOT EXISTS feedback_images(
      issue_id INTEGER NOT NULL REFERENCES feedback(id) ON DELETE CASCADE,
      position INTEGER NOT NULL, jpeg BLOB NOT NULL, PRIMARY KEY(issue_id,position)
    ) STRICT;`);
  const prior = db.prepare("SELECT id,digest FROM feedback WHERE receipt=?");
  const add = db.prepare(
    "INSERT INTO feedback(receipt,digest,category,message,name,scene,revision) VALUES (?,?,?,?,?,?,?)",
  );
  const attach = db.prepare("INSERT INTO feedback_images VALUES (?,?,?)");
  return (report: NonNullable<Awaited<ReturnType<typeof readReport>>>) => {
    const { receipt, digest, category, message, name, scene, pictures } = report;
    const previous = prior.get(receipt);
    if (previous)
      return previous.digest === digest
        ? result(200, Number(previous.id))
        : result(409, "反馈内容有变化，请重新提交");
    db.exec("BEGIN IMMEDIATE");
    try {
      const id = Number(
        add.run(receipt, digest, category, message, name, scene, commit).lastInsertRowid,
      );
      pictures.forEach((picture, index) => attach.run(id, index, picture));
      db.exec("COMMIT");
      return result(201, id);
    } catch (error) {
      if (db.isTransaction) db.exec("ROLLBACK");
      throw error;
    }
  };
}

// Production only routes /api/ here. Local previews can serve the exact built assets too.
export async function createApp(root?: string, versionFile?: string, directory?: string) {
  const release = await version(versionFile);
  let store: ReturnType<typeof inbox> | undefined;
  let receiving = false;
  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    if (url.pathname === "/api/submit_issue") {
      if (request.method !== "POST")
        return new Response(null, {
          status: 405,
          headers: { Allow: "POST", "Cache-Control": "no-store" },
        });
      const origin = request.headers.get("origin");
      const expected =
        url.hostname === service + ".leikunx.com" ? "https://" + url.host : url.origin;
      if (
        origin !== expected ||
        (request.headers.get("sec-fetch-site") ?? "same-origin") !== "same-origin"
      )
        return result(403, "请从本校漫游页面提交");
      if (Number(request.headers.get("content-length")) > submissionLimit)
        return result(413, "图片过大，请减少数量后重试");
      if (!directory) return result(503, "反馈暂不可用，请先复制文字");
      if (receiving) return result(429, "正在处理其他反馈，请稍后重试");
      receiving = true;
      try {
        const report = await readReport(request).catch(() => undefined);
        if (!report) return result(400, "请检查描述、署名和图片后重试");
        store ??= inbox(directory, release.commitId);
        return store(report);
      } catch {
        return result(503, "暂时无法保存，请稍后重试");
      } finally {
        receiving = false;
      }
    }
    if (!["GET", "HEAD"].includes(request.method))
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    const { pathname: path, search, searchParams } = url;
    const api =
      path === "/api/health"
        ? { service, status: "ok", campus: 377510 }
        : path === "/api/version"
          ? { service, ...release }
          : undefined;
    if (api) return Response.json(api, { headers: { "Cache-Control": "no-store" } });
    if (root && ["/campus", "/campus.html", "/sky-view/"].includes(path))
      return new Response(null, { status: 308, headers: { Location: "/sky-view" + search } });
    if (root && path === "/index.html")
      return new Response(null, { status: 308, headers: { Location: "/" + search } });
    if (
      root &&
      (["/", "/sky-view", "/favicon.svg", "/robots.txt", "/sitemap.xml"].includes(path) ||
        /^\/assets\/[\w.-]+\.(?:js|css|webp|bin|glb|svg|png|woff2)$/.test(path))
    ) {
      const file = resolve(
        root,
        path === "/sky-view"
          ? searchParams.get("mode") === "sandbox"
            ? "sandbox.html"
            : "whitebox.html"
          : path === "/"
            ? "index.html"
            : path.slice(1),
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

export async function startBackend(apiOnly = false) {
  const client = apiOnly ? undefined : resolve(import.meta.dir, "../../dist/client");
  const server = Bun.serve({
    hostname: process.env.HOST ?? "127.0.0.1",
    port: Number(process.env.PORT ?? 3026),
    fetch: await createApp(
      client,
      process.env.BACKEND_VERSION_FILE,
      process.env.WORLD_XMU_MALAYSIA_DATA_DIRECTORY ??
        (process.env.NODE_ENV === "production"
          ? undefined
          : resolve(import.meta.dir, "../../not-code/runtime")),
    ),
    maxRequestBodySize: submissionLimit,
  });
  console.log(service, server.url.href);
  return server;
}

if (import.meta.main) {
  const server = await startBackend(process.argv.includes("--api-only"));
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.once(signal, () => server.stop(true));
}
