import { hash, limit, split, type Entry } from "./parts";
import { plate, plates } from "./plates";
import { compact } from "./compact";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { client, site, web } from "./config";
import { createApp } from "../backend-service";
import { pages, pageName } from "../frontend-web-ux/src/pages";

const serve = await createApp(client);
const html = await readFile(join(client, "index.html"), "utf8");
assert(
  html.includes(site + "/") && html.includes("厦门大学马来西亚分校") && html.includes('id="world"'),
);
for (const path of [
  "/",
  "/sky-view",
  "/sky-view?mode=whitebox",
  "/sky-view?mode=sandbox",
  "/sky-view?mode=other&place=A3",
]) {
  const response = await serve(new Request(site + path));
  assert.equal(response.status, 200);
  const document = await response.text();
  const info = pages[pageName(new URL(path, site))];
  assert(!document.includes("<!-- campus-page -->") && !document.includes("/src/"));
  assert(document.includes(`<title>${info.title}</title>`));
  assert(document.includes(`rel="canonical" href="${site}${info.path}"`));
  assert(document.includes(`property="og:url" content="${site}${info.path}"`));
  assert.equal(document.slice(document.indexOf("<script")), html.slice(html.indexOf("<script")));
}
const indexRedirect = await serve(new Request(site + "/index.html?place=A3"));
assert.equal(indexRedirect.status, 308);
assert.equal(indexRedirect.headers.get("Location"), "/?place=A3");
for (const path of ["/campus", "/campus.html", "/sky-view/"]) {
  const response = await serve(new Request(site + path + "?mode=sandbox&place=A3"));
  assert.equal(response.status, 308);
  assert.equal(response.headers.get("Location"), "/sky-view?mode=sandbox&place=A3");
}
for (const [, path] of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
  assert((await serve(new Request(site + path))).ok, "Missing " + path);
}
for (const file of ["sitemap.xml", "robots.txt"]) {
  const text = await readFile(join(client, file), "utf8");
  assert(text.includes(site + "/"));
}
let largest = 0,
  count = 0;
async function checkTree(path: string) {
  for (const item of await readdir(path, { withFileTypes: true })) {
    const file = join(path, item.name);
    if (item.isDirectory()) await checkTree(file);
    else {
      assert(item.isFile(), "Unexpected link in client " + file);
      const size = Bun.file(file).size;
      assert(size > 0 && size < limit, file + " length " + size);
      largest = Math.max(largest, size);
      count++;
    }
  }
}
await checkTree(client);
const assets = join(client, "assets");
const inventory: Entry[] = JSON.parse(await readFile(join(client, "../resources.json"), "utf8"));
const sourceFolder = join(web, "src/assets");
const sources = (await readdir(sourceFolder)).filter((f) => !f.startsWith(".")).sort();
const sheets = await plates();
assert.equal(sheets.size, 20, "Each of ten sites has a study and detail sheet");
sources.push(...sheets.keys());
sources.sort();
const listed = new Set<string>();
assert.deepEqual(
  inventory
    .filter((e) => !e.preview)
    .map((e) => e.name)
    .sort(),
  sources,
);
const ids = new Set<string>();
for (const name of sources) {
  const sheet = sheets.get(name);
  const source = sheet ? await plate(sheet) : await readFile(join(sourceFolder, name));
  const preview = await compact(name, source);
  for (const entry of inventory.filter((e) => e.name === name)) {
    assert(!ids.has(name + entry.preview), "Duplicate " + name);
    ids.add(name + entry.preview);
    const input = entry.preview ? preview : source;
    assert(input, "No preview for " + name);
    assert.equal(hash(input), entry.hash, "Stale source " + name);
    const files = split(entry.preview ? name.replace(/(\.\w+)$/, "-compact$1") : name, input);
    assert.deepEqual(
      entry.urls,
      files.map((p) => p.fileName),
      "Invalid parts for " + name,
    );
    const all = [];
    for (const url of entry.urls) {
      assert(!listed.has(url), "Repeated part " + url);
      listed.add(url);
      const data = await readFile(join(client, url));
      assert(
        url.endsWith("-" + hash(data).slice(0, 8) + "." + url.split(".").at(-1)),
        "Incorrect digest " + url,
      );
      all.push(data);
    }
    assert.deepEqual(Buffer.concat(all), input, "Source mismatch " + name);
  }
  assert.equal(ids.has(name + "true"), !!preview, "Preview mismatch " + name);
}
assert.equal(ids.size, inventory.length, "Unknown source file");

