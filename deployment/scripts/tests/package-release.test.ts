import { afterEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  rmdirSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { packGeometry } from "../../../services/world-xmu/source-code/frontend-web-ux/src/shared/geometry-transfer";
import { requireLocalBuild } from "../local-build";
import { checkRevision, releaseContents, xianganContents } from "../package-release";
import { writeArchive } from "../release-archive";

const commit = "6".repeat(40);
const epoch = 1_800_000_000;
const service = "services/world-xmu/";
const runtime = service + "source-code/backend-service/";
const client = service + "dist/client/";
const source = service + "source-code/frontend-web-ux/public/";
const transitSource = service + "source-code/frontend-web-ux/src/pages/home/transit.glb";
const modelNames = [
  "campus-site",
  "campus-overview",
  "siming-gate",
  "siming-detail",
  "hero",
  "egret",
  "campus-white",
  "watersports",
  "transit",
  "luxun",
  "chen-jiageng",
  "library-letters",
  "jiannan-letters",
  "haiyun-gables",
  "jiannan-eaves",
  "qunxian-carvings",
  "songen-bays",
  "furong-arcade",
];
const osm = "assets/osm-siming.json";
const localMap = "assets/siming-20261221.json";
// Match the four-byte content-size field expected by the browser decoder.
const glb = Buffer.alloc(70_000);
glb.write("glTF");
glb.writeUInt32LE(2, 4);
glb.writeUInt32LE(glb.length, 8);
glb.writeUInt32LE(16, 12);
glb.write('JSON{"meshes":[]}   ', 16);
glb.writeUInt32LE(glb.length - 44, 36);
glb.write("BIN\0", 40);
const compressed = Bun.zstdCompressSync(glb);
const largeImage = Buffer.concat([Buffer.alloc(98_000, 1), Buffer.alloc(2_000, 2)]);
const originals = ["assets/materials/atlas-v1.webp", "assets/photo.webp"];
function partPath(stem: string, data: Buffer, extension: string) {
  const id = createHash("sha256").update(data).digest("hex").slice(0, 16);
  return stem + "-" + id + extension;
}
function modelPath(model: string) {
  return partPath("assets/" + model, compressed, ".bin");
}
const scratch: string[] = [];

function createTestLink(target: string, link: string) {
  try {
    symlinkSync(target, link);
    return () => unlinkSync(link);
  } catch (error) {
    if (process.platform !== "win32" || (error as NodeJS.ErrnoException).code !== "EPERM")
      throw error;
    // Directory junctions are available without the file symlink privilege.
    symlinkSync(dirname(target), link, "junction");
    return () => rmdirSync(link);
  }
}
afterEach(() => {
  for (const path of scratch.splice(0)) rmSync(path, { recursive: true, force: true });
});

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "release-test-"));
  scratch.push(root);
  const put = (file: string, bytes: string | Buffer) => {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
  };
  const putPacked = (name: string, data: string | Buffer) => {
    put(client + name, data);
    put(client + name + ".br", brotliCompressSync(data));
    put(client + name + ".gz", gzipSync(data));
  };
  put(service + "package.json", '{"name":"world-xmu","private":true}');
  for (const key of [
    "app",
    "index",
    "store",
    "save",
    "version",
    "landmarks",
    "issue-types",
    "issue-images",
    "issues",
  ])
    put(runtime + key + ".ts", "export {}");
  put("deployment/scripts/activate-release.sh", "#!/bin/bash\n");
  put("deployment/scripts/reload-certificate.sh", "#!/bin/bash\n");
  put("nginx-routing/nginx/sites-available/world-xmu.leikunx.com", "server {}");
  put("nginx-routing/systemd/world-xmu.service", "[Service]");
  const script = '<script type="module" src="/assets/game-01234567.js"></script>';
  putPacked(
    "index.html",
    '<link rel="canonical" href="https://world-xmu.leikunx.com/"/>' +
      '<link rel="preload" as="fetch" href="/' +
      modelPath("siming-gate") +
      '" crossorigin>' +
      script,
  );
  putPacked(
    "campus.html",
    '<link rel="preload" as="fetch" href="/' +
      modelPath("campus-overview") +
      '" crossorigin>' +
      '<a href="/assets/osm-siming.json">Map</a>' +
      script,
  );
  putPacked(
    "issues.html",
    '<link rel="canonical" href="https://world-issues.leikunx.com/"/>' + script,
  );
  putPacked("404.html", "404.html");
  put(source + "favicon.svg", "<svg/>");
  putPacked("favicon.svg", "<svg/>");
  putPacked("assets/game-01234567.js", "export {}");
  putPacked("assets/game-01234567.css", "body{}");
  for (const name of ["sitemap.xml", "robots.txt"]) put(client + name, name);
  for (const name of ["assets/watersports.glb", "assets/campus-site.glb"]) put(source + name, glb);
  put(transitSource, glb);
  const models = {
    paths: {} as Record<string, { bytes: number; raw: number; files: string[] }>,
    site: { bytes: 0, raw: 0, files: [] as string[] },
  };
  const images: Record<string, { bytes: number; files: string[] }> = {};
  const manifests = () => {
    put(service + "dist/models.json", JSON.stringify(models));
    put(service + "dist/images.json", JSON.stringify(images));
  };
  const split = (stem: string, data: Buffer, extension: string) => {
    const files = [];
    for (let i = 0; i < data.length; i += 98_000) {
      const part = data.subarray(i, i + 98_000);
      const file = partPath(stem, part, extension);
      put(client + file, part);
      files.push("/" + file);
    }
    return { bytes: data.length, files };
  };
  for (const model of modelNames) {
    const entry = { ...split("assets/" + model, compressed, ".bin"), raw: glb.length };
    if (model === "campus-site") models.site = entry;
    else models.paths["/assets/" + model + ".bin"] = entry;
  }
  for (const name of originals) {
    put(source + name, largeImage);
    images["/" + name] = split(name.slice(0, -5), largeImage, ".part");
  }
  put(source + "assets/small.webp", "image");
  put(client + "assets/small.webp", "image");
  manifests();
  put(client + osm + ".gz", gzipSync('{"land":[]}'));
  put(client + localMap, '{"buildings":[]}');
  for (const path of [
    runtime + "pages.ts",
    service + ".env",
    service + "dist/server/entry-server.js",
    service + "not-code/runtime/save.sqlite",
    "nginx-routing/tls/privkey.pem",
    service + "node_modules/secret.js",
  ])
    put(path, "excluded");
  return {
    root,
    put,
    putPacked,
    models,
    images,
    manifests,
    split,
    contents: () => releaseContents(root, commit, epoch),
  };
}

