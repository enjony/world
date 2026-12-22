import { expect, test } from "bun:test";
import { Raycaster, Vector3 } from "three";
import { ringOf } from "../src/blocks";
import { bridgeBlocked, bridgeSurface } from "../src/bridge-plan";
import type { Block, Street } from "../src/district-data";
import type { Point, Pose } from "../src/geography";
import { streetLines } from "../src/map-drawing";
import { Batch } from "../src/mesh";
import { ground } from "../src/site";
import { streetPlan } from "../src/street-plan";
import { roads } from "../src/terrain";
import { aim, Footprints, grade, move, radius, walkable } from "../src/walking";

async function read<T>(name: string) {
  const file = new URL("../../../data/survey/" + name + ".ndjson", import.meta.url);
  return (await Bun.file(file).text())
    .trim()
    .split("\n")
    .map((row) => JSON.parse(row) as T);
}
const source = await read<Street>("streets");
const segments = streetPlan(source).filter(([id]) => id === 184960662 || id === 660904974);
const walls = new Footprints();
for (const [, , , flat] of await read<Block>("buildings")) walls.add(ringOf(flat));

// Walk along the centre and just inside both edges of the rendered strip.
function offset(line: Point[], shift: number): Point[] {
  return line.map(([x, z], i) => {
    const [a, b] = line[Math.max(0, i - 1)]!,
      [u, v] = line[Math.min(i + 1, line.length - 1)]!;
    const k = shift / Math.hypot(a - u, b - v);
    return [x + (b - v) * k, z + (u - a) * k];
  });
}

function roundTrip(line: Point[]) {
  const [x, z] = line[0]!,
    p: Pose = { x, z, yaw: 0, pitch: 0 };
  let crossings = 0;
  for (const target of [...line.slice(1), ...line.slice(0, -1).reverse()]) {
    p.yaw = aim(p, target);
    const d = Math.hypot(target[0] - p.x, target[1] - p.z);
    const n = Math.ceil(d / 0.091);
    for (let i = 0; i < n; i++) {
      const below = p.under;
      move(p, 1, 0, d / n);
      if (!below && p.under) crossings++;
      if (
        walls.blocked(p.x, p.z) ||
        !walkable(p.x, p.z, p.under) ||
        grade(p.x, p.z, p.under) !== ground
      )
        throw Error("Left the street at " + JSON.stringify(p));
    }
    if (Math.hypot(target[0] - p.x, target[1] - p.z) > 0.00001)
      throw Error("Blocked walking toward " + target + " at " + JSON.stringify(p));
  }
  return crossings;
}

test("both ground routes clear the buildings and rails without jumping to the bridge deck", () => {
  const original = (id: number) => source.find(([key]) => key === id)!;
  const [alley, rest] = segments.filter(([id]) => id === 184960662);
  const east = segments.find(([id]) => id === 660904974)![2];
  expect(alley![2][0]).toEqual(original(184960662)[2][0]);
  expect(alley![2].at(-1)).toEqual(rest![2][0]);
  expect(alley![1]).toBeLessThan(rest![1]);
  expect(rest![2].slice(1)).toEqual(original(184960662)[2].slice(1));
  expect(east).toContainEqual(original(1524178555)[2][1]!);
  for (const point of original(660904974)[2]) expect(east).toContainEqual(point);
  expect(roundTrip([...alley![2], ...rest![2].slice(1)])).toBe(0);
  for (const [id, width, line] of segments) {
    for (const side of [-1, 0, 1]) {
      const trace = offset(line, side * (width / 2 - radius));
      expect(roundTrip(trace)).toBe(id === 660904974 ? 2 : 0);
    }
  }
});

test("the atlas and paving share each detour and leave the old obstructions solid", () => {
  const atlas = streetLines(segments);
  const batch = new Batch();
  roads(batch, segments);
  const mesh = batch.finish("side streets");
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 1);
  function paved(x: number, z: number) {
    ray.ray.origin.set(x, 0.4, z);
    return ray.intersectObject(mesh, false).length > 0;
  }
  for (const [, , line] of segments) {
    expect(atlas.includes("M" + line.map((p) => p.join(" ")).join("L"))).toBe(true);
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1]!,
        [u, v] = line[i]!;
      for (const t of [0.01, 0.5, 0.99]) expect(paved(x + t * (u - x), z + t * (v - z))).toBe(true);
    }
  }
  expect(walls.blocked(493, -108)).toBe(true);
  expect(bridgeBlocked(100.6, -1069.15)).toBe(true);
  expect(bridgeSurface(100.6, -1073)).toBeGreaterThan(ground);
  expect(paved(493, -108)).toBe(false);
  expect(paved(100.6, -1073)).toBe(false);
  mesh.geometry.dispose();
  if (!Array.isArray(mesh.material)) mesh.material.dispose();
});
