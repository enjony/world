import { createHash } from "node:crypto";
import { basename, dirname, extname, resolve } from "node:path";
import { readFile, writeFile } from "node:fs/promises";
import type { Plugin } from "vite";
import sharp from "sharp";

export const ceiling = 100000,
  blockSize = 96000;
export const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("base64url");
export type RecordOfAsset = {
  source: string;
  preview: false | "first" | "lite";
  bytes: number;
  sha256: string;
  parts: string[];
};

export async function previewTexture(bytes: Buffer, tier: "first" | "lite", source: string) {
  // Repeating surfaces work at 192 px. The panoramic sky fills most of
  // the portrait viewport and needs a wider image even on the first frame.
  const first = source === "heavens.webp" ? 1536 : 192;
  for (const width of tier === "first" ? [first] : [512, 416, 336, 272]) {
    const image = await sharp(bytes)
      .resize({ width, height: width, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 76, alphaQuality: 83 })
      .toBuffer();
    if (image.byteLength <= blockSize) return image;
  }
  throw new Error("Texture preview cannot fit a block");
}

export function split(bytes: Buffer, name: string) {
  const suffix = extname(name);
  const stem = basename(name, suffix);
  const list: { url: string; data: Buffer }[] = [];
  for (let at = 0; at < bytes.byteLength; at += blockSize) {
    const data = bytes.subarray(at, at + blockSize);
    const part = bytes.byteLength > blockSize;
    const tag = part ? stem + "-" + at / blockSize : stem;
    const url = "assets/" + tag + "-" + digest(data).slice(0, 8) + (part ? ".bin" : suffix);
    list.push({ url, data });
  }
  if (!list.length) throw new Error("Empty asset " + name);
  return list;
}

export function partsPlugin(root: string): Plugin {
  const assets = resolve(root, "source-code/frontend-web-ux/src/assets");
  const inventory: RecordOfAsset[] = [];
  return {
    name: "zhangzhou-asset-parts",
    apply: "build",
    enforce: "pre",
    resolveId(id, importer) {
      if (!importer || !/^\.\/assets\/[\w-]+\.(webp|bin|glb)\?url&(chunks|lite|first)$/.test(id))
        return;
      return "\0zz-parts:" + resolve(dirname(importer), id);
    },
    async load(id) {
      if (!id.startsWith("\0zz-parts:")) return;
      const [file, query] = id.slice(10).split("?");
      if (!file || dirname(file) !== assets) throw Error("Invalid asset " + file);
      this.addWatchFile(file);
      const original = await readFile(file);
      const preview = query === "url&lite" ? "lite" : query === "url&first" ? "first" : false;
      const name = basename(file);
      const bytes = preview ? await previewTexture(original, preview, name) : original;
      const items = split(bytes, preview ? name.replace(".webp", "-" + preview + ".webp") : name);
      for (const item of items)
        this.emitFile({ type: "asset", fileName: item.url, source: item.data });
      inventory.push({
        source: name,
        preview,
        bytes: bytes.byteLength,
        sha256: digest(bytes),
        parts: items.map((x) => x.url),
      });
      return (
        "export default " + JSON.stringify(items.map((x) => ["/" + x.url, x.data.length])) + ";"
      );
    },
    // Every entry uses the same terrain and building kit. Fetch them alongside the
    // renderer instead of waiting for the module graph to finish executing.
    transformIndexHtml: {
      order: "post",
      handler() {
        return inventory
          .filter((item) => item.source === "architecture.glb" || item.source === "land.bin")
          .flatMap((item) => item.parts)
          .sort()
          .map((url) => ({
            tag: "link",
            attrs: { rel: "preload", as: "fetch", crossorigin: "anonymous", href: "/" + url },
          }));
      },
    },
    async writeBundle(output, bundle) {
      for (const item of Object.values(bundle)) {
        const size = Buffer.byteLength(item.type === "chunk" ? item.code : item.source);
        if (size >= ceiling)
          throw Error(item.fileName + " exceeds client limit (" + size + " bytes)");
      }
      inventory.sort(
        (a, b) =>
          a.source.localeCompare(b.source) || String(a.preview).localeCompare(String(b.preview)),
      );
      if (!output.dir) throw Error("Missing client output directory");
      await writeFile(
        resolve(output.dir, "../parts.json"),
        JSON.stringify(inventory, null, 2) + "\n",
      );
    },
  };
}