test("Xiang’an packages only its own runtime and rejects stale output", async () => {
  const { root, put } = fixture();
  const base = "services/xmu-xiangan/";
  put(base + "package.json", '{"name":"xmu-xiangan"}');
  put(base + "source-code/backend-service/index.ts", 'import "node:path";');
  put(base + ".env", "private");
  put(base + "models/campus.blend", "source");
  put("nginx-routing/nginx/sites-available/xmu-xiangan.leikunx.com", "site");
  put("nginx-routing/systemd/xmu-xiangan.service", "unit");
  for (const file of ["campus.glb", "campus.js", "index.html"])
    put(base + "dist/client/" + file, file);
  const { files, sha256 } = xianganContents(root);
  expect(files.size).toBe(7);
  expect(files.has("release/dist/client/campus.glb")).toBe(true);
  expect([...files.keys()].join(" ")).not.toMatch(/world-xmu|\.env|\.blend/);
  const result = await writeArchive(files, epoch, join(root, "out"), commit, undefined, "xmu-xiangan");
  expect(result.archive.endsWith("xmu-xiangan-" + commit + ".tar.gz")).toBe(true);
  put(base + "dist/client/campus.js", "changed");
  expect(xianganContents(root).sha256).not.toBe(sha256);
  put(base + "dist/client/stale.js", "old");
  expect(() => xianganContents(root)).toThrow("Unexpected campus files");
});

