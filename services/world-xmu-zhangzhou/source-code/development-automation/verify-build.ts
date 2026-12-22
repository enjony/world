import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { client, root, site, web } from "./config";
import { ceiling, digest, previewTexture, split, type RecordOfAsset } from "./parts";
import { decode } from "../frontend-web-ux/src/land";
import { unpack } from "../frontend-web-ux/src/finishes";
import { architecture } from "../frontend-web-ux/src/architecture";

const original = resolve(web, "src/assets");
const read = (name: string) => readFile(resolve(client, name));
const files = (await readdir(client, { recursive: true, withFileTypes: true })).filter((file) =>
  file.isFile(),
);
const found = new Set<string>();
const assetNames = new Set<string>();
let largest = 0,
  compressed = 0;
for (const entry of files) {
  const name = resolve(entry.parentPath, entry.name)
    .slice(client.length + 1)
    .replaceAll("\\", "/");
  found.add(name);
  const bytes = await read(name);
  ok(
    bytes.length > 0 && bytes.length < ceiling,
    "Out of budget: " + name + " (" + bytes.length + ")",
  );
  largest = Math.max(largest, bytes.length);
  const base = name.replace(/\.(?:br|gz)$/, "");
  if (base !== name) {
    ok(/\.(?:js|css|glb|bin)$/.test(base), name);
    const unpacked = base + ".br" === name ? brotliDecompressSync(bytes) : gunzipSync(bytes);
    ok(unpacked.equals(await read(base)), "Invalid compression: " + name);
    compressed++;
  } else if (name.startsWith("assets/")) {
    ok(/-[\w-]{8}\.(?:js|css|bin|glb|webp)$/.test(name), "Unversioned: " + name);
    if (!/\.(?:js|css)$/.test(name)) assetNames.add(name);
  } else ok(["index.html", "sitemap.xml", "robots.txt", "favicon.svg"].includes(name), name);
}
for (const name of found) {
  if (/\.(?:js|css|bin|glb)$/.test(name))
    for (const ext of [".br", ".gz"]) ok(found.has(name + ext), "Missing " + name + ext);
}
const list: RecordOfAsset[] = await Bun.file(resolve(root, "dist/parts.json")).json();
const sources = new Set(await readdir(original));
const records = new Set<string>();
const javascript = (
  await Promise.all(
    [...found].filter((f) => f.endsWith(".js")).map(async (f) => (await read(f)).toString()),
  )
).join("\n");
for (const item of list) {
  ok(/^[\w-]+\.(?:webp|bin|glb)$/.test(item.source));
  const key = item.source + ":" + item.preview;
  ok(!records.has(key), "Duplicate source " + key);
  records.add(key);
  const file = await readFile(resolve(original, item.source));
  const bytes = item.preview ? await previewTexture(file, item.preview, item.source) : file;
  const name = item.preview
    ? item.source.replace(".webp", "-" + item.preview + ".webp")
    : item.source;
  deepStrictEqual(
    item.parts,
    split(bytes, name).map((p) => p.url),
    key,
  );
  strictEqual(item.bytes, bytes.byteLength, key);
  strictEqual(item.sha256, digest(bytes), key);
  const result = Buffer.concat(await Promise.all(item.parts.map(read)));
  ok(bytes.equals(result), "Reconstruction mismatch: " + key);
  for (const url of item.parts) {
    ok(assetNames.delete(url), "Missing or reused " + url);
    ok(javascript.includes("/" + url), "Unreferenced " + url);
  }
  if (!item.preview) sources.delete(item.source);
  const buffer = Uint8Array.from(result).buffer;
  if (item.source === "land.bin") decode(buffer);
  if (item.source === "cover.bin") decode(buffer, 5, 31);
  if (item.source === "finishes.bin") unpack(buffer, architecture().panels);
}
deepStrictEqual([...assetNames], [], "Extra assets");
deepStrictEqual([...sources], [], "Sources missing from client");
const html = (await read("index.html")).toString();
ok(html.includes("厦大漫游 · 漳州校区") && html.includes('href="' + site + '/"'));
ok(!html.includes("%ORIGIN%") && !html.includes("/src/") && !html.includes("inspect.html"));
const sitemap = await read("sitemap.xml");
for (const path of ["/", "/sky-view", "/sky-view?mode=sandbox"])
  ok(sitemap.includes(site + path + "</loc>"));
ok((await read("robots.txt")).includes(site + "/sitemap.xml"));
const viewerLinks = new Set(["sky-view?mode=whitebox", "sky-view?mode=sandbox"]);
for (const [, attr, link] of html.matchAll(/(src|href)="\/([^"]+)"/g)) {
  if (attr === "href" && viewerLinks.delete(link!)) continue;
  ok(found.has(link!), "Missing HTML resource " + link);
}
strictEqual(viewerLinks.size, 0, "Both sky views must be linked from the game");
console.log(
  "Zhangzhou",
  files.length,
  "files,",
  list.length,
  "reconstructed resources,",
  compressed,
  "compression checks, max",
  largest,
  "bytes",
);
