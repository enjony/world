import { expect, test } from "bun:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { construct } from "../region/whitebox";

test("Sculta preserves metres, instance transforms and courtyards when exporting and reading the roofs", async () => {
  const folder = await mkdtemp(resolve(tmpdir(), "suzhou-roofs-"));
  try {
    const shell = [
      [3000, 120],
      [3012, 120],
      [3012, 128],
      [3000, 128],
    ];
    const garden = [
      [3002, 122],
      [3002, 124],
      [3006, 124],
      [3006, 122],
    ];
    const rows = [
      [30, 11, "甲", [shell]],
      [30, 11, "乙", [shell.map(([x, y]) => [x! + 30, y!])]],
      [30, 13, "丙", [shell.map(([x, y]) => [x!, y! + 40]), garden.map(([x, y]) => [x!, y! + 40])]],
    ];
    await writeFile(
      resolve(folder, "web-blocks.json"),
      JSON.stringify({ city: "suzhou", source: "fixture", records: rows }),
    );
    await writeFile(
      resolve(folder, "blocks.json"),
      JSON.stringify({
        meta: { source_sha256: "fixture" },
        buildings: rows.map((_, i) => ({ id: "fixture-" + i })),
      }),
    );
    await construct(folder, folder);
    const index = JSON.parse(await readFile(resolve(folder, "index.json"), "utf8"));
    expect(index).toMatchObject({
      city: "suzhou",
      count: 3,
      holes: 1,
      errors: [],
      engine: "sculta-3d 0.4.7",
    });
    expect(index.volume).toBeCloseTo(96 * 11 + 88 * 6.5, 3);
    const out = JSON.parse(await readFile(resolve(folder, "city.json"), "utf8"));
    expect(out.records[1][3][0]).toContainEqual([3030, 120]);
    expect(out.records[2][3][1]).toContainEqual([3002, 162]);
    expect(out.records[2][1]).toBe(13);
    const part = resolve(folder, index.files[0].name);
    expect((await readFile(part + ".glb")).toString("ascii", 0, 4)).toBe("glTF");
    expect(await readFile(part + ".sculta", "utf8")).toContain("holes=");
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}, 30000);