test("release output is deterministic, checksummed and contains only the static client, API and deploy files", async () => {
  const { root, contents } = fixture();
  const a = await writeArchive(contents(), epoch, join(root, "a"), commit);
  const b = await writeArchive(contents(), epoch, join(root, "b"), commit);
  expect(a.sha256).toBe(b.sha256);
  const bytes = readFileSync(a.archive);
  expect(createHash("sha256").update(bytes).digest("hex")).toBe(a.sha256);
  expect(readFileSync(a.archive + ".sha256", "utf8")).toBe(
    a.sha256 + "  world-xmu-" + commit + ".tar.gz\n",
  );
  const files = await new Bun.Archive(bytes).files();
  const sums = await files.get("SHA256SUMS")!.text();
  files.delete("SHA256SUMS");
  expect(files.size).toBe(45 + modelNames.length);
  for (const module of ["issues", "issue-types", "issue-images"])
    expect(files.has("release/source-code/backend-service/" + module + ".ts")).toBe(true);
  for (const encoding of ["", ".br", ".gz"])
    expect(files.has("release/dist/client/issues.html" + encoding)).toBe(true);
  for (const model of modelNames)
    expect(files.has("release/dist/client/" + modelPath(model))).toBe(true);
  expect(files.has("release/dist/client/" + osm + ".gz")).toBe(true);
  expect(files.has("release/dist/client/" + osm)).toBe(false);
  for (const original of originals)
    expect(files.has("release/dist/client/" + original)).toBe(false);
  for (const path of files.keys())
    expect(path).not.toMatch(/\.glb$|\.(?:part|bin)\.(?:gz|br)$|\/(?:models|images)\.json$/);
  expect([...files.keys()].filter((path) => path.endsWith(".ts"))).toHaveLength(9);
  expect(files.has("release/source-code/backend-service/pages.ts")).toBe(false);
  expect(await files.get("release/version.json")!.json()).toEqual({
    version: commit.slice(0, 12),
    commitId: commit,
    githubLink: "https://github.com/leikunx/world/commit/" + commit,
    buildTime: "2027-01-15T08:00:00Z",
    timestampSource: "git-commit",
  });
  let manifest = "";
  for (const name of [...files.keys()].sort()) {
    const payload = Buffer.from(await files.get(name)!.arrayBuffer());
    expect(payload.includes("excluded")).toBe(false);
    manifest += createHash("sha256").update(payload).digest("hex") + "  " + name + "\n";
  }
  expect(sums).toBe(manifest);
  await expect(writeArchive(contents(), epoch, join(root, "a"), commit)).rejects.toThrow();
  expect(readFileSync(a.archive).equals(bytes)).toBe(true);
});

test("requires one transit manifest and restores the packed bus kit byte-for-byte", () => {
  const { root, put, contents, models, manifests, split } = fixture();
  const key = "/assets/transit.bin";
  delete models.paths[key];
  manifests();
  expect(contents).toThrow("Unexpected model manifest");
  unlinkSync(join(root, client + modelPath("transit")));

  const model = readFileSync(join(import.meta.dir, "../../..", transitSource));
  const packed = new Uint8Array(packGeometry(Uint8Array.from(model).buffer));
  expect(model.equals(packed)).toBe(false);
  const parts = split("assets/transit", Bun.zstdCompressSync(packed, { level: 19 }), ".bin");
  models.paths[key] = { ...parts, raw: model.length };
  manifests();
  put(transitSource, model);
  const release = contents();
  for (const file of parts.files) expect(release.has("release/dist/client" + file)).toBe(true);

  model[model.length - 1] = model[model.length - 1]! ^ 1;
  put(transitSource, model);
  expect(contents).toThrow("Transit model changed");
});

