import { expect, test } from "bun:test";
import { mkdtemp, rm, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { split } from "../assets";
import { site } from "../config";
import { verifyBuild } from "../verify-build";

// A minimal client that exercises Vite's actual URL shape, dynamic imports
// and short numeric notation without depending on a previous local build.
async function fixture() {
  const dir = await mkdtemp(join(tmpdir(), "changsha-audit-"));
  const raw = new Uint8Array(100_001).fill(17);
  const names = [
    "pavilion",
    "building_d",
    "building_k",
    "building_skyscraper_a",
    "building_skyscraper_c",
    "streets",
    "west",
    ...Array.from({ length: 7 }, (_, i) => "blocks_" + i),
  ];
  const models = new Map(
    names.map((name, i) => [name, name === "blocks_4" ? raw : Uint8Array.of(i, 17)]),
  );
  const write = (name: string, data: string | Uint8Array) => Bun.write(join(dir, name), data);
  async function emit(name: string, data: string | Uint8Array) {
    await write(name, data);
    await write(name + ".br", brotliCompressSync(data));
    await write(name + ".gz", gzipSync(data));
  }
  const manifest: Record<string, [string, number][]> = {};
  for (const [key, data] of models) {
    const pieces = split(key, data);
    for (const part of pieces) await emit(part.filename, part.chunk);
    manifest[key] = pieces.map((p) => ["/" + p.filename, p.chunk.length]);
  }
  const pieces = split("blocks_4", raw);
  const rows = manifest.blocks_4!;
  const module = "assets/pieces-Build001.js";
  const script = "assets/game-Build001.js";
  const table = (list: typeof rows) =>
    emit(
      module,
      "const survey={pavilion:[[1,3],[4,5]]},files=" +
        JSON.stringify({ ...manifest, blocks_4: list })
          .replace("96000", "96e3")
          .replace('"blocks_4":', "blocks_4:") +
        ";",
    );
  await table(rows);
  await emit(script, 'import("./pieces-Build001.js");');
  for (const page of ["index.html", "white.html"]) {
    await write(
      page,
      '<title>长沙</title><link rel="canonical" href="' +
        site +
        '/"><script type="module" src="/' +
        script +
        '"></script>',
    );
  }
  await write("favicon.svg", "<svg/>");
  await write("robots.txt", site + "/sitemap.xml");
  await write("sitemap.xml", site + "/");
  return { dir, verify: () => verifyBuild(dir, models), write, emit, table, rows, pieces, script };
}

test("the shipped model list must match the source, including lengths, order and duplicates", async () => {
  const { dir, verify, table, rows, pieces, emit } = await fixture();
  try {
    expect(await verify()).toEqual({
      files: 56,
      models: 5,
      surveys: 9,
      compressed: 34,
      largest: 96000,
    });
    for (const wrong of [
      rows.slice(1),
      [...rows].reverse(),
      [...rows, rows[0]!],
      [[rows[0]![0]!, 96001], rows[1]!],
    ] as (typeof rows)[]) {
      await table(wrong);
      await expect(verify()).rejects.toThrow("Wrong runtime model table");
    }
    await table(rows);
    const part = pieces[0]!;
    await emit(part.filename, new Uint8Array(part.chunk.length).fill(18));
    await expect(verify()).rejects.toThrow("Reconstruction mismatch");
    await emit(part.filename, part.chunk);
    await emit("assets/extra-ae831fea.bin", "extra");
    await expect(verify()).rejects.toThrow("Unreferenced assets");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("reject missing model parts, stale encodings, missing dependencies and the exact 100 KB boundary", async () => {
  const { dir, verify, write, emit, script, pieces } = await fixture();
  try {
    await write(script + ".br", new Uint8Array(100000));
    await expect(verify()).rejects.toThrow("Size violation");
    await write(script + ".br", brotliCompressSync("wrong"));
    await expect(verify()).rejects.toThrow("Invalid compressed contents");
    await emit(script, 'import("./missing-DEADBEEF.js");');
    await expect(verify()).rejects.toThrow("missing-DEADBEEF.js");
    await emit(script, 'import("./pieces-Build001.js");');
    await unlink(join(dir, script + ".gz"));
    await expect(verify()).rejects.toThrow("Missing");
    await emit(script, 'import("./pieces-Build001.js");');
    const part = pieces[0]!.filename;
    for (const suffix of ["", ".gz", ".br"]) await unlink(join(dir, part + suffix));
    await expect(verify()).rejects.toThrow("Missing or duplicate model part");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
