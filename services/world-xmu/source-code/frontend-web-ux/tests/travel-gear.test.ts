import { expect, test } from "bun:test";
import * as T from "three";
import { Game } from "../src/pages/home/game";
import { equipment, hull, parachute } from "../src/pages/home/travel-gear";

test("late detail waits for the next descent, without a second import or two visible sails", async () => {
  const root = new T.Group(),
    scene = new T.Scene();
  let built = 0,
    requested = 0;
  const load = Promise.withResolvers<() => string>();
  const rig = equipment<() => string>(
    scene,
    root,
    () => {
      requested++;
      return load.promise;
    },
    () => {
      built++;
      return () => "basic";
    },
    true,
  );
  const visible = () => root.children.filter((child) => child.visible).length;
  expect(rig.use(false)).toBeUndefined();
  expect(requested).toBe(0);
  expect(visible()).toBe(0);
  // Boost and powered flight can start the download without a parachute.
  expect(rig.use(true, false)).toBeUndefined();
  expect(built).toBe(0);
  expect(rig.use(true, true)?.()).toBe("basic");
  expect(visible()).toBe(1);
  load.resolve(() => "detailed");
  await rig.prepare();
  expect(rig.use(true, true)?.()).toBe("basic");
  expect(visible()).toBe(1);
  rig.use(true, false);
  expect(rig.use(true, true)?.()).toBe("detailed");
  expect(visible()).toBe(1);
  rig.use(false);
  expect(visible()).toBe(0);
  expect([built, requested]).toEqual([1, 1]);
});

test("a moving two-handed harness keeps all lines attached through deployment and turns", () => {
  const root = new T.Group();
  const straps = [-1, 1].map((s) => ({
    grip: new T.Vector3(0.36 * s, 1.6, -0.1),
    shoulder: new T.Vector3(0.22 * s, 1.4, 0.05),
  }));
  const update = parachute(root, straps);
  const fabric = root.children.find((p) => p instanceof T.Mesh) as T.Mesh;
  const ropes = root.children.find((p) => p instanceof T.LineSegments) as T.LineSegments;
  const end = ropes.geometry.getAttribute("position");
  expect(end.count).toBe(16);
  const g = new Game();
  g.toggleFlight();
  for (let i = 0; i < 180; i++) g.tick(1 / 60, 0, 0, false, false);
  g.toggleFlight();
  let open = false,
    bank = false;
  const anchor = new T.Vector3();
  for (let i = 0; i < 180; i++) {
    g.tick(1 / 60, i < 90 ? -0.6 : 0.8, 0.35, false, false);
    if (!g.canopy) continue;
    straps[0]!.grip.y = 1.62 + Math.sin(i / 12) * 0.2;
    update(g);
    open ||= g.canopy === 1;
    bank ||= Math.abs(fabric.rotation.z) > 0.02;
    const wing = fabric.geometry.getAttribute("position");
    for (let p = 0; p < end.count; p += 2) {
      const strap = straps[p < end.count / 2 ? 0 : 1]!;
      expect(
        anchor.fromBufferAttribute(end, p).distanceTo(p % 4 === 0 ? strap.shoulder : strap.grip),
      ).toBeLessThan(0.00001);
      if (i % 13 === 0) {
        const tip = new T.Vector3().fromBufferAttribute(end, p + 1);
        let gap = Infinity;
        for (let j = 0; j < wing.count; j++)
          gap = Math.min(
            gap,
            anchor.fromBufferAttribute(wing, j).applyMatrix4(fabric.matrix).distanceTo(tip),
          );
        expect(gap).toBeLessThan(0.00001);
      }
    }
  }
  expect(open && bank).toBe(true);
});

test("the standing area and grips of the watercraft exist before optional spray and detail", () => {
  const root = new T.Group();
  const run = hull(root);
  run(3);
  root.updateMatrixWorld();
  const bounds = new T.Box3().setFromObject(root);
  expect(bounds.min.y).toBeLessThan(-0.17);
  expect(bounds.max.y).toBeGreaterThan(1.03);
  for (const side of [-1, 1]) {
    const grip = new T.Vector3(0.268 * side, 1.035, -0.435);
    const foot = new T.Vector3(0.132 * side, 0, 0);
    for (const at of [grip, foot])
      expect(root.children.some((item) => new T.Box3().setFromObject(item).containsPoint(at))).toBe(
        true,
      );
  }
});