test("rejects private, unexpected or linked output and non-API imports", () => {
  const { root, put, contents } = fixture();
  for (const name of [
    ".env",
    "assets/saves.json",
    "assets/debug.js.map",
    "assets/server.ts",
    "assets/transit.glb",
    "assets/transit-9_aB-q02.glb",
    "assets/unrelated-9_aB-q02.glb",
    "assets/transit-0123456789abcdef.bin",
    "assets/transit.bin",
    "assets/campus-site-unknown.bin",
    "assets/other-0123456789abcdef.bin",
    "assets/hero.bin",
    "assets/hero-0123456789abcde.bin",
    "assets/hero-0123456789ABCDEF.bin",
    "assets/hero-0123456789abcdef.bin.br.gz",
    "assets/hero-v1.bin",
    "assets/egret.bin",
    "assets/egret.glb",
    "assets/egret-0123456789abcde.bin",
    "assets/egret-0123456789ABCDEF.bin",
    modelPath("egret") + ".br",
    "assets/siming-v3.bin.gz",
    "assets/campus-site.glb",
    "assets/watersports.glb.br",
    "assets/other-0123456789abcdef.part",
    "assets/materials/atlas-v1-0123456789abcdef.part.gz",
    "assets/materials/raw.part",
    "assets/osm-siming.json",
    "assets/osm-siming.json.br",
    "assets/siming-20261221.json.gz",
    modelPath("hero") + ".gz",
    modelPath("campus-site") + ".br",
    "robots.txt.br",
    "favicon.ico.gz",
    "privkey.pem",
  ]) {
    put(client + name, "unwanted");
    expect(contents).toThrow("Unexpected client file");
    unlinkSync(join(root, client + name));
  }
  const removeLink = createTestLink(
    join(root, service + ".env"),
    join(root, client + "assets/leak.glb"),
  );
  expect(contents).toThrow("Unexpected static entry");
  removeLink();
  put(runtime + "app.ts", 'import "./pages";');
  expect(contents).toThrow("Unexpected API dependency");
});

test("fails closed on missing, malformed, changed or mismatched assets and a development origin", () => {
  const { root, put, contents } = fixture();
  const target = "assets/small.webp";
  put(client + target, "bad");
  expect(contents().get("release/dist/client/" + target)!).toThrow("Public asset changed");
  unlinkSync(join(root, client + target));
  expect(contents).toThrow("Missing client file");
  put(client + target, "image");
  put(client + "index.html", '<link rel="canonical" href="http://localhost/"/>');
  expect(contents).toThrow("Invalid origin");
  put(
    client + "index.html",
    '<link rel="canonical" href="https://world-xmu.leikunx.com/"><div id="world">',
  );
  expect(contents).toThrow("Expected a static entry");
});

test("requires the production issue board with a working script and all feedback API modules", () => {
  const { root, contents, put, putPacked } = fixture();
  for (const path of [
    client + "issues.html",
    runtime + "issues.ts",
    runtime + "issue-types.ts",
    runtime + "issue-images.ts",
  ]) {
    const data = readFileSync(join(root, path));
    unlinkSync(join(root, path));
    expect(contents).toThrow();
    put(path, data);
  }
  const page = readFileSync(join(root, client + "issues.html"), "utf8");
  putPacked("issues.html", page.replace("world-issues", "world-xmu"));
  expect(contents).toThrow("Invalid board origin");
  putPacked("issues.html", page.replace("game-01234567.js", "gone-01234567.js"));
  expect(contents).toThrow("Broken asset reference in issues.html");
  putPacked("issues.html", page.padEnd(99_999));
  expect(contents).not.toThrow();
});

test("rejects stale HTML and a mismatched verification file", () => {
  const { put, contents } = fixture();
  const name = "a535fc15ff8fc233661c047ea66cac62.txt";
  put(client + name, "x".repeat(40));
  expect(contents).toThrow("Unexpected client file");
  put(source + name, "x".repeat(40));
  const read = () => contents().get("release/dist/client/" + name)!();
  expect(read().length).toBe(40);
  put(client + name, "y".repeat(40));
  expect(read).toThrow("Public asset changed");
  put(client + name, "short");
  put(source + name, "short");
  expect(read).toThrow("Invalid verification file");
  put(client + "campus.html", '<script src="/assets/other-12345678.js"></script>');
  expect(contents).toThrow("Broken asset reference");
});

test("rejects abbreviated IDs, production host aliases and production worktrees before building", () => {
  expect(() => checkRevision(".", "abc1234")).toThrow("full commit ID");
  for (const machine of ["vm-world-leikunx", "VM-WORLD-LEIKUNX.local"])
    expect(() => requireLocalBuild("/tmp/checkout", machine, "linux")).toThrow("workstation");
  for (const path of ["/srv/world", "/srv/world/source", "/tmp/../srv/world/releases"])
    expect(() => requireLocalBuild(path, "builder", "linux")).toThrow("workstation");
  expect(() => requireLocalBuild("/srv/world-copy", "builder", "linux")).not.toThrow();
  expect(() => requireLocalBuild("/Users/user/world", "builder", "darwin")).not.toThrow();
});

