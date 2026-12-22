// Both services verify the actual bundled model table and reconstruct the original
// data during build:dev. Keep the package closed over the two browser entry points.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import {
  readReleaseFile as read,
  releaseVersion,
  staticNames,
  withReleaseBuild,
} from "./package-release";
import { writeArchive, type Contents } from "./release-archive";

const ports = { "world-suzhou": 3032, "world-changsha": 3030 } as const;
type City = keyof typeof ports;
function isCity(name: string): name is City {
  return Object.hasOwn(ports, name);
}
const api = "source-code/backend-service/index.ts";
const pages = ["index.html", "white.html"];
const top = new Set([...pages, "favicon.svg", "robots.txt", "sitemap.xml"]);

function clientFiles(service: string, origin: string, contents: Contents) {
  const client = join(service, "dist/client");
  const files = new Map<string, Buffer>();
  for (const file of staticNames(client)) {
    const data = read(client, file);
    assert(data.length > 0 && data.length < 100_000, "Client size limit: " + file);
    files.set(file, data);
    contents.set("release/dist/client/" + file, () => data);
  }
  for (const file of top) assert(files.has(file), "Missing entry: " + file);
  assert(
    files.get("index.html")!.includes('<link rel="canonical" href="' + origin + '"') &&
      files.get("white.html")!.includes('<link rel="canonical" href="' + origin + 'sky-view"') &&
      files.get("robots.txt")!.includes(origin + "sitemap.xml") &&
      files.get("sitemap.xml")!.includes("<loc>" + origin + "</loc>") &&
      files.get("sitemap.xml")!.includes("<loc>" + origin + "sky-view</loc>"),
    "Unexpected production origin",
  );
  const pending = new Set<string>();
  for (const entry of pages) {
    const html = files.get(entry)!.toString();
    assert(
      /<script\s[^>]*src="\/assets\/[^"]+\.js"/.test(html) && !/%ORIGIN%|\/src\//.test(html),
      "Invalid page: " + entry,
    );
    for (const [, ref] of html.matchAll(/(?:src|href)=["']\/(assets\/[^"'?#]+)["']/g))
      pending.add(ref!);
  }
  const parser = new Bun.Transpiler({ loader: "js" });
  for (const file of pending) {
    const data = files.get(file);
    assert(data, "Missing client file: " + file);
    const part = /^assets\/[\w-]+-([0-9a-f]{8})\.(bin|glb)$/.exec(file);
    if (part) {
      assert(
        data.length <= 96_000 &&
          createHash("sha256").update(data).digest("hex").startsWith(part[1]!),
        "Resource digest or size: " + file,
      );
    } else {
      assert(/^assets\/[\w-]+-[\w-]{8}\.(css|js)$/.test(file), "Unexpected asset: " + file);
      if (file.endsWith(".js"))
        for (const { path } of parser.scanImports(data)) {
          assert(/^\.\/[\w-]+\.js$/.test(path), "Unexpected client dependency: " + path);
          pending.add("assets/" + path.slice(2));
        }
      // Vite's preload table includes CSS, and models are URLs in the runtime table.
      for (const [, ref] of data
        .toString()
        .matchAll(/["'(]\/?(assets\/[\w-]+\.(?:js|css|glb|bin))["')]/g))
        pending.add(ref!);
    }
    for (const [suffix, expand] of [
      [".gz", gunzipSync],
      [".br", brotliDecompressSync],
    ] as const) {
      const compressed = files.get(file + suffix);
      assert(
        compressed && expand(compressed, { maxOutputLength: data.length }).equals(data),
        "Invalid encoding: " + file + suffix,
      );
    }
  }
  assert(files.size === top.size + 3 * pending.size, "Unexpected or unreferenced client files");
}

export function cityContents(directory: string, name: City, revision: string, epoch: number) {
  assert(isCity(name), "Unknown city");
  const root = realpathSync(directory);
  const service = join(root, "services", name);
  const host = name + ".leikunx.com";
  const inventory = JSON.parse(read(root, "nginx-routing/production.json").toString());
  const route = inventory.services[name];
  assert(
    inventory.root === "/srv/world" &&
      route?.mode === "api" &&
      route.hostname === host &&
      route.port === ports[name] &&
      route.unit === name + ".service" &&
      route.staticRoot === "/srv/world/services/" + name + "/dist/client" &&
      route.data === "/var/lib/" + name &&
      route.health === "/api/health" &&
      route.originVariable === name.toUpperCase().replaceAll("-", "_") + "_ORIGIN",
    "Wrong city inventory",
  );
  const contents: Contents = new Map();
  const pkg = read(service, "package.json");
  assert(JSON.parse(pkg.toString()).name === name, "Wrong service");
  const backend = read(service, api);
  for (const { path } of new Bun.Transpiler({ loader: "ts" }).scanImports(backend))
    assert(path.startsWith("node:"), "Unexpected API dependency: " + path);
  contents.set("release/package.json", () => pkg);
  contents.set("release/version.json", () => releaseVersion(revision, epoch));
  contents.set("release/" + api, () => backend);
  for (const [file, path] of [
    [host, "nginx-routing/nginx/sites-available/" + host],
    [route.unit, "nginx-routing/systemd/" + route.unit],
    ["activate-" + name + ".sh", "deployment/scripts/activate-zhangzhou.sh"],
    ["reload-city.sh", "deployment/scripts/reload-city.sh"],
  ] as const) {
    const data = read(root, path);
    assert(data.length, "Missing deployment file: " + path);
    contents.set("deploy/" + file, () => data);
  }
  clientFiles(service, "https://" + host + "/", contents);
  return contents;
}

if (import.meta.main) {
  const [revision, output, ...cities] = process.argv.slice(2);
  if (
    !revision ||
    !output ||
    !cities.length ||
    cities.length !== new Set(cities).size ||
    !cities.every(isCity)
  )
    throw new Error(
      "Usage: bun deployment/scripts/package-city.ts <commit> <output> <world-suzhou|world-changsha> [second-city]",
    );
  await withReleaseBuild(revision, async (root, epoch) => {
    for (const name of cities) {
      const files = cityContents(root, name, revision, epoch);
      console.log(
        JSON.stringify(
          await writeArchive(files, epoch, resolve(output), revision, undefined, name),
        ),
      );
    }
  });
}
