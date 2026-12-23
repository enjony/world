import { expect, test } from "bun:test";
import { BufferGeometry, PlaneGeometry, Vector3 } from "three";
import survey from "../../../data/survey/terrain/ground.json" with { type: "json" };
import { terrainTiles } from "../src/pages/home/grades";
import { levelScienceSquare } from "../src/pages/home/science-plan";
import { levelFurongCourt } from "../src/pages/home/furong-court";
import { levelGallery } from "../src/pages/home/golf-grade";
import { levelHaiyunSports } from "../src/pages/home/haiyun-sports-grade";
import { grid, gridHeights, unpack } from "../src/pages/home/heightmap";
import { bank } from "../src/pages/home/kindergarten-bank";
import { tunnelZ } from "../src/pages/home/relief";

test("the decoded centimetres reproduce the entire surveyed grid", () => {
  // Repeat the exporter's mixed differences independently of the in-place decoder.
  const bytes: number[] = [];
  function write(n: number) {
    while (n >= 128) {
      bytes.push(128 | (n & 127));
      n >>>= 7;
    }
    bytes.push(n);
  }
  const stride = grid.cols + 1;
  const raw = unpack(survey.cm);
  const cm = Int32Array.from(raw, (y) => Math.round(y * 100));
  expect(cm.length).toBe(stride * (grid.rows + 1));
  expect(raw.every((y, i) => y === Math.fround(cm[i]! / 100))).toBe(true);
  let zeros = 0;
  for (let i = 0; i < cm.length; i++) {
    const left = i % stride !== 0;
    const value =
      cm[i]! -
      (left ? cm[i - 1]! : 0) -
      (cm[i - stride] ?? 0) +
      (left ? (cm[i - stride - 1] ?? 0) : 0);
    if (!value) {
      zeros++;
      continue;
    }
    if (zeros) {
      write(0);
      write(zeros - 1);
      zeros = 0;
    }
    write((value << 1) ^ (value >> 31));
  }
  if (zeros) {
    write(0);
    write(zeros - 1);
  }
  expect(Buffer.from(bytes).equals(Buffer.from(survey.cm, "base64"))).toBe(true);
});

test("gameplay uses the same grid after leveling both sports fields and both entrance squares once", () => {
  const graded = unpack(survey.cm);
  expect(graded.some((height, k) => gridHeights[k] !== height)).toBe(true);
  levelGallery(graded, grid);
  expect(graded.some((height, k) => gridHeights[k] !== height)).toBe(true);
  levelHaiyunSports(graded, grid);
  expect(graded.some((height, k) => gridHeights[k] !== height)).toBe(true);
  levelFurongCourt(graded, grid);
  levelScienceSquare(graded, grid);
  expect(graded.every((height, k) => gridHeights[k] === height)).toBe(true);
});

test("shared tile indices keep the NE–SW diagonal and isolate both portals and the bank", () => {
  const templates = new Map<string, PlaneGeometry>();
  const buffers = new Set();
  let cells = 0;
  let cutTiles = 0;
  for (const tile of terrainTiles(false)) {
    const position = tile.getAttribute("position");
    const x = position.getX(0),
      z = position.getZ(0);
    const dx = (position.getX(position.count - 1) - x) / grid.step;
    const dz = (position.getZ(position.count - 1) - z) / grid.step;
    const key = dx + "x" + dz;
    if (!templates.has(key)) templates.set(key, new PlaneGeometry(dx, dz, dx, dz));
    const expected = templates.get(key)!.index!.array.slice();
    let cut = false;
    for (let r = 0; r < dz; r++)
      for (let c = 0; c < dx; c++) {
        const px = x + c * grid.step,
          pz = z + r * grid.step;
        const wall = px >= bank.west && px < bank.east && pz >= bank.north && pz < bank.south;
        const portal =
          (px === -200 || px === 804) && Math.abs(pz + grid.step / 2 - tunnelZ(px)) <= 6;
        if (wall || portal) {
          const start = 6 * (r * dx + c);
          expected.fill(0, start, start + 6);
          cut = true;
        }
      }
    expect(tile.index!.array).toEqual(expected);
    if (cut) cutTiles++;
    cells += dx * dz;
    buffers.add(tile.index);
  }
  expect(cells).toBe(grid.rows * grid.cols);
  expect(cutTiles).toBe(4);
  expect(buffers.size).toBe(templates.size + cutTiles);
});

test("terrain normals match Three's area weighting inside each tile and grid slopes along seams", () => {
  const { step, x, z, cols, rows } = grid;
  const stride = cols + 1;
  const n = new Vector3();
  for (const tile of terrainTiles(false)) {
    const position = tile.getAttribute("position");
    const reference = new BufferGeometry().setAttribute("position", position).setIndex(tile.index);
    reference.computeVertexNormals();
    const expected = reference.getAttribute("normal");
    const dx = (position.getX(position.count - 1) - position.getX(0)) / step;
    const dz = (position.getZ(position.count - 1) - position.getZ(0)) / step;
    for (let k = 0; k < position.count; k++) {
      const c = k % (dx + 1);
      if (c && c !== dx && k > dx && k < dz * (dx + 1)) continue;
      const i = (position.getX(k) - x) / step;
      const j = (position.getZ(k) - z) / step;
      if (i === 0 || j === 0 || i === cols || j === rows) continue;
      const v = j * stride + i;
      n.set(
        gridHeights[v - 1]! - gridHeights[v + 1]!,
        2 * step,
        gridHeights[v - stride]! - gridHeights[v + stride]!,
      ).normalize();
      expected.setXYZ(k, n.x, n.y, n.z);
    }
    expect(tile.getAttribute("normal").array).toEqual(expected.array);
  }
});

test("the gate draws only its four tiles with independent indices for district replacement", () => {
  const gate = [...terrainTiles(true)];
  expect(gate).toHaveLength(4);
  const starts = gate.map((tile) => {
    const position = tile.getAttribute("position");
    expect(position.count).toBe(65 * 65);
    return [position.getX(0), position.getZ(0)];
  });
  expect(starts).toEqual([
    [-1072, -800],
    [-816, -800],
    [-1072, -544],
    [-816, -544],
  ]);
  expect(gate[0]!.index).not.toBe(terrainTiles(false).next().value!.index);
});
