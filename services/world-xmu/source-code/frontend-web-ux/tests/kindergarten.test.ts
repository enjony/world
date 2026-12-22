import { expect, test } from "bun:test";
import { InstancedMesh, Scene } from "three";
import { isSaveData } from "../../backend-service/save";
import { roofMap } from "../src/pages/home/blender-buildings";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { kindergarten, kindergartenScene } from "../src/pages/home/kindergarten";
import { edgeZ } from "../src/pages/home/kindergarten-bank";
import { gate, site, steps } from "../src/pages/home/kindergarten-steps";
import { road, terrainHeight } from "../src/pages/home/relief";
import { walkFromScene } from "../src/pages/home/scene-guide";

function create(high: boolean) {
  const c = new Campus(new Scene(), new Game(), high);
  c.sign = () => {};
  c.lot = "previous";
  c.finishKey = "arts";
  c.seed = 15;
  c.place(4, 8, 1);
  c.base = 9;
  kindergarten(c);
  return c;
}

test("the Baicheng kindergarten preserves the same footprint on phone and desktop", () => {
  const mobile = create(false);
  const desktop = create(true);
  expect(mobile.game.obstacles).toEqual(desktop.game.obstacles);
  expect(desktop.bins.size).toBeGreaterThan(0);
  const parts = (c: Campus) => [...c.bins.values()].flat();
  expect(parts(desktop).length).toBeGreaterThan(parts(mobile).length);
  for (const c of [mobile, desktop]) {
    expect([c.ox, c.oz, c.axis, c.base, c.seed, c.lot, c.finishKey, c.rooftop]).toEqual([
      4,
      8,
      1,
      9,
      15,
      "previous",
      "arts",
      false,
    ]);
    expect(
      parts(c).every(
        ({ matrix }) => matrix.elements.every(Number.isFinite) && matrix.determinant() > 0,
      ),
    ).toBe(true);
    expect(c.game.solid(-120, 188, 0.34)).toBe(true);
    expect(c.game.solid(-120, 205, 0.34)).toBe(true);
    expect(c.game.solid(-173, 197.6, 0.34)).toBe(true);
  }
});

test("the upper road stays open around the bend and up to the kindergarten entrance", () => {
  const c = create(false);
  const path = road(129281220);
  let samples = 0;
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1]!;
    const [x1, z1] = path[i]!;
    const n = Math.ceil(Math.hypot(x1 - x, z1 - z) / 0.5);
    for (let j = 0; j < n; j++) {
      const u = x + ((x1 - x) * j) / n,
        v = z + ((z1 - z) * j) / n;
      if (u < -203 || u > -49 || v < 150) continue;
      expect(c.game.solid(u, v, 1.1)).toBe(false);
      samples++;
    }
  }
  expect(samples).toBeGreaterThan(300);
  c.place(-118, 195.9, 0.209);
  for (let i = -61; i < 21; i += 0.5) {
    const p = c.project(i, -22.6);
    expect(c.game.solid(p.x, p.z, 0.4)).toBe(false);
  }
});

test("each kindergarten view starts a walk on the public street", () => {
  const { game } = create(false);
  expect(kindergartenScene.views).toHaveLength(4);
  for (const [index, view] of kindergartenScene.views.entries()) {
    expect(view.every(Number.isFinite)).toBe(true);
    const [p, yaw, pitch] = walkFromScene(kindergartenScene, index);
    expect(game.teleport(p, yaw, pitch)).toBe(true);
    expect(game.player.x).toBeCloseTo(p.x, 3);
    expect(game.player.z).toBeCloseTo(p.z, 3);
    expect(game.height).toBeCloseTo(terrainHeight(p.x, p.z), 2);
    expect(game.solid(p.x, p.z, 0.34)).toBe(false);
    const saved = game.snapshot();
    expect(isSaveData(saved)).toBe(true);
    game.restore(saved);
    expect(game.snapshot()).toEqual(saved);
  }
});

