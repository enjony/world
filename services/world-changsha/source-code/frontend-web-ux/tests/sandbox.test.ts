import { beforeAll, expect, test } from "bun:test";
import * as T from "three";
import type { Block, Street } from "../src/district-data";
import { islandLevel, riverLevel } from "../src/geography";
import { whitebox } from "../src/massing";
import { miniature } from "../src/sandbox";
import { bend, east, end, entry, half, hip, outer, run, terrace } from "../src/site";
import { streetPlan } from "../src/street-plan";
import { sheet } from "../src/survey-sheet";

let root: T.Group, vegetation: T.Group, clay: T.Group;
beforeAll(async () => {
  const read = (name: string) => Bun.file(new URL("../../../data/survey/" + name, import.meta.url));
  async function lines<Row>(name: string): Promise<Row[]> {
    return (await read(name + ".ndjson").text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
  }
  const blocks = [
    ...(await lines<Block>("buildings")),
    ...((await read("west.json").json()) as Block[]),
  ];
  const streets = streetPlan(await lines<Street>("streets"));
  clay = whitebox(blocks, streets);
  ({ root, vegetation } = miniature(blocks, streets));
  clay.updateMatrixWorld(true);
  root.updateMatrixWorld(true);
});

const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
function top(target: T.Object3D, x: number, z: number, y = 480) {
  ray.ray.origin.set(x, y, z);
  return ray.intersectObject(target, true)[0]?.point.y;
}

test("both models terminate on a single rectangular sheet without uncovered bank or channel edges", () => {
  const white = clay.getObjectByName("白模 · 河岸与街道")!;
  const ground = root.getObjectByName("两岸、橘子洲与路网")!;
  const channel = root.getObjectByName("湘江")!;
  const bounds = (g: T.Group) => new T.Box3().setFromObject(g, true);
  expect(bounds(clay).equals(bounds(root))).toBe(true);
  const { west, east, north, south } = sheet;
  for (const mesh of [white, ground, channel]) {
    const box = new T.Box3().setFromObject(mesh, true);
    expect(box.min.x).toBeGreaterThanOrEqual(west);
    expect(box.max.x).toBeLessThanOrEqual(east);
    expect(box.min.z).toBeGreaterThanOrEqual(north);
    expect(box.max.z).toBeLessThanOrEqual(south);
  }
  for (let i = 0; i < 24; i++) {
    const x = west + ((i + 0.37) / 24) * (east - west),
      z = north + ((i + 0.37) / 24) * (south - north);
    for (const [u, v] of [
      [x, north + 0.01],
      [x, south - 0.01],
      [west + 0.01, z],
      [east - 0.01, z],
    ] as const) {
      const water = top(channel, u, v);
      const bank = top(ground, u, v);
      expect(top(white, u, v)).toBeDefined();
      expect(bank ?? water).toBeDefined();
      if (water !== undefined) expect(top(white, u, v)).toBeCloseTo(riverLevel, 4);
    }
  }
});

test("water, the island, market gates, bridge pin and pavilion agree with the walk", () => {
  const bridge = root.getObjectByName("橘子洲大桥")!;
  const tower = root.getObjectByName("杜甫江阁")!;
  const river = root.getObjectByName("湘江")!;
  expect(top(bridge, -358.25, -1179.68)).toBeCloseTo(12.04, 3);
  expect(top(clay, -358.25, -1179.68)).toBeCloseTo(12.04, 3);
  for (const model of [tower, clay]) {
    expect(top(model, (hip + east) / 2, 0.1, 4)).toBeCloseTo(terrace, 4);
    for (const sign of [-1, 1]) {
      expect(top(model, (outer + hip) / 2, (sign * (bend + end)) / 2, 4)).toBeCloseTo(half, 4);
      expect(top(model, (hip + east) / 2, sign * (entry + run / 2), 4)).toBeCloseTo(terrace, 4);
    }
    expect(top(model, 0, 0)).toBeCloseTo(25.343, 3);
  }
  for (const x of [-275, -800]) expect(top(river, x, -819)).toBeCloseTo(riverLevel, 4);
  expect(top(river, -637, -846.15)).toBeUndefined();
  expect(top(root.getObjectByName("两岸、橘子洲与路网")!, -637, -846.15)).toBeCloseTo(
    islandLevel,
    1,
  );
  const markets = root.getObjectByName("天心老街")!;
  expect(top(markets, 318, -1125)).toBeGreaterThan(7);
  expect(top(markets, 300, -766)).toBeGreaterThan(7);
  expect(top(markets, 175, -640)).toBeDefined();
});

test("the vegetation toggle removes the grove instances and garden foliage only", () => {
  let crowns = 0,
    triangles = 0,
    calls = 0;
  root.traverseVisible((o) => {
    if (!(o instanceof T.Mesh)) return;
    if (o instanceof T.InstancedMesh) crowns += o.count;
    triangles += (o.geometry.index!.count / 3) * (o instanceof T.InstancedMesh ? o.count : 1);
    calls++;
  });
  expect(crowns).toBeGreaterThan(1500);
  expect(triangles).toBeLessThan(750000);
  expect(calls).toBeLessThan(85);
  expect(vegetation.parent).toBe(root);
  vegetation.visible = false;
  const remaining: string[] = [];
  root.traverseVisible((o) => remaining.push(o.name));
  expect(remaining).not.toContain("夏叶");
  expect(remaining).not.toContain("橘园与花坛");
  expect(remaining).not.toContain("香樟");
  for (const title of ["杜甫江阁", "橘子洲大桥", "橘子洲 · 旧址与池园", "江阁南厢", "坡子街"])
    expect(remaining).toContain(title);
  vegetation.visible = true;
});
