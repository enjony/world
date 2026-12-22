import { afterEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { requireLocalBuild } from "../local-build";
import { checkRevision, releaseContents } from "../package-release";
import { writeArchive } from "../release-archive";

const commit = "6".repeat(40);
const epoch = 1_800_000_000;
const service = "services/world-xmu/";
const runtime = service + "source-code/backend-service/";
const client = service + "dist/client/";
const source = service + "source-code/frontend-web-ux/public/";
const transit = "assets/transit-9_aB-q02.glb";
const transitSource = service + "source-code/frontend-web-ux/src/pages/home/transit.glb";
const scratch: string[] = [];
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
  put(service + "package.json", '{"name":"world-xmu","private":true}');
  for (const key of [
    "app",
    "index",
    "store",
    "save",
    "version",
    "landmarks",
    "issue-types",
    "issues",
  ])
    put(runtime + key + ".ts", "export {}");
  put("deployment/scripts/activate-release.sh", "#!/bin/bash\n");
  put("deployment/scripts/reload-certificate.sh", "#!/bin/bash\n");
  put("nginx-routing/nginx/sites-available/world-xmu.leikunx.com", "server {}");
  put("nginx-routing/systemd/world-xmu.service", "[Service]");
  const script = '<script type="module" src="/assets/game-01234567.js"></script>';
  put(
    client + "index.html",
    '<link rel="canonical" href="https://world-xmu.leikunx.com/"/>' + script,
  );
  put(client + "campus.html", script);
  put(
    client + "issues.html",
    '<link rel="canonical" href="https://world-issues.leikunx.com/"/>' + script,
  );
  const js = client + "assets/game-01234567.js";
  put(js, "export {}");
  put(js + ".br", brotliCompressSync("export {}"));
  put(js + ".gz", gzipSync("export {}"));
  const hero = client + "assets/hero-v1.bin";
  put(hero, "character");
  put(hero + ".br", brotliCompressSync("character"));
  put(hero + ".gz", gzipSync("character"));
  for (const name of ["404.html", "sitemap.xml", "robots.txt"]) put(client + name, name);
  const glb = Buffer.alloc(24);
  glb.write("glTF");
  glb.writeUInt32LE(2, 4);
  glb.writeUInt32LE(glb.length, 8);
  glb.writeUInt32LE(4, 12);
  glb.write("JSON{}  ", 16);
  for (const name of ["assets/watersports.glb", "assets/campus-site.glb", transit]) {
    put(name === transit ? transitSource : source + name, glb);
    put(client + name, glb);
    put(client + name + ".gz", gzipSync(glb));
    put(client + name + ".br", brotliCompressSync(glb));
  }
  for (const path of [
    runtime + "pages.ts",
    service + ".env",
    service + "dist/server/entry-server.js",
    service + "not-code/runtime/save.sqlite",
    "nginx-routing/tls/privkey.pem",
    service + "node_modules/secret.js",
  ])
    put(path, "excluded");
  return { root, put, contents: () => releaseContents(root, commit, epoch) };
}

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
  expect(files.size).toBe(35);
  for (const module of ["issues", "issue-types"])
    expect(files.has("release/source-code/backend-service/" + module + ".ts")).toBe(true);
  for (const encoding of ["", ".br", ".gz"])
    expect(files.has("release/dist/client/" + transit + encoding)).toBe(true);
  expect(files.has("release/dist/client/assets/hero-v1.bin.br")).toBe(true);
  expect([...files.keys()].filter((path) => path.endsWith(".ts"))).toHaveLength(8);
  expect(files.has("release/dist/client/issues.html")).toBe(true);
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

test("requires one versioned transit model, source-identical bytes and both encodings", () => {
  const { root, put, contents } = fixture();
  const load = () => contents().get("release/dist/client/" + transit)!();
  const model = readFileSync(join(root, transitSource));
  expect(load()).toEqual(model);
  put(client + transit, "changed");
  expect(load).toThrow("Transit model changed");
  put(client + transit, model);
  const extra = client + "assets/transit-22222222.glb";
  put(extra, model);
  expect(contents).toThrow("Expected one versioned transit model");
  unlinkSync(join(root, extra));
  unlinkSync(join(root, client + transit + ".br"));
  expect(contents).toThrow("Missing compressed file");
  unlinkSync(join(root, client + transit));
  expect(contents).toThrow("Expected one versioned transit model");
});

test("rejects private, unexpected or linked output and non-API imports", () => {
  const { root, put, contents } = fixture();
  for (const name of [
    ".env",
    "assets/saves.json",
    "assets/debug.js.map",
    "assets/server.ts",
    "assets/transit.glb",
    "assets/unrelated-9_aB-q02.glb",
    "privkey.pem",
  ]) {
    put(client + name, "unwanted");
    expect(contents).toThrow("Unexpected client file");
    unlinkSync(join(root, client + name));
  }
  symlinkSync(join(root, service + ".env"), join(root, client + "assets/leak.glb"));
  expect(contents).toThrow("Unexpected static entry");
  unlinkSync(join(root, client + "assets/leak.glb"));
  put(runtime + "app.ts", 'import "./pages";');
  expect(contents).toThrow("Unexpected API dependency");
});

test("fails closed on missing, malformed, changed or mismatched assets and a development origin", () => {
  const { root, put, contents } = fixture();
  const target = "assets/watersports.glb";
  const load = (file: string) => contents().get("release/dist/client/" + file)!();
  put(client + target + ".gz", gzipSync("another asset"));
  put(client + target + ".br", brotliCompressSync("another asset"));
  expect(() => load(target + ".gz")).toThrow("Mismatched compression");
  expect(() => load(target + ".br")).toThrow("Mismatched compression");
  put(client + target, "bad");
  expect(() => load(target)).toThrow("Public asset changed");
  put(source + target, "bad");
  expect(() => load(target)).toThrow("Invalid GLB");
  unlinkSync(join(root, client + target + ".br"));
  expect(contents).toThrow("Missing compressed file");
  unlinkSync(join(root, client + target));
  expect(contents).toThrow("Missing client file");
  put(client + target, "bad");
  put(client + "index.html", '<link rel="canonical" href="http://localhost/"/>');
  expect(contents).toThrow("Invalid origin");
  put(
    client + "index.html",
    '<link rel="canonical" href="https://world-xmu.leikunx.com/"><div id="world">',
  );
  expect(contents).toThrow("Expected a static entry");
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
  symlinkSync(join(root, client + entry + ".gz"), join(previous, "dist/client/" + entry + ".gz"));
  await expect(
    writeArchive(contents(), epoch, join(root, "linked"), commit, previous),
  ).rejects.toThrow("previous asset");
});