test("visitors climb each entrance tread, stop at the door and descend to the spur", () => {
  const c = create(false);
  c.place(...site);
  const g = c.game;
  const start = c.project(gate, -22.6);
  expect(g.teleport(start, Math.PI - site[2])).toBe(true);
  const initial = g.height;
  for (const direction of [1, -1]) {
    const levels = new Set<number>([g.height]);
    let rise = 0;
    for (let i = 0; i < 104; i++) {
      const y = g.height;
      g.tick(1 / 60, 0, direction, false, false);
      rise = Math.max(rise, Math.abs(g.height - y));
      levels.add(g.height);
      if (direction < 0 && g.player.z <= start.z) break;
    }
    for (let i = 0; i < steps.count; i++) expect(levels.has(steps.level(i))).toBe(true);
    expect(rise).toBeLessThan(0.205);
    if (direction > 0) {
      expect(g.height).toBeCloseTo(steps.top, 3);
      const run = Math.hypot(g.player.x - start.x, g.player.z - start.z);
      expect(run).toBeGreaterThan(6);
      expect(run).toBeLessThan(7.2);
    } else expect(g.height).toBeCloseTo(initial, 1);
  }
  g.driving = true;
  const approach = c.project(gate, -24.4);
  expect(g.teleport(approach, Math.PI - site[2])).toBe(true);
  for (let i = 0; i < 120; i++) g.tick(1 / 60, 0, 1, false, false);
  expect(Math.hypot(g.car.x - approach.x, g.car.z - approach.z)).toBeCloseTo(2.35, 1);
  expect(g.height).toBeLessThan(steps.level(0));
});

test("both sides of the retaining wall stop pedestrians, motorcycles and cars", () => {
  const g = create(false).game;
  for (let x = -192; x <= -134; x += 0.25) {
    expect(g.solid(x, edgeZ(x), 0.34)).toBe(true);
  }
  for (const x of [-186, -168, -141]) {
    const seam = edgeZ(x);
    for (const side of [-1, 1]) {
      for (const vehicle of ["foot", "bike", "car"]) {
        g.driving = vehicle === "car";
        const z = seam + 4 * side;
        expect(g.teleport({ x, z }, side === 1 ? 0 : Math.PI)).toBe(true);
        expect(g.subject.z).toBeCloseTo(z, 3);
        if (vehicle === "bike") g.toggleBike();
        const start = g.height;
        for (let i = 0; i < 120; i++) g.tick(1 / 60, 0, 1, true, false);
        // Compare the front axle with the same wall that stops the walker.
        expect(g.biking).toBe(vehicle === "bike");
        const gap = (g.subject.z - seam) * side - (g.biking ? 0.78 : 0);
        expect(gap).toBeGreaterThan(0.4);
        expect(gap).toBeLessThan(g.driving ? 3.55 : 1.5);
        if (g.biking) {
          expect(g.solid(x, g.player.z - 0.78 * side, 0.34)).toBe(false);
          expect(g.solid(x, g.player.z - 0.8 * side, 0.34)).toBe(true);
        }
        expect(Math.abs(g.height - start)).toBeLessThan(0.2);
      }
    }
  }
});

test("both seaward gables have three distinct roof levels that follow the same building floor", () => {
  const c = create(false);
  const roofs = roofMap();
  for (const [geometry, parts] of c.bins) {
    const selected = parts.filter(({ rooftop }) => rooftop);
    if (!selected.length) continue;
    const mesh = new InstancedMesh(geometry, undefined, selected.length);
    selected.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
    roofs.index(mesh);
  }
  c.place(-118, 195.9, 0.209);
  for (const [u, v] of [
    [-46, -8.7],
    [-30, 9.6],
  ] as const) {
    const y = [0, 6, 12].map((step) => {
      const p = c.project(u + step, v + 1);
      return roofs.surfaces.height(p.x, p.z)!;
    });
    expect(y[0]! - terrainHeight(c.ox, c.oz)).toBeGreaterThan(8);
    expect(y[1]! - y[0]!).toBeCloseTo(3.58, 2);
    expect(y[2]! - y[1]!).toBeCloseTo(3.58, 2);
  }
});
