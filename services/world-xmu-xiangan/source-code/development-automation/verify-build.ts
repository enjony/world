import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import sharp from "sharp";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { startBackend } from "../backend-service";
import { hash, type Resource } from "./parts";

const root = "dist/client/";
const listing = await readdir(root, { recursive: true, withFileTypes: true });
let largest = 0;
for (const file of listing) {
  if (file.isDirectory()) continue;
  assert(file.isFile(), file.name);
  const bytes = await readFile(file.parentPath + "/" + file.name);
  largest = Math.max(largest, bytes.length);
  assert(bytes.length && bytes.length < 100_000, "Invalid client size " + file.name);
  if (!/\.(js|css|bin|glb)$/.test(file.name)) continue;
  for (const [suffix, decode] of [
    [".gz", gunzipSync],
    [".br", brotliDecompressSync],
  ] as const) {
    const packed = await readFile(file.parentPath + "/" + file.name + suffix);
    assert(decode(packed).equals(bytes), "Invalid compressed file " + file.name + suffix);
  }
}
const server = await startBackend(undefined, 0);
try {
  const request = (path: string) => fetch(new URL(path, server.url), { redirect: "manual" });
  const get = async (path: string) => {
    const r = await request(path);
    assert.equal(r.status, 200, path);
    return r;
  };
  const page = await (await get("/campus?mode=sandbox")).text();
  assert.match(page, /厦门大学翔安校区/);
  const sitemap = await (await get("/sitemap.xml")).text();
  for (const path of ["/", "/sky_view", "/sky_view?mode=sandsandbox"])
    assert(sitemap.includes(path + "</loc>"), "Missing sitemap entry " + path);
  const script = page.match(/src="(\/assets\/index-[\w-]{8}\.js)"/)?.[1];
  assert(script && !page.includes("%SITE%"));
  const js = await get(script);
  assert.match(js.headers.get("content-type") ?? "", /javascript/);
  assert.match(js.headers.get("cache-control") ?? "", /immutable/);
  const entry = await js.text();
  for (const path of [
    "/",
    "/sky_view",
    "/sky_view?mode=sandsandbox",
    "/sky-view?mode=whitebox",
    "/sky-view?mode=sandbox",
  ])
    assert.equal(await (await get(path)).text(), page, path);
  for (const [path, target] of [
    ["/index.html", "/"],
    ["/campus.html", "/campus"],
    ["/sky-view/", "/sky-view"],
    ["/sky_view/", "/sky_view"],
  ]) {
    const res = await request(path + "?mode=sandbox");
    assert.equal(res.status, 308);
    assert.equal(res.headers.get("location"), target + "?mode=sandbox");
  }
  for (const path of [
    "/missing.js",
    "/campus.glb",
    "/assets/missing.bin",
    "/api/missing",
    "/models/campus.blend",
    "/resources.json",
  ])
    assert.equal((await request(path)).status, 404, path);
  const manifest: Resource[] = await Bun.file("dist/resources.json").json();
  const icon = (await get("/favicon.svg")).arrayBuffer();
  assert(page.includes("data:image/svg+xml;base64," + Buffer.from(await icon).toString("base64")));
  const starts = [
    ...page.matchAll(/<link rel="preload" as="fetch" href="\/([^"]+)" crossorigin>/g),
  ];
  assert.deepEqual(
    starts.map((m) => m[1]),
    manifest.find((r) => r.name === "campus.glb")!.urls,
  );
  const required = new Set(["campus.glb", "bench.glb", "egret.glb", "lanyu.glb"]);
  for (const source of await readdir("models/materials")) {
    if (!source.endsWith("_1k.jpg")) continue;
    const name = source.replace("_1k.jpg", ".webp");
    required.add(name);
    if (name.endsWith("_diff.webp")) required.add("preview/" + name);
  }
  for (const item of manifest) {
    const key = (item.preview ? "preview/" : "") + item.name;
    assert(required.delete(key), "Unexpected or duplicate resource " + key);
    const buffers: Buffer[] = [];
    for (const url of item.urls) {
      assert(entry.includes("/" + url), "Unreachable part " + url);
      const data = Buffer.from(await (await get("/" + url)).arrayBuffer());
      assert(url.includes("-" + hash(data).slice(0, 8) + "."), "Incorrect content hash " + url);
      buffers.push(data);
    }
    const buffer = Buffer.concat(buffers);
    assert.equal(hash(buffer), item.hash, "Resource mismatch " + key);
    if (item.name.endsWith(".webp")) {
      assert.equal(item.urls.length, 1);
      const { format, width, height } = await sharp(buffer).metadata();
      assert(
        format === "webp" && width === height && (item.preview ? width === 128 : width >= 384),
      );
      continue;
    }
    const glb = item.name === "bench.glb" ? buffer : gunzipSync(buffer);
    assert(glb.equals(await readFile("models/" + item.name)), "Model mismatch " + key);
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer, "");
    assert(scene.children.length);
    if (item.name === "campus.glb") {
      for (const id of ["XA01", "XA02", "XA03", "XA04", "XA05", "XA07", "XA09", "XA13", "XA14"])
        assert(
          scene.children.some((o) => o.name.startsWith(id)),
          id,
        );
    }
  }
  assert.equal(required.size, 0, "Missing resources: " + [...required].join(", "));
  console.log("Verified Xiang’an resources", manifest.length, "largest file", largest, "bytes");
} finally {
  await server.stop(true);
}