test("delta lists only identical same-path client assets and keeps checksums for the full tree", async () => {
  const { root, contents, put } = fixture();
  const previous = join(root, "previous");
  const entry = "assets/game-01234567.js";
  const prefix = "release/dist/client/";
  cpSync(join(root, client), join(previous, "dist/client"), { recursive: true });
  put("previous/dist/client/" + entry, "export []"); // Same size, different bytes.
  unlinkSync(join(previous, "dist/client/" + entry + ".gz"));
  const full = await writeArchive(contents(), epoch, join(root, "full"), commit);
  const delta = await writeArchive(contents(), epoch, join(root, "delta"), commit, previous);
  const initial = await new Bun.Archive(readFileSync(full.archive)).files();
  const changed = await new Bun.Archive(readFileSync(delta.archive)).files();
  const reuse = await changed.get("REUSE")!.text();
  const skipped = reuse.trimEnd().split("\n");
  expect(skipped).toEqual(
    [...initial.keys()]
      .filter(
        (name) =>
          name.startsWith(prefix + "assets/") &&
          name !== prefix + entry &&
          name !== prefix + entry + ".gz",
      )
      .sort(),
  );
  expect(initial.has("REUSE")).toBe(false);
  for (const name of initial.keys()) expect(changed.has(name)).toBe(!skipped.includes(name));
  const checksum = createHash("sha256").update(reuse).digest("hex");
  expect(await changed.get("SHA256SUMS")!.text()).toBe(
    checksum + "  REUSE\n" + (await initial.get("SHA256SUMS")!.text()),
  );
  createTestLink(
    join(root, client + entry + ".gz"),
    join(previous, "dist/client/" + entry + ".gz"),
  );
  await expect(
    writeArchive(contents(), epoch, join(root, "linked"), commit, previous),
  ).rejects.toThrow("previous asset");
});

test("checks Brotli and gzip for pages, scripts, styles and SVG", () => {
  const { root, put, contents } = fixture();
  for (const name of [
    "index.html",
    "campus.html",
    "issues.html",
    "404.html",
    "favicon.svg",
    "assets/game-01234567.js",
    "assets/game-01234567.css",
  ]) {
    for (const ext of [".gz", ".br"]) {
      const file = client + name + ext;
      const original = readFileSync(join(root, file));
      unlinkSync(join(root, file));
      expect(contents).toThrow("Missing compressed file");
      put(file, ext === ".gz" ? gzipSync("x") : brotliCompressSync("x"));
      expect(contents().get("release/dist/client/" + name + ext)!).toThrow(
        "Mismatched compression",
      );
      put(file, original);
    }
  }
});

test("requires all model parts and correct names, digests, frame lengths and GLB headers", () => {
  const { root, put, contents, models, manifests, split } = fixture();
  for (const name of modelNames) {
    const file = client + modelPath(name);
    put(file, "stale bytes");
    expect(contents).toThrow("Incorrect part name or digest");
    unlinkSync(join(root, file));
    expect(contents).toThrow("Missing part");
    put(file, compressed);
  }
  models.site.raw += 4;
  manifests();
  expect(contents).toThrow("Invalid GLB");
  models.site.raw -= 4;
  models.site.bytes++;
  manifests();
  expect(contents).toThrow("Incorrect part size");
  models.site.bytes--;
  // The gate is preloaded. Either avatar can be selected from the local save.
  for (const key of ["/assets/hero.bin", "/assets/egret.bin"]) {
    const avatar = models.paths[key]!;
    delete models.paths[key];
    manifests();
    expect(contents).toThrow("Unexpected model manifest");
    models.paths[key] = avatar;
  }
  const egret = models.paths["/assets/egret.bin"]!;
  models.paths["/assets/egret.bin"] = models.paths["/assets/hero.bin"]!;
  manifests();
  expect(contents).toThrow("Incorrect part name or digest");
  models.paths["/assets/egret.bin"] = egret;
  const badGLB = Bun.zstdCompressSync(Buffer.alloc(glb.length));
  models.site = { ...split("assets/campus-site", badGLB, ".bin"), raw: glb.length };
  manifests();
  expect(contents).toThrow("Invalid GLB");
  models.site = { ...split("assets/campus-site", glb, ".bin"), raw: glb.length };
  manifests();
  expect(contents).toThrow();
});

