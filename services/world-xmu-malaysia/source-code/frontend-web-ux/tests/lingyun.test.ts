import { expect, test } from "bun:test";
import * as T from "three";
import { lingyunRoof, towers } from "../src/districts";
import { Finish, Model, readComponents } from "../src/kit";
import { navigation } from "../src/navigation";
import { residences } from "../src/residences";
import { local, offset } from "../src/survey";

const nav = navigation();
const model = new Model();
residences(model);
const bytes = await Bun.file(
  new URL("../src/assets/architecture.glb", import.meta.url),
).arrayBuffer();
const { root } = model.build(
  await readComponents(bytes),
  new T.MeshBasicMaterial({ side: T.FrontSide }),
);
const panels = root.children.filter((o) => o.name === "Surfaces 0");

function finish(hit: T.Intersection | undefined) {
  if (!hit?.face || !(hit.object instanceof T.Mesh)) throw Error("Missing surface");
  const a = hit.object.geometry.getAttribute("illustration");
  return a.getW(a instanceof T.InstancedBufferAttribute ? hit.instanceId! : hit.face.a);
}

test("Ling Yun roof planes meet at the mark with outward tiles and an inward soffit", () => {
  const ray = new T.Raycaster();
  for (const tower of towers) {
    const { half, reach } = lingyunRoof(tower);
    for (let i = 0; i < 4; i++) {
      const wing = offset(tower.base, 0, 0, (i * Math.PI) / 2);
      for (const z of [0.04, half - 0.01, half + 0.01, reach - 0.04]) {
        for (const s of [-1, 1]) {
          const p = local(wing, s * (Math.min(half, z) - 0.012), z);
          ray.ray.origin.set(p.x, tower.ridge + 1, p.z);
          ray.ray.direction.set(0, -1, 0);
          const tile = ray.intersectObjects(panels)[0]!;
          expect(finish(tile)).toBe(Finish.Tile);
          expect(tile.face!.normal.y).toBeGreaterThan(0.8);
          expect(tile.point.y).toBeCloseTo(
            tower.ridge - ((tower.id === "LY1" ? 8.94 : 6.64) * z) / reach,
            3,
          );
          ray.ray.origin.y = tower.ridge - 10;
          ray.ray.direction.set(0, 1, 0);
          const lining = ray.intersectObjects(panels)[0]!;
          expect(finish(lining)).toBe(Finish.Wood);
          expect(lining.face!.normal.y).toBeLessThan(-0.8);
          expect(tile.point.y - lining.point.y).toBeCloseTo(0.18, 3);
          expect(nav.air(p.x, p.z, tile.point.y - 0.01)).toBe(false);
          expect(nav.air(p.x, p.z, tile.point.y + 1.4)).toBe(true);
        }
      }
    }
  }
});

test("open descent beside the galleries, protected crowns, terraces and circular porches", () => {
  for (const t of towers) {
    const { top } = lingyunRoof(t);
    expect(nav.air(t.base.x, t.base.z, t.ridge - 0.01)).toBe(false);
    expect(nav.air(t.base.x, t.base.z, t.ridge + 0.5)).toBe(true);
    for (let i = 0; i < 4; i++) {
      const wing = offset(t.base, 0, 0, (i * Math.PI) / 2);
      const head = local(wing, 0, t.length);
      expect(nav.air(head.x, head.z, top(i) + 2.25)).toBe(false);
      expect(nav.air(head.x, head.z, top(i) + 2.9)).toBe(true);
      const flank = local(wing, 10.91, 10.91);
      expect(nav.air(flank.x, flank.z, 27)).toBe(true);
      const edge = local(wing, 6.59, 12.98);
      expect(nav.landing(edge.x, edge.z, 80)).toBe(false);
      expect(nav.walk(edge.x, edge.z)).toBe(true);
      expect(nav.flightColumn(edge.x, edge.z, 0, 4)).toBe(false);
      expect(nav.air(edge.x, edge.z, 6)).toBe(true);
    }
  }
});

