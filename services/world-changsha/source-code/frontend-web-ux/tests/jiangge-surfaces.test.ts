import { expect, test } from "bun:test";
import * as T from "three";
import { crown } from "../src/eaves";
import { Flags, Lime, Tile } from "../src/finishes";
import type { Vec } from "../src/geography";
import { tower } from "../src/jiangge";
import { podium } from "../src/podium";
import { bend, east, end, entry, half, head, hip, outer, run, side, terrace } from "../src/site";
import { Work } from "../src/workshop";

test("both slopes, cover tile flanks and gable ends face outwards with backface culling", () => {
  const batch = new Work();
  crown(batch, 0, 0, 0, -Math.PI / 2, 9.23, 5.824, 3.56);
  const material = new T.MeshBasicMaterial({ side: T.FrontSide });
  const mesh = batch.finish("crown", material);
  for (const slope of [-1, 1]) {
    const down = (z: number) =>
      new T.Raycaster(new T.Vector3(slope * 2.2, 5, z), new T.Vector3(0, -1, 0)).intersectObject(
        mesh,
        false,
      );
    // A gap between cover tiles must still have the continuous glazed roof below.
    const base = down(0.06);
    expect(base).toHaveLength(1);
    expect(base[0]!.point.y).toBeCloseTo(1.69468, 4);
    expect(base[0]!.face!.normal.x * slope).toBeGreaterThan(0);
    for (const sign of [-1, 1]) {
      const hits = down(0.125 + sign * 0.021);
      expect(hits).toHaveLength(2);
      expect(hits[0]!.face!.normal.z * sign).toBeGreaterThan(0);
      expect(hits[1]!.point.y).toBeCloseTo(base[0]!.point.y, 4);
      const fromEnd = new T.Raycaster(
        new T.Vector3(slope * 0.93, 1.95, sign * 11),
        new T.Vector3(0, 0, -sign),
      );
      const gable = fromEnd.intersectObject(mesh, false);
      expect(gable).toHaveLength(1);
      expect(gable[0]!.point.z).toBeCloseTo(sign * 9.23, 4);
    }
  }
  mesh.geometry.dispose();
  material.dispose();
});

test("the top storey meets the soffit but stays under the curved roof on all four sides", () => {
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const mesh = tower().finish("tower", material);
  const finish = mesh.geometry.getAttribute("finish");
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 1);
  // Sample the low edges and high corners just inside the wall perimeter,
  // clear of the timber hip beams and raised tile strips.
  const samples = [
    [6.924, 0.875],
    [0.23, 10.267],
    [6.435, 10.268],
  ] as const;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      for (const [x, z] of samples) {
        ray.ray.origin.set(sx * x, terrace + 2 * 6.12 + 6, sz * z);
        const hits = ray.intersectObject(mesh, false);
        expect(hits.map((h) => finish.getX(h.face!.a))).toEqual([Tile, Lime, Tile]);
        expect(hits[0]!.point.y - hits[1]!.point.y).toBeGreaterThan(0.02);
        expect(hits[1]!.point.y - hits[2]!.point.y).toBeGreaterThan(0.02);
      }
  mesh.geometry.dispose();
  material.dispose();
});

test("the centre relief, turning landings and stair joints expose only one paving face", () => {
  const batch = new Work();
  podium(batch);
  const material = new T.MeshBasicMaterial({ side: T.FrontSide });
  const mesh = batch.finish("podium", material);
  function check(point: Vec, normal: Vec = [0, 1, 0]) {
    const outward = new T.Vector3(...normal);
    const origin = new T.Vector3(...point).addScaledVector(outward, 0.04);
    const hits = new T.Raycaster(origin, outward.negate(), 0, 0.08).intersectObject(mesh, false);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.distance).toBeCloseTo(0.04, 5);
    expect(mesh.geometry.getAttribute("finish").getX(hits[0]!.face!.a)).toBe(Flags);
  }
  check([hip, terrace - 0.12, 0.26], [1, 0, 0]);
  check([(hip + east) / 2, terrace, 0.21]);
  check([east + 0.02, terrace, 0.21]);
  for (const sign of [-1, 1]) {
    const x = (hip + outer) / 2;
    check([x, half, (sign * (bend + end)) / 2]);
    check([x, half - 0.12, sign * end], [0, 0, sign]);
    for (const offset of [0.02, 0.06]) {
      check([east + offset, terrace, sign * (entry + run / 2)]);
      check([head(sign) + 0.21, terrace, sign * (side + offset)]);
    }
  }
  mesh.geometry.dispose();
  material.dispose();
});
