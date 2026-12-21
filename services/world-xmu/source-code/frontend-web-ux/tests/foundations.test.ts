import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import survey from "../../../data/survey/terrain/buildings.json" with { type: "json" };
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus, cube } from "../src/pages/home/campus";
import { map, type Outline } from "../src/pages/home/geography";
import { terrainHeight, tunnelFloor, tunnelZ } from "../src/pages/home/relief";
import { Game } from "../src/pages/home/game";
import { portalBuilding } from "../src/pages/home/passages";

// Independent dense samples on the exported footprints. Neither the reference
// centre height nor the generator's grid-intersection algorithm is used here.
function clearance(ring: Outline, bottom: number) {
  let worst = -Infinity;
  let a = ring.at(-1)!;
  for (const b of ring) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.19));
    for (let i = 0; i < n; i++)
      worst = Math.max(
        worst,
        bottom - (terrainHeight(a[0] + (dx * i) / n, a[1] + (dz * i) / n) - 0.034),
      );
    a = b;
  }
  return worst;
}

function corners(matrix: T.Matrix4, bounds: T.Box3): Outline {
  const { min, max } = bounds;
  const point = new T.Vector3();
  return [
    [min.x, min.z],
    [max.x, min.z],
    [max.x, max.z],
    [min.x, max.z],
  ].map(([u, v]) => {
    point.set(u!, min.y, v!).applyMatrix4(matrix);
    return [point.x, point.z];
  });
}

test("all footprint shells and every scheduled footing meet the grass without moving the roof", async () => {
  const file = new URL("../public/assets/siming.glb", import.meta.url);
  const { scene } = await new GLTFLoader().parseAsync(await Bun.file(file).arrayBuffer(), "");
  const meshes: T.InstancedMesh[] = [];
  scene.traverse((m) => {
    if (m instanceof T.InstancedMesh) meshes.push(m);
  });
  const original = meshes.map((m) => m.instanceMatrix.array.slice());
  gradeBuildings(scene);
  const rings = new Map(map.buildings.map(([id, , p]) => ["OSM " + id, p]));
  const pose = new T.Matrix4();
  let adjusted = 0,
    shells = 0,
    worst = -Infinity,
    topError = 0;
  for (const [g, m] of meshes.entries()) {
    const ring = rings.get(m.userData.kind);
    const runs = survey.shifts[g]!;
    const bases = (survey.bases as Record<number, number[]>)[g] ?? [];
    const changed = new Set<number>();
    for (let k = 0; k < bases.length; k += 3) {
      const first = bases[k]!,
        last = first + bases[k + 1]!;
      for (let i = first; i < last; i++) changed.add(i);
    }
    if (!ring && changed.size === 0) continue;
    m.geometry.computeBoundingBox();
    const bounds = m.geometry.boundingBox!;
    let from = 0,
      to = 0;
    for (let k = 0; k < runs.length; k += 2) {
      const end = from + runs[k]!,
        mm = runs[k + 1];
      if (mm == null) {
        from = end;
        continue;
      }
      for (; from < end; from++, to++) {
        if (!ring && !changed.has(to)) continue;
        if (ring) shells++;
        if (changed.has(to)) adjusted++;
        m.getMatrixAt(to, pose);
        const before = original[g]!,
          pos = from * 16;
        const top = before[pos + 13]! + mm / 1000 + before[pos + 5]! * bounds.max.y;
        const e = pose.elements;
        topError = Math.max(topError, Math.abs(e[13] + e[5] * bounds.max.y - top));
        const gap = clearance(ring ?? corners(pose, bounds), e[13] + e[5] * bounds.min.y);
        if (gap > 0.001)
          throw Error(
            "Daylight under " + g + "/" + to + " (" + m.userData.kind + ") " + gap + " m",
          );
        worst = Math.max(worst, gap);
      }
    }
    expect(to).toBe(m.count);
  }
  expect(adjusted).toBeGreaterThan(11000);
  expect(shells).toBe(204);
  expect(topError).toBeLessThan(0.00005);
  expect(worst).toBeLessThan(0);
});

test("an offset rotated foundation follows the slope, not its parent's centre height", () => {
  const c = new Campus(new T.Scene(), new Game());
  c.place(-895, -453, 0.4);
  c.base = terrainHeight(-895, -453);
  c.support(5, 4, -2, 53, 8, 22, "#ddd", 0.65);
  const m = c.bins.get(cube)![0]!.matrix;
  cube.computeBoundingBox();
  const e = m.elements,
    p = c.project(5, -2);
  expect(e[12]).toBeCloseTo(p.x, 6);
  expect(e[14]).toBeCloseTo(p.z, 6);
  expect(e[13] + e[5] / 2).toBeCloseTo(c.base + 8, 6);
  expect(clearance(corners(m, cube.boundingBox!), e[13] - e[5] / 2)).toBeLessThan(0);
});

test("Furong's west building rests on the north cut without closing the vault", () => {
  const c = new Campus(new T.Scene(), new Game());
  portalBuilding(c);
  cube.computeBoundingBox();
  const parts = c.bins.get(cube)!;
  expect(parts.length).toBe(2);
  for (const { matrix } of parts) {
    const ring = corners(matrix, cube.boundingBox!);
    const e = matrix.elements;
    const bottom = e[13] - e[5] / 2;
    expect(e[13] + e[5] / 2).toBeGreaterThanOrEqual(tunnelFloor + 6.55);
    expect(clearance(ring, bottom)).toBeLessThan(0);
    // The opening is straight, so its signed distance is affine on each face.
    if (bottom < tunnelFloor + 5.2)
      for (const [x, z] of ring) expect(tunnelZ(x) - z).toBeGreaterThan(4.1);
  }
});
