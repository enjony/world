import { expect, test } from "bun:test";
import { gzipSync, brotliCompressSync } from "node:zlib";
import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { campusAssets, limit, split, hash } from "../parts";

test("split at the byte ceiling, reconstruct exactly and leave room for sidecars", () => {
  expect(() => split("empty.glb", Buffer.alloc(0))).toThrow(/Empty/);
  for (const size of [1, 95_999, 96_000, 99_499, 99_999, 100_000, 192_000, 875_410]) {
    const original = randomBytes(size);
    const parts = split("bronze.glb", original);
    expect(Buffer.concat(parts.map((p) => p.bytes))).toEqual(original);
    for (const { fileName, bytes } of parts) {
      expect(fileName).toContain("-" + hash(bytes).slice(0, 8) + ".");
      expect(bytes.length).toBeLessThan(limit);
      expect(gzipSync(bytes).length).toBeLessThan(limit);
      expect(brotliCompressSync(bytes).length).toBeLessThan(limit);
    }
  }
});

test("only changed source sections need new cache keys", () => {
  const source = Buffer.alloc(205_000);
  const first = split("sky.webp", source);
  source[96001] = 19;
  const last = split("sky.webp", source);
  expect(first[0]!.fileName).toBe(last[0]!.fileName);
  expect(first[1]!.fileName).not.toBe(last[1]!.fileName);
  expect(first[2]!.fileName).toBe(last[2]!.fileName);
});

test("reusing the Vite plugin writes only the resources in the latest build", async () => {
  // On macOS /var is a symlink. Use the same canonical path Vite gives its plugins.
  const root = await mkdtemp(join(await realpath(tmpdir()), "xmum-resources-"));
  try {
    const assets = join(root, "src/assets");
    const input = join(root, "src/main.js");
    await mkdir(assets, { recursive: true });
    await writeFile(input, 'import data from "./assets/lake.bin?url&campus"; console.log(data);');
    const plugin = campusAssets(root);
    for (const length of [200_000, 100]) {
      const source = Buffer.alloc(length, 1);
      await writeFile(join(assets, "lake.bin"), source);
      await build({
        root,
        configFile: false,
        envFile: false,
        logLevel: "silent",
        plugins: [plugin],
        build: { outDir: "dist/client", rollupOptions: { input } },
      });
      const urls = split("lake.bin", source).map((part) => part.fileName);
      const inventory = await Bun.file(join(root, "dist/resources.json")).json();
      expect(inventory).toEqual([{ name: "lake.bin", preview: false, hash: hash(source), urls }]);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
