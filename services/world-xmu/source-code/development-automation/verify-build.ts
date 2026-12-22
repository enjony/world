import { landmarkFiles } from "./landmark-files";
import { unpackSite } from "../frontend-web-ux/src/campus/site-transfer";
import {
  partBytes,
  type ModelParts,
  type ResourceParts,
} from "../frontend-web-ux/src/shared/parts";
import { nearbyLimit } from "../frontend-web-ux/src/pages/home/model-transfer";
import { expandModel } from "../frontend-web-ux/src/shared/expand-model";
import { mapFile } from "../frontend-web-ux/maps";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { gameTitle, siteOrigin } from "../frontend-web-ux/src/shared/site";
import { output, root } from "./config";

const client = resolve(output, "client");
const read = (name: string) => Bun.file(resolve(client, name)).text();
const { origin } = new URL(process.env.WORLD_XMU_ORIGIN || siteOrigin);
const html = await read("index.html");
const missing = await read("404.html");
const board = await read("issues.html");
assert(board.includes('<link rel="canonical" href="https://world-issues.leikunx.com/"'));
assert(board.includes("<title>玩家反馈 · 厦大漫游</title>"));
assert.doesNotMatch(board, /\/src\/|\.(glb|bin)\b|\/api\/save|_telemetry/);
assert.equal([...board.matchAll(/<script\b[^>]*src="\/assets\/[^"]+\.js"/g)].length, 1);
for (const match of board.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)) {
  assert(await Bun.file(resolve(client, match[1]!)).exists(), "Missing " + match[1]);
}
assert.doesNotMatch(board, /\/assets\/(?:launch|App|three|save|feedback)-/);
const campus = await read("campus.html");
for (const page of [html, campus])
  assert.doesNotMatch(page, /\/assets\/(?:issues|issue-types|feedback)-/);

for (const page of [html, missing]) {
  assert(page.includes('<html lang="zh-CN">'));
  assert(page.includes('<link rel="canonical" href="' + origin + '/"'));
  assert(page.includes('<meta property="og:url" content="' + origin + '/"'));
  assert.doesNotMatch(page, /\/src\/|<!--app-|page-state|id="(?:world|hud|save)"|\.glb\b/);
}
for (const page of [html, campus, missing]) {
  for (const match of page.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
    if (match[1] === "/") continue;
    const { pathname } = new URL(match[1]!, origin);
    const file = pathname === "/assets/osm-siming.json" ? pathname + ".gz" : pathname;
    assert(await Bun.file(resolve(client, "." + file)).exists(), "Missing " + match[1]);
  }
}
assert(html.includes("<title>" + gameTitle + "</title>"));
assert(html.includes('<meta property="og:title" content="' + gameTitle + '"'));
assert(html.includes('id="startup" role="status"'));
const data = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
assert(data, "Missing structured data");
const details = JSON.parse(data[1]!);
assert.equal(details["@type"], "VideoGame");
assert.equal(details.name, gameTitle);
assert.equal(details.inLanguage, "zh-CN");
assert.equal(details.url, origin + "/");
assert.equal(details.description, html.match(/<meta name="description" content="([^"]+)"/)?.[1]);

const entries = [...html.matchAll(/<script\b[^>]*\bsrc="(\/assets\/[^"]+\.js)"/g)];
assert.equal(entries.length, 1, "Expected one static module entry");
assert(
  missing.includes("noindex") && missing.includes("<title>页面未找到 · " + gameTitle + "</title>"),
);
assert(missing.includes('href="/"') && !missing.includes("<script"));
assert((await read("robots.txt")).includes("Sitemap: " + origin + "/sitemap.xml"));
assert((await read("sitemap.xml")).includes("<loc>" + origin + "/</loc>"));

// The renderer and game-only data must be discoverable before the tiny
// launcher executes. The viewer has no dependency on the driving grid.
const preloads = [
  ...html.matchAll(/<link rel="modulepreload"[^>]+href="\/assets\/([^"]+\.js)"/g),
].map((match) => match[1]!);
for (const prefix of ["App", "three"])
  assert(
    preloads.some((file) => file.startsWith(prefix + "-")),
    "Missing startup module " + prefix,
  );