const names = await readdir(assets);
const deferred = [
  "album",
  "ambient",
  "bicycle",
  "moving-parts",
  "traveller",
  "feedback",
  "footpath",
  "foyer",
  "map-finishes",
  "map-tools",
  "memorial",
  "reflections",
  "shade-trees",
  "turf",
  "walk-controls",
  "site-plates",
  "surroundings",
];
for (const feature of deferred) {
  const chunk = names.find((name) => name.startsWith(feature + "-") && name.endsWith(".js"));
  assert(chunk, "Missing separate module for " + feature);
  assert(!html.includes("/assets/" + chunk), "Eager optional module " + chunk);
}
let bytes = 0;
for (const name of names) {
  const ext = name.split(".").at(-1)!;
  if (["gz", "br"].includes(ext)) {
    // WebP is served verbatim. Only these four types have compressed variants
    // served and checked against the original bytes below.
    assert(
      /\.(js|css|glb|bin)\.(br|gz)$/.test(name) && names.includes(name.slice(0, -3)),
      "Unexpected sidecar " + name,
    );
    continue;
  }
  assert(/^[\w-]+-[\w-]{8}\.(?:js|css|glb|bin|webp)$/.test(name), "Unexpected asset " + name);
  const data = await readFile(join(assets, name));
  const request = async (encoding: string) =>
    serve(new Request(site + "/assets/" + name, { headers: { "Accept-Encoding": encoding } }));
  const original = await request("identity");
  assert(original.ok && original.headers.get("Cache-Control")?.includes("immutable"), name);
  assert.deepEqual(Buffer.from(await original.arrayBuffer()), data, "Identity mismatch " + name);
  if (!["js", "css"].includes(ext))
    assert(listed.has("assets/" + name), "Unlisted resource " + name);
  if (ext === "webp") {
    bytes += data.length;
    continue;
  }
  if (ext === "js") {
    const text = data.toString();
    // These helpers run only at ground level. The shell of a map-only
    // visit must not pull them in through a shared landscape module.
    if (/float football\(|vec3 courtFinish\(|float arrowCoverage\(/.test(text))
      assert(name.startsWith("turf-"), "Walking surface shader in " + name);
    if (text.includes("vec4 mapSport("))
      assert(name.startsWith("map-tools-"), "Illustrated map paint in " + name);
    if (
      /vec3 glazing\(|vec3 nightLight\(|float colonnadeLight\(|vec3 flutedStone\(|vec3 plazaStone\(/.test(
        text,
      )
    )
      assert(name.startsWith("reflections-"), "Walking material shader in " + name);
    if (/vec3 wave\(vec2 d|Lake reflection/.test(text))
      assert(name.startsWith("reflections-"), "Lake reflection in " + name);
    if (/TubeGeometry|TorusGeometry|CatmullRomCurve3/.test(text))
      assert(name.startsWith("bicycle-"), "Bicycle geometry in " + name);
    assert(
      !/map\.xmu\.edu\.cn|vt\.xmu\.edu\.my|sculta-mcp|\/api\/save/.test(text),
      "Unexpected external dependency",
    );
  }
  for (const [coding, unpack] of [
    ["br", brotliDecompressSync],
    ["gzip", gunzipSync],
  ] as const) {
    const res = await request(coding);
    assert.equal(res.headers.get("Content-Encoding"), coding);
    assert.equal(res.headers.get("Vary"), "Accept-Encoding");
    const body = Buffer.from(await res.arrayBuffer());
    assert.deepEqual(unpack(body), data, "Damaged sidecar for " + name);
    if (coding === "br") bytes += body.length;
  }
}
assert.equal((await serve(new Request(site + "/assets/absent.glb"))).status, 404);
console.log(
  "Verified Malaysia pages,",
  count,
  "files, maximum",
  largest,
  "bytes,",
  sources.length,
  "sources,",
  inventory.length - sources.length,
  "previews, identity, gzip and Brotli.",
  bytes,
  "compressed bytes.",
);
