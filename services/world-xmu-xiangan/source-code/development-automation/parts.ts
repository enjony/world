import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { resolve } from "node:path";
import sharp from "sharp";

export const hash = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("base64url");
export type Resource = { name: string; hash: string; preview: boolean; urls: string[] };
export const block = 96_000;

// The core GLB has many repeated mesh buffers. Compress it as a whole so
// each HTTP request carries a useful amount of data, then cut ordered parts.
export function split(name: string, bytes: Buffer, preview = false) {
  if (!bytes.length) throw Error("Empty resource " + name);
  const parts = new Map<string, Buffer>();
  const suffix = name.endsWith(".webp") ? ".webp" : name === "bench.glb" ? ".glb" : ".bin";
  const stem = name.split(".")[0] + (preview ? "-preview" : "");
  for (let offset = 0; offset < bytes.length; offset += block) {
    const data = bytes.subarray(offset, offset + block);
    const part = bytes.length > block ? "-" + parts.size : "";
    parts.set("assets/" + stem + part + "-" + hash(data).slice(0, 8) + suffix, data);
  }
  const entry: Resource = { name, preview, hash: hash(bytes), urls: [...parts.keys()] };
  return { entry, parts };
}

export async function resources(models: string) {
  const entries: Resource[] = [];
  const files = new Map<string, Buffer>();
  function add(name: string, bytes: Buffer, preview = false) {
    const { entry, parts } = split(name, bytes, preview);
    entries.push(entry);
    for (const [path, data] of parts) files.set(path, data);
  }
  for (const source of ["campus.glb", "egret.glb", "lanyu.glb"]) {
    const bytes = gzipSync(await readFile(resolve(models, source)), { level: 9 });
    bytes[9] = 3;
    add(source, bytes);
  }
  add("bench.glb", await readFile(resolve(models, "bench.glb")));
  const dir = resolve(models, "materials");
  for (const source of (await readdir(dir)).filter((s) => s.endsWith("_1k.jpg")).sort()) {
    const name = source.replace("_1k.jpg", ".webp");
    const encode = (side: number) =>
      sharp(resolve(dir, source)).resize(side, side).webp({ quality: 80 }).toBuffer();
    if (name.endsWith("_diff.webp")) add(name, await encode(128), true);
    // Keep the most detailed WebP that fits in one response. The editable
    // source textures remain untouched in models/materials.
    for (const side of [1024, 768, 512, 448, 384]) {
      const data = await encode(side);
      if (data.length > block) continue;
      add(name, data);
      break;
    }
    if (!entries.some((e) => e.name === name && !e.preview)) throw Error("Cannot fit " + name);
  }
  return { entries, files };
}