test("the two upper floors stop at the inner bays and leave an open flight path over the terrace", () => {
  const ray = new T.Raycaster();
  for (const tower of towers) {
    if (tower.id === "LY1") continue; // The longer wings have a different clerestory.
    const terrace = tower.ridge - 17.2;
    for (const i of [1, 3]) {
      const wing = offset(tower.base, 0, 0, (i * Math.PI) / 2);
      const inside = local(wing, 0, 14.4);
      const outside = local(wing, 0, 15.7);
      ray.far = 14;
      ray.ray.direction.set(0, -1, 0);
      ray.ray.origin.set(inside.x, tower.ridge, inside.z);
      const slab = ray.intersectObject(root, true)[0]!;
      expect(slab.point.y).toBeCloseTo(terrace + 7.708, 3);
      expect(nav.air(inside.x, inside.z, slab.point.y - 0.05)).toBe(false);
      expect(nav.air(inside.x, inside.z, slab.point.y + 0.05)).toBe(true);
      expect(nav.air(outside.x, outside.z, terrace + 3)).toBe(true);
      ray.ray.origin.set(outside.x, tower.ridge, outside.z);
      expect(ray.intersectObject(root, true)).toHaveLength(0);

      ray.far = 2;
      for (const s of [-1, 1]) {
        ray.ray.direction.set(-s * Math.cos(wing.yaw), 0, s * Math.sin(wing.yaw));
        for (const z of [10.04, 13.06]) {
          const p = local(wing, s * (tower.width / 2 + 1.3), z);
          for (const dy of [1.72, 5.52]) {
            ray.ray.origin.set(p.x, terrace + dy, p.z);
            const pane = ray.intersectObject(root, true)[0]!;
            expect(finish(pane)).toBe(Finish.Glass);
            expect(pane.distance).toBeCloseTo(1.199, 3);
          }
        }
      }
    }
  }
});

test("the projecting LY1 clerestory is solid and the passage beside the end wing stays open", () => {
  const t = towers.find((t) => t.id === "LY1")!;
  const { shoulder } = lingyunRoof(t);
  const window = local(t.base, 0, 11.8);
  expect(nav.air(window.x, window.z, shoulder - 1.1)).toBe(false);
  expect(nav.air(window.x, window.z, shoulder - 4.2)).toBe(true);
  const path = local(t.base, 6.86, 18.44);
  expect(nav.walk(path.x, path.z, 0.46)).toBe(true);
  expect(nav.landing(path.x, path.z, 70)).toBe(true);
});

test("recessed stair heads have solid spandrels above the arch", () => {
  const ray = new T.Raycaster();
  ray.far = 2;
  for (const t of towers) {
    const { top } = lingyunRoof(t);
    const sample = (x: number, y: number) => {
      const p = local(t.base, x, t.length + 1.5);
      ray.ray.origin.set(p.x, top(0) + y, p.z);
      ray.ray.direction.set(-Math.sin(t.base.yaw), 0, -Math.cos(t.base.yaw));
      return ray.intersectObject(root, true)[0]!;
    };
    const glass = sample(0.43, 1.25),
      masonry = sample(1.24, 1.54);
    expect(finish(glass)).toBe(Finish.RecessedGlass);
    expect(finish(masonry)).toBe(Finish.Plaster);
    expect(glass.distance - masonry.distance).toBeGreaterThan(0.34);
  }
});

test("the raised number, balcony rail and glass are separate surfaces", () => {
  const t = towers.find((t) => t.id === "LY2")!;
  const ray = new T.Raycaster();
  ray.far = 2;
  ray.ray.direction.set(-Math.sin(t.base.yaw), 0, -Math.cos(t.base.yaw));
  const sample = (x: number, y: number, z: number) => {
    const p = local(t.base, x, z);
    ray.ray.origin.set(p.x, y, p.z);
    return ray.intersectObject(root, true)[0]!;
  };
  const sign = sample(t.length - 2.82, lingyunRoof(t).top(1) - 4.5, t.width / 2 + 1.5);
  expect(finish(sign)).toBe(Finish.Steel);
  expect(sign.distance).toBeCloseTo(1.03, 2);
  for (const floor of [3.51, 7.02, 10.53]) {
    const rail = sample(3.65, floor + 0.69, t.length + 1.5);
    const behind = sample(3.65, floor + 0.81, t.length + 1.5);
    expect(finish(rail)).toBe(Finish.Steel);
    expect(finish(behind)).toBe(Finish.Glass);
    expect(behind.distance - rail.distance).toBeGreaterThan(0.2);
  }
});

test("Ling Yun brick walls and piers stop at the first plaster storey without a second skin", () => {
  const ray = new T.Raycaster();
  const walls = root.children.filter((o) => o.name.startsWith("masonry/0/"));
  for (const tower of towers) {
    const joint = tower.brickLevels * 3.51;
    for (let i = 0; i < 4; i++) {
      const wing = offset(tower.base, 0, 0, (i * Math.PI) / 2);
      // Probe a front pier and a side wall away from the windows and floor bands.
      for (const [x, z, yaw] of [
        [2.1, tower.length + 1.5, wing.yaw],
        [tower.width / 2 + 1, 6.9, wing.yaw + Math.PI / 2],
      ] as const) {
        const p = local(wing, x, z);
        ray.ray.direction.set(-Math.sin(yaw), 0, -Math.cos(yaw));
        ray.far = 1.05;
        for (const side of [-1, 1]) {
          ray.ray.origin.set(p.x, joint + side * 1.5, p.z);
          const layers = ray.intersectObjects(walls).map(finish);
          expect(layers).toEqual([side < 0 ? Finish.Brick : Finish.Plaster]);
        }
      }
    }
  }
});
