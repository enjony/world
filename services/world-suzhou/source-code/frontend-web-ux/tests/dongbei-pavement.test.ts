import { afterAll, beforeAll, expect, test } from "bun:test";
import * as T from "three";
import { onApproach } from "../src/districts";
import { avenue } from "../src/dongbei";
import { blocks, zAt } from "../src/dongbei-plan";
import { dongbei, transform, worldBounds, type Point } from "../src/geography";
import { clear, floor } from "../src/park-plan";
import { paths } from "../src/park";
import { resume, valid } from "../src/persistence";
import { aim, grade, move, radius, registerGarden, walkable } from "../src/walking";

const material = new T.MeshBasicMaterial({ side: T.DoubleSide });
const street = avenue(material, material);
beforeAll(() => registerGarden({ clear, floor }));
afterAll(() => {
  street.root.traverse((o) => {
    if (o instanceof T.Mesh) o.geometry.dispose();
  });
  material.dispose();
});

function trip(line: Point[]) {
  const [x, z] = line[0]!;
  const p = { x, z, yaw: 0, pitch: 0 };
  expect(walkable(x, z)).toBe(true);
  for (const target of [...line.slice(1), ...line.slice(0, -1).reverse()]) {
    p.yaw = aim(p, target);
    const distance = Math.hypot(p.x - target[0], p.z - target[1]);
    const n = Math.ceil(distance / 0.087);
    for (let i = 0; i < n; i++) move(p, 1, 0, distance / n);
    if (Math.hypot(p.x - target[0], p.z - target[1]) > 0.001)
      throw Error("Blocked toward " + target + " at " + [p.x, p.z]);
    expect(valid(p)).toBe(true);
  }
}

test("both Dongbei shop walks connect to the road and the garden approaches", () => {
  for (const [start, end, side] of [
    [-249, -680, 1],
    [-210, -313, -1],
  ] as const) {
    const row: Point[] = [
      start,
      ...dongbei
        .map((p) => p[0])
        .reverse()
        .filter((x) => x < start && x > end),
      end,
    ].map((x) => [x, zAt(x) + side * 9.64]);
    trip(row);
  }
  trip([
    [-278, zAt(-278) - 9.64],
    [-278, zAt(-278) + 9.64],
  ]);
  for (const id of [485084780, 685088117]) trip(paths.find(([key]) => key === id)![2]);
  // The museum stop at x = -600 has its own northern forecourt.
  for (const x of [-316, -390, -490, -670]) expect(walkable(x, zAt(x) - 9.64)).toBe(false);
  expect(walkable(-666, -1065)).toBe(false);
  expect(walkable(-213.8, -1183.6)).toBe(false);
});

test("restoring either sidewalk requests Dongbei and keeps the saved landing", () => {
  for (const [x, side] of [
    [-278, -1],
    [-423, 1],
    [-680, 1],
  ] as const) {
    let value: string | null = null;
    const storage = () => ({
      getItem: () => value,
      setItem: (_key: string, next: string) => {
        value = next;
      },
    });
    const walk = resume("", storage);
    Object.assign(walk.pose, { x, z: zAt(x) + side * 9.64 });
    expect(walk.write()).toBe(true);
    const loaded = resume("", storage);
    expect(onApproach(loaded.pose)).toBe(true);
    expect(walkable(loaded.pose.x, loaded.pose.z)).toBe(true);
    expect(loaded.pose).toEqual(walk.pose);
    loaded.checkLanding("");
    expect(loaded.warning).toBe(false);
  }
});

test("the player can walk around the stone wells, but cannot enter the beds or trunks", () => {
  let count = 0;
  for (const { fronts } of blocks)
    for (const { bed } of fronts) {
      if (!bed || bed.x < worldBounds.minX) continue;
      count++;
      const { x, z, angle, width, depth } = bed;
      const at = (u: number, v: number) => transform(x, z, angle, u, v);
      expect(walkable(x, z)).toBe(false);
      for (const side of [-1, 1]) {
        expect(walkable(...at(side * (width / 2 + radius - 0.01), 0))).toBe(false);
        expect(walkable(...at(side * (width / 2 + radius + 0.01), 0))).toBe(true);
        expect(walkable(...at(0, side * (depth / 2 + radius - 0.01)))).toBe(false);
        expect(walkable(...at(0, side * (depth / 2 + radius + 0.01)))).toBe(true);
        expect(walkable(...at(side * (width / 2 + 0.8 * radius), depth / 2 + 0.8 * radius))).toBe(
          true,
        );
      }
    }
  expect(count).toBe(53);
});

test("all in-bounds shop fronts stand on the rendered paving and stop the walker at the sill", () => {
  for (const x of [-213, -398, -575]) {
    street.focus({ x, z: zAt(x), yaw: 0, pitch: 0 }, () => {});
  }
  const slabs: T.Mesh[] = [];
  street.root.traverse((o) => {
    if (!(o instanceof T.Mesh) || o.name === "夏叶") return;
    const g = o.geometry,
      pos = g.getAttribute("position"),
      ix = g.index!;
    const ids: number[] = [];
    for (let i = 0; i < ix.count; i += 3) {
      const a = ix.getX(i),
        b = ix.getX(i + 1),
        c = ix.getX(i + 2);
      if (
        Math.abs(pos.getY(a) - 0.025) < 0.0001 &&
        pos.getY(a) === pos.getY(b) &&
        pos.getY(a) === pos.getY(c)
      )
        ids.push(a, b, c);
    }
    if (ids.length) {
      const geo = new T.BufferGeometry().setAttribute("position", pos);
      geo.setIndex(ids);
      slabs.push(new T.Mesh(geo, material));
    }
  });
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
  let count = 0;
  for (const { fronts, detailed } of blocks)
    for (const { shop } of fronts) {
      if (!shop) continue;
      count++;
      // At the last west shop the map ends before the centre of the facade.
      const lateral = shop.x < worldBounds.minX ? -2.8 : 0;
      const at = (d: number) => transform(shop.x, shop.z, shop.angle, lateral, shop.depth / 2 + d);
      const edge = (detailed ? 0.16 : 0.058) + radius;
      expect(walkable(...at(edge - 0.01))).toBe(false);
      trip([at(1.38), at(0.55)]);
      const [x, z] = at(0.55);
      ray.ray.origin.set(x, 0.3, z);
      const hit = ray.intersectObjects(slabs, false)[0];
      if (!hit) throw Error("Missing pavement at shop " + shop.id);
      expect(hit.point.y).toBeCloseTo(grade(x, z), 4);
    }
  expect(count).toBe(52);
  slabs.forEach((s) => s.geometry.dispose());
});