test("reconstructs split WebPs byte-for-byte and rejects stale or misplaced manifest entries", () => {
  const { root, put, images, manifests, contents } = fixture();
  for (const name of originals) {
    const key = "/" + name;
    const image = images[key]!;
    const first = image.files[0]!.slice(1);
    put(client + first, "different");
    expect(contents).toThrow("Incorrect part name or digest");
    put(client + first, largeImage.subarray(0, 98_000));
    image.files.reverse();
    manifests();
    expect(contents).toThrow("Incorrect part size");
    image.files.reverse();
    manifests();
    put(source + name, Buffer.alloc(largeImage.length));
    expect(contents).toThrow("Split image changed");
    put(source + name, largeImage);
    delete images[key];
    manifests();
    expect(contents).toThrow("Unexpected image manifest");
    images[key] = image;
    manifests();
    put(client + name, largeImage);
    expect(contents).toThrow("Client size limit");
    unlinkSync(join(root, client + name));
    put(client + first + ".gz", "unexpected");
    expect(contents).toThrow("Unexpected client file");
    unlinkSync(join(root, client + first + ".gz"));
  }
  images["/assets/small.webp"] = images["/assets/photo.webp"]!;
  manifests();
  expect(contents).toThrow("Unexpected image manifest");
});

test("enforces decimal size limits on model slices and all other client files", () => {
  const { root, put, contents, models, manifests, split } = fixture();
  const raw = Buffer.alloc(120_000);
  glb.copy(raw);
  raw.writeUInt32LE(raw.length, 8);
  raw.writeUInt32LE(raw.length - 44, 36);
  for (let i = 44; i < raw.length; i += 32)
    createHash("sha256").update(String(i)).digest().copy(raw, i);
  unlinkSync(join(root, client + modelPath("campus-site")));
  models.site = {
    ...split("assets/campus-site", Bun.zstdCompressSync(raw), ".bin"),
    raw: raw.length,
  };
  manifests();
  expect(models.site.files).toHaveLength(2);
  const file = client + models.site.files[0]!.slice(1);
  const bytes = readFileSync(join(root, file));
  expect(bytes.length).toBe(98_000);
  put(client + "assets/small.webp", Buffer.alloc(99_999));
  put(source + "assets/small.webp", Buffer.alloc(99_999));
  expect(contents).not.toThrow();
  put(file, Buffer.alloc(98_001));
  expect(contents).toThrow("Client size limit");
  put(file, bytes);
  for (const name of [
    "robots.txt",
    "issues.html",
    "issues.html.gz",
    "issues.html.br",
    "assets/small.webp",
    "assets/game-01234567.js.br",
    "assets/game-01234567.js",
    "favicon.svg.gz",
  ]) {
    const original = readFileSync(join(root, client + name));
    put(client + name, Buffer.alloc(100_000));
    expect(contents).toThrow("Client size limit");
    put(client + name, original);
  }
});

test("allows only the precompressed OSM download and requires valid JSON maps", () => {
  const { root, put, contents } = fixture();
  unlinkSync(join(root, client + osm + ".gz"));
  expect(contents).toThrow("Missing client file");
  for (const bad of [
    Buffer.from("raw"),
    gzipSync("invalid json"),
    gzipSync(Buffer.alloc(1024 * 1024 + 1, 32)),
  ]) {
    put(client + osm + ".gz", bad);
    expect(contents).toThrow();
  }
  put(client + osm + ".gz", gzipSync("{}"));
  put(client + localMap, "invalid json");
  expect(contents).toThrow();
  put(client + localMap, "{}");
  put(
    client + "campus.html",
    '<script src="/assets/game-01234567.js"></script><a href="/assets/osm-siming.json.gz">Map</a>',
  );
  expect(contents).toThrow("Broken asset reference");
});
