// Package only the selected service’s public entries and reachable resources.
// The root build also verifies reconstruction against the source assets.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { lstatSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import {
  readReleaseFile as read,
  releaseVersion,
  staticNames,
  withReleaseBuild,
} from "./package-release";
import { writeArchive, type Contents } from "./release-archive";

const ports = {
  "world-suzhou": 3032,
  "world-changsha": 3030,
  "world-xmu-malaysia": 3026,
  "world-xmu-xiangan": 3023,
} as const;
type City = keyof typeof ports;
function isCity(name: string): name is City {
  return Object.hasOwn(ports, name);
}
const api = "source-code/backend-service/index.ts";
function clientFiles(service: string, origin: string, contents: Contents, name: City) {
  const malaysia = name === "world-xmu-malaysia";
  const xiangan = name === "world-xmu-xiangan";
  const campus = malaysia || xiangan;
  const pages = xiangan
    ? ["index.html"]
    : malaysia
      ? ["index.html", "whitebox.html", "sandbox.html"]
      : ["index.html", "white.html"];
  const top = new Set([...pages, "favicon.svg", "robots.txt", "sitemap.xml"]);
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
      (xiangan ||
        files.get(pages[1]!)!.includes('<link rel="canonical" href="' + origin + 'sky-view"')) &&
      files.get("robots.txt")!.includes(origin + "sitemap.xml") &&
      files.get("sitemap.xml")!.includes("<loc>" + origin + "</loc>") &&
      (xiangan || files.get("sitemap.xml")!.includes("<loc>" + origin + "sky-view</loc>")),
    "Unexpected production origin",
  );
  const pending = new Set<string>();
  if (xiangan) {
    for (const path of ["sky_view", "sky_view?mode=sandsandbox"])
      assert(files.get("sitemap.xml")!.includes("<loc>" + origin + path + "</loc>"), "Missing Xiang’an map: " + path);
  }
  if (malaysia) {
    const sandbox = origin + "sky-view?mode=sandbox";
    assert(files.get("sandbox.html")!.includes('<link rel="canonical" href="' + sandbox + '"'));
    assert(files.get("sitemap.xml")!.includes("<loc>" + sandbox + "</loc>"));
  }
  if (campus) {
    // The walk and map choose compact and full assets at run time. Check
    // the ordered resource table and leave the table itself off the host.
    const manifest: { name: string; preview: boolean; hash: string; urls: string[] }[] = JSON.parse(
      read(service, "dist/resources.json").toString(),
    );
    for (const source of xiangan
      ? ["campus.glb", "bench.glb", "egret.glb", "lanyu.glb"]
      : ["architecture.glb", "casting.glb", "cladding.bin", "parcels.bin", "planting.bin"])
      assert(
        manifest.some((item) => item.name === source && !item.preview),
        "Missing resource: " + source,
      );
    for (const item of manifest) {
      const hash = createHash("sha256");
      for (const path of item.urls) {
        const data = files.get(path);
        assert(data && /^assets\/[\w-]+\.(?:webp|glb|bin)$/.test(path), "Missing part: " + path);
        hash.update(data);
        pending.add(path);
      }
      assert(
        item.urls.length && hash.digest("base64url") === item.hash,
        "Resource mismatch: " + item.name,
      );
    }
  }
  let rawImages = 0;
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
    const part = campus
      ? /^assets\/[\w-]+-([\w-]{8})\.(bin|glb|webp)$/.exec(file)
      : /^assets\/[\w-]+-([0-9a-f]{8})\.(bin|glb)$/.exec(file);
    if (part) {
      assert(
        data.length <= (campus ? 99_499 : 96_000) &&
          createHash("sha256")
            .update(data)
            .digest(campus ? "base64url" : "hex")
            .startsWith(part[1]!),
        "Resource digest or size: " + file,
      );
      if (part[2] === "webp") {
        rawImages++;
        continue;
      }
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
  assert(
    files.size === top.size + 3 * pending.size - 2 * rawImages,
    "Unexpected or unreferenced client files",
  );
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
  clientFiles(service, "https://" + host + "/", contents, name);
  return contents;
}

// A baseline is a local service build. Validate its identity before starting
// the clean build. The shared archive writer compares each asset byte for byte.
export function cityPackageOptions(args: string[]) {
  const flag = args.indexOf("--previous-service");
  const [revision, output, ...cities] = flag === -1 ? args : args.slice(0, flag);
  const previous = flag === -1 ? undefined : args[flag + 1];
  if (
    !revision ||
    !output ||
    !cities.length ||
    cities.length !== new Set(cities).size ||
    (flag !== -1 &&
      (cities.length !== 1 ||
        args.length !== flag + 2 ||
        !previous ||
        previous.startsWith("--"))) ||
    !cities.every(isCity)
  )
    throw new Error(
      "Usage: bun deployment/scripts/package-city.ts <commit> <output> <service> [service... | --previous-service <previousRoot>]\n" +
        "Services: " +
        Object.keys(ports).join(", "),
    );
  let previousRoot: string | undefined;
  if (previous !== undefined) {
    const path = resolve(previous);
    assert(lstatSync(path).isDirectory(), "Expected a previous service directory");
    previousRoot = realpathSync(path);
    const pkg = JSON.parse(read(previousRoot, "package.json").toString());
    assert(pkg?.name === cities[0], "Wrong previous service");
    const assets = join(previousRoot, "dist/client/assets");
    assert(
      lstatSync(assets).isDirectory() && realpathSync(assets) === assets,
      "Invalid previous service assets",
    );
  }
  return { revision, output: resolve(output), cities, previousRoot };
}

if (import.meta.main) {
  const { revision, output, cities, previousRoot } = cityPackageOptions(process.argv.slice(2));
  await withReleaseBuild(revision, async (root, epoch) => {
    for (const name of cities) {
      const files = cityContents(root, name, revision, epoch);
      console.log(
        JSON.stringify(await writeArchive(files, epoch, output, revision, previousRoot, name)),
      );
    }
  });
}
