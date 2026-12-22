import { expect, test } from "bun:test";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { compressAssets } from "../src";

test("gzip and Brotli preserve binary assets and skip already compressed images", async () => {
  const directory = await mkdtemp(join(tmpdir(), "world-assets-"));
  try {
    const data = Buffer.from([0, 255, 17, 180, 31, 0]);
    const file = join(directory, "scene.glb");
    await Bun.write(file, data);
    await Bun.write(join(directory, "image.webp"), data);
    await compressAssets(directory);
    await compressAssets(directory);
    expect((await Bun.file(file + ".gz").bytes())[9]).toBe(3);
    expect(gunzipSync(await Bun.file(file + ".gz").bytes())).toEqual(data);
    expect(brotliDecompressSync(await Bun.file(file + ".br").bytes())).toEqual(data);
    expect((await readdir(directory)).sort()).toEqual([
      "image.webp",
      "scene.glb",
      "scene.glb.br",
      "scene.glb.gz",
    ]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("entry pages and SVG icons keep their uncompressed fallbacks", async () => {
  const directory = await mkdtemp(join(tmpdir(), "world-shell-"));
  try {
    const files = ["index.html", "favicon.svg"];
    for (const name of files) await Bun.write(join(directory, name), "厦大漫游");
    await compressAssets(directory);
    for (const name of files) {
      const file = join(directory, name);
      const data = Buffer.from(await Bun.file(file).bytes());
      expect(gunzipSync(await Bun.file(file + ".gz").bytes())).toEqual(data);
      expect(brotliDecompressSync(await Bun.file(file + ".br").bytes())).toEqual(data);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