assert.equal(new Set(preloads).size, preloads.length, "Duplicate module preloads");
assert(
  !preloads.some((file) =>
    /^(district-shaders|ground|terrain\d+|slope-map|viewpoints|scenery|gardens|colleges|east|haibin-residences|kindergarten|danan-kindergarten|jiannan-seating|desktop|scene-guide|bird-view|aerial-forest|images|model-worker|monuments|landmark-models|furong-plan|siming-details|moto|surf|flight-kit|transit)-/.test(
      file,
    ),
  ),
  "Only preload the entrance",
);
const renderer = preloads.find((file) => file.startsWith("three-"))!;
assert(
  campus.includes('href="/assets/' + renderer + '"'),
  "The sandbox must reuse the game renderer",
);
assert.doesNotMatch(
  await read("assets/" + renderer),
  /from["']\.\/(?:App|model-transfer|reference-views)-/,
  "Renderer depends on game data",
);
for (const page of [html, campus]) {
  assert(page.includes('rel="apple-touch-icon"'));
  assert.equal(
    [...page.matchAll(/rel="icon"/g)].length,
    1,
    "Avoid downloading the same crest twice",
  );
}
assert(await Bun.file(resolve(client, "favicon.ico")).exists(), "Missing legacy icon fallback");
assert.doesNotMatch(
  campus,
  /\/assets\/(?:App|gates|actors|paving|streets|ground|scenery|slope-map)-[\w-]+\.js/,
  "Keep character animation, gate geometry and the driving map out of the viewer",
);
for (const file of new Bun.Glob("assets/*.js").scanSync(client)) {
  const source = await read(file);
  for (const ref of source.matchAll(/["'](?:\.\/|\/assets\/|assets\/)([\w-]+\.(?:js|css))["']/g)) {
    assert(await Bun.file(resolve(client, "assets", ref[1]!)).exists(), "Missing module " + ref[1]);
  }
}
for (const pattern of ["*.html", "*.svg", "assets/*.js", "assets/*.css"])
  for (const file of new Bun.Glob(pattern).scanSync(client))
    for (const suffix of [".br", ".gz"])
      assert(Bun.file(resolve(client, file + suffix)).size > 0, "Missing " + file + suffix);

const source = resolve(root, "source-code/frontend-web-ux/public");
const { paths, site }: { paths: Record<string, ModelParts>; site: ModelParts } = await Bun.file(
  resolve(output, "models.json"),
).json();
const images: Record<string, ResourceParts> = await Bun.file(resolve(output, "images.json")).json();
const referenced = new Set<string>();
async function assemble(stem: string, extension: string, entry: ResourceParts) {
  assert(entry && entry.bytes > 0, "No payload for " + stem);
  assert.equal(entry.files.length, Math.ceil(entry.bytes / partBytes));
  const frame = new Uint8Array(entry.bytes);
  for (const [index, path] of entry.files.entries()) {
    const bytes = await Bun.file(resolve(client, "." + path)).bytes();
    const id = new Bun.CryptoHasher("sha256").update(bytes).digest("hex").slice(0, 16);
    assert.equal(path, stem + "-" + id + extension, "Incorrect part digest " + path);
    const offset = index * partBytes;
    assert.equal(bytes.length, Math.min(partBytes, entry.bytes - offset));
    frame.set(bytes, offset);
    referenced.add(path);
  }
  return frame;
}
for (const name of [
  "hero",
  "egret",
  "siming-gate",
  "siming-detail",
  "transit",
  "watersports",
  "campus-white",
  "luxun",
  "chen-jiageng",
  ...landmarkFiles,
  "campus-overview",
  "campus-site",
]) {
  const stem = "/assets/" + name;
  const entry = name === "campus-site" ? site : paths[stem + ".bin"]!;
  const { buffer } = await assemble(stem, ".bin", entry);
  const siming = name.startsWith("siming-");
  const encoding = siming
    ? "siming"
    : name === "campus-site"
      ? "site"
      : name === "hero" || name === "egret"
        ? "hero"
        : "geometry";
  const glb = expandModel({ buffer, raw: entry.raw, encoding }, unpackSite);
  if (!siming && name !== "campus-overview") {
    const path =
      name === "transit"
        ? resolve(source, "../src/pages/home/transit.glb")
        : resolve(source, "." + stem + ".glb");
    const original = await Bun.file(path).bytes();
    assert(Buffer.from(glb).equals(original), "Decoded geometry changed " + stem);
  }
  for (const part of entry.files) {
    assert.equal(html.includes('href="' + part + '"'), name === "siming-gate");
    if (name === "egret") assert(html.includes(JSON.stringify(part)));
    assert.equal(campus.includes('href="' + part + '"'), name === "campus-overview");
  }
}
for (const [url, data] of Object.entries(images)) {
  const original = await Bun.file(resolve(source, "." + url)).bytes();
  const bytes = await assemble(url.slice(0, -5), ".part", data);
  assert(Buffer.from(bytes).equals(original), "Image changed " + url);
}
const osm = await Bun.file(resolve(client, "assets/osm-siming.json.gz")).bytes();
assert(Buffer.from(Bun.gunzipSync(osm)).equals(Buffer.from(mapFile("osm-siming.json"))));

// Verify the worst combination the nearby cache can retain at once.
const nearbyBytes = ["watersports", "chen-jiageng", "luxun", ...landmarkFiles]
  .map((name) => paths["/assets/" + name + ".bin"]!.bytes)
  .sort((a, b) => b - a)
  .slice(0, nearbyLimit)
  .reduce((total, size) => total + size, 0);
assert(nearbyBytes < 4_000_000, "Nearby model cache exceeds 4 MB");
let files = 0,
  largest = 0;
for (const file of new Bun.Glob("**/*").scanSync({ cwd: client, onlyFiles: true, dot: true })) {
  const bytes = Bun.file(resolve(client, file)).size;
  assert(bytes > 0 && bytes < 100_000, file + " is " + bytes + " bytes");
  if (/\.(bin|part)$/.test(file)) assert(referenced.has("/" + file), "Unused part " + file);
  assert(!file.includes(".glb"), "Unsplit model " + file);
  files++;
  largest = Math.max(largest, bytes);
}
console.log(
  "Verified",
  files,
  "client files, largest",
  largest,
  "bytes,",
  referenced.size,
  "model and image parts",
);
