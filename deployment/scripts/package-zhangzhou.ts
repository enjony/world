// Workstation only. The clean checkout verifies the original models and textures
// against dist/parts.json. Only the runtime files may enter the archive.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import {
  packageRelease,
  readReleaseFile as read,
  releaseVersion,
  staticNames,
} from "./package-release";
import type { Contents } from "./release-archive";

const name = "world-xmu-zhangzhou";
const host = name + ".leikunx.com";
const origin = "https://" + host + "/";
const api = "source-code/backend-service/index.ts";
const top = new Set(["index.html", "favicon.svg", "robots.txt", "sitemap.xml"]);
const controls = [
  "nginx-routing/nginx/sites-available/" + host,
  "nginx-routing/systemd/" + name + ".service",
  "deployment/scripts/activate-zhangzhou.sh",
  "deployment/scripts/reload-zhangzhou.sh",
];
const asset = /^assets\/[\w-]+-([\w-]{8})\.(js|css|glb|bin|webp)$/;
const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("base64url");

function clientFiles(service: string, contents: Contents) {
  const client = join(service, "dist/client");
  const files = new Map<string, Buffer>();
  for (const file of staticNames(client)) {
    const bytes = read(client, file);
    assert(bytes.length > 0 && bytes.length < 100_000, "Client size limit: " + file);
    files.set(file, bytes);
    contents.set("release/dist/client/" + file, () => bytes);
  }
  for (const entry of top) assert(files.has(entry), "Missing client file: " + entry);
  const html = files.get("index.html")!.toString();
  assert(
    html.includes('<link rel="canonical" href="' + origin + '"') &&
      /<script\s[^>]*src="\/assets\/[^"]+\.js"/.test(html) &&
      !/%ORIGIN%|\/src\/|inspect\.html/.test(html) &&
      files.get("sitemap.xml")!.includes(origin) &&
      files.get("robots.txt")!.includes(origin + "sitemap.xml"),
    "Expected the production Zhangzhou entry",
  );
  // Traverse the entry and lazy imports. A stray script with a plausible
  // hashed name must not become a public asset.
  const reachable = new Set<string>();
  for (const [, ref] of html.matchAll(/(?:src|href)=["']\/([^"'?#]+)["']/g)) {
    assert(files.has(ref!), "Missing asset: " + ref);
    reachable.add(ref!);
  }
  const parser = new Bun.Transpiler({ loader: "js" });
  for (const file of reachable) {
    if (!file.endsWith(".js")) continue;
    const code = files.get(file)!;
    for (const { path } of parser.scanImports(code)) {
      assert(/^\.\/[\w-]+\.js$/.test(path), "Unexpected client import: " + path);
      const target = "assets/" + path.slice(2);
      assert(files.has(target), "Missing client module: " + target);
      reachable.add(target);
    }
    // Vite emits module workers as static URL constructors, outside scanImports.
    // Follow only the landmark worker from an already reachable module.
    const worker =
      /\bnew Worker\(new URL\(["']\/(assets\/landmark-worker-[\w-]{8}\.js)["'],\s*import\.meta\.url\)/g;
    for (const [, target] of code.toString().matchAll(worker)) {
      assert(files.has(target!), "Missing client worker: " + target);
      reachable.add(target!);
    }
  }

  const parts = new Set<string>();
  for (const [file, bytes] of files) {
    if (top.has(file)) continue;
    const base = file.replace(/\.(gz|br)$/, "");
    const match = asset.exec(base);
    assert(match, "Unexpected client file: " + file);
    if (file !== base) {
      const original = files.get(base);
      assert(original && match[2] !== "webp", "Unexpected sidecar: " + file);
      const expand = file.endsWith(".br") ? brotliDecompressSync : gunzipSync;
      assert(
        expand(bytes, { maxOutputLength: original.length }).equals(original),
        "Mismatched compression: " + file,
      );
      continue;
    }
    if (match[2] !== "webp")
      assert(files.has(base + ".gz") && files.has(base + ".br"), "Missing encoding: " + file);
    if (match[2] === "css" || match[2] === "js") {
      assert(reachable.has(file), "Unreferenced client module: " + file);
    } else {
      assert(
        bytes.length <= 96_000 && digest(bytes).startsWith(match[1]!),
        "Invalid resource part: " + file,
      );
      parts.add(file);
    }
  }
  const manifest: { source: string; parts: string[]; bytes: number; sha256: string }[] = JSON.parse(
    read(service, "dist/parts.json").toString(),
  );
  for (const source of ["architecture.glb", "land.bin", "cover.bin", "finishes.bin"])
    assert(
      manifest.some((entry) => entry.source === source),
      "Missing resource: " + source,
    );
  for (const entry of manifest) {
    const original = Buffer.concat(
      entry.parts.map((file) => {
        assert(parts.delete(file), "Missing or duplicate part: " + file);
        return files.get(file)!;
      }),
    );
    assert(
      original.length === entry.bytes && digest(original) === entry.sha256,
      "Resource mismatch: " + entry.source,
    );
  }
  assert(!parts.size, "Unlisted client resource");
}

export function zhangzhouContents(directory: string, commitId: string, epoch: number) {
  const version = releaseVersion(commitId, epoch);
  const root = realpathSync(directory);
  const service = join(root, "services", name);
  const inventory = JSON.parse(read(root, "nginx-routing/production.json").toString());
  const route = inventory.services[name];
  const runtime = "/srv/world/services/" + name;
  assert(
    inventory.root === "/srv/world" &&
      route?.mode === "api" &&
      route.hostname === host &&
      route.port === 3024 &&
      route.unit === name + ".service" &&
      route.staticRoot === runtime + "/dist/client" &&
      route.data === "/var/lib/" + name &&
      route.health === "/api/health" &&
      route.originVariable === "WORLD_XMU_ZHANGZHOU_ORIGIN",
    "Wrong Zhangzhou inventory",
  );
  const contents: Contents = new Map();
  contents.set("release/version.json", () => version);
  const pkg = read(service, "package.json");
  assert(JSON.parse(pkg.toString()).name === name, "Wrong service");
  contents.set("release/package.json", () => pkg);
  const backend = read(service, api);
  const parser = new Bun.Transpiler({ loader: "ts" });
  for (const dependency of parser.scanImports(backend))
    assert(dependency.path.startsWith("node:"), "Unexpected API dependency: " + dependency.path);
  contents.set("release/" + api, () => backend);
  for (const path of controls) {
    const data = read(root, path);
    assert(data.length > 0, "Missing deployment file: " + path);
    contents.set("deploy/" + basename(path), () => data);
  }
  clientFiles(service, contents);
  return contents;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (![2, 3].includes(args.length) || !args[1] || args[2] === "")
    throw new Error(
      "Usage: bun deployment/scripts/package-zhangzhou.ts <full-commit-id> <output-directory> [previous-release-root]",
    );
  console.log(
    JSON.stringify(
      await packageRelease(args[0]!, resolve(args[1]!), args[2], {
        name,
        collect: zhangzhouContents,
      }),
    ),
  );
}
