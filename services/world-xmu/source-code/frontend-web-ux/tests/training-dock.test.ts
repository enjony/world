import { expect, test } from "bun:test";
import { mapFile, mapFiles } from "../maps";
import { isSaveData } from "../../backend-service/save";
import { Game, distance, stops } from "../src/pages/home/game";
import {
  inside,
  map,
  reservoir,
  span,
  waterHeight,
  wasInletSpur,
} from "../src/pages/home/geography";
import {
  dockHeading,
  dockHeight,
  mooringBlocked,
  wasOnOldDock,
} from "../src/pages/home/training-dock";

// Mooring origin and shoreline tangent from blender/watersports.py.
// Positive v is forward from the shore. Positive u is the player's right.
const heading = (-95 * Math.PI) / 180;
const c = Math.cos(heading),
  s = Math.sin(heading);
const surface = 41.018;
function at(u: number, v: number) {
  return { x: 84.5 + u * c + v * s, z: -340.5 + u * s - v * c };
}
function world() {
  const game = new Game();
  for (const [, outline] of map.water)
    game.obstacles.push({ ...span(outline), height: 0.01, outline });
  return game;
}
function start(u: number, v: number) {
  const g = world();
  const point = at(u, v);
  expect(g.teleport(point, heading)).toBe(true);
  expect(g.player).toMatchObject(point);
  return g;
}
function move(g: Game, frames: number, forward = 0, lateral = 0) {
  for (let i = 0; i < frames; i++) g.tick(1 / 60, lateral, forward, false, false);
}
function reload(g: Game) {
  const state = JSON.parse(JSON.stringify(g.snapshot()));
  expect(isSaveData(state)).toBe(true);
  const copy = world();
  copy.restore(state);
  expect(copy.snapshot()).toEqual(state);
  expect(copy.height).toBeCloseTo(g.height, 5);
  return copy;
}

test("the shore steps, gangway and both T arms replace water with a walkable deck", () => {
  for (const [u, v, h] of [
    [0, -4.4, 0],
    [0, -4.05, 0.08],
    [0, -3.74, 0.226],
    [0, 0, 0.341],
    [0, 6, 0.27],
    [-7.8, 11, 0.27],
    [7.8, 11, 0.27],
  ] as const) {
    const g = start(u, v);
    const { x, z } = g.player;
    expect(dockHeight(x, z)).toBeCloseTo(h, 5);
    expect(waterHeight(x, z)).toBeUndefined();
    expect(g.height).toBeCloseTo(surface + h, 5);
    expect(g.solid(x, z, 0.34)).toBe(false);
  }
  const g = start(0, -5.35);
  const visited = new Set<number>();
  for (let frame = 0; frame < 229; frame++) {
    move(g, 1, 1);
    expect(g.boating).toBe(false);
    const h = dockHeight(g.player.x, g.player.z);
    if (h !== undefined) visited.add(Math.round(h * 1000));
  }
  expect([...visited]).toEqual([0, 80, 226, 341, 270]);
  expect(distance(g.player, at(0, 11))).toBeLessThan(0.3);
  reload(g);
});

test("the inner seam of the T deck belongs to the pier, clear of the moored boats", () => {
  const g = world();
  // This world point maps exactly to v=10. Computing it through heading can
  // move it a few floating-point increments to either side on other runtimes.
  const seam = at(3.3, 10);
  expect(dockHeight(seam.x, seam.z)).toBeCloseTo(0.27, 5);
  expect(mooringBlocked(seam.x, seam.z, 0.34)).toBe(false);
  expect(g.solid(seam.x, seam.z, 0.34)).toBe(false);
  for (const side of [-1, 1]) {
    for (const u of [2.7, 3.3, 5.3, 5.7]) {
      const hull = at(side * u, 9.999);
      expect(mooringBlocked(hull.x, hull.z, 0.34)).toBe(true);
      const { x, z } = at(side * u, 10.001);
      expect(dockHeight(x, z)).toBeCloseTo(0.27, 5);
      expect(mooringBlocked(x, z, 0.34)).toBe(false);
      expect(g.solid(x, z, 0.34)).toBe(false);
    }
  }
});

test("the rails stop a walking player on either side and cars cannot enter", () => {
  for (const side of [-1, 1]) {
    const g = start(0, -1.5);
    const rail = at(side * 1.38, -1.5);
    expect(mooringBlocked(rail.x, rail.z, 0)).toBe(true);
    expect(g.solid(rail.x, rail.z, 0.34)).toBe(true);
    move(g, 60, 0, side);
    expect(distance(g.player, at(side * 0.96, -1.5))).toBeLessThan(0.15);
    expect(g.boating).toBe(false);
    expect(g.height).toBeCloseTo(surface + 0.341, 5);
  }
  const g = world();
  g.interact();
  expect(g.driving).toBe(true);
  const p = at(0, -3);
  expect(g.solid(p.x, p.z, 1.05)).toBe(true);
});

test("moored dragon boats, kayaks and boards block travel while nearby water is open", () => {
  for (const [u, v] of [
    [0.5, 12.85],
    [-0.3, 15.45],
    [-1.1, 18.05],
    [2.12, 6.72],
    [-2.12, 6.72],
    [3.24, 6.72],
    [-3.24, 6.72],
    [5.37, 7.83],
    [-5.37, 7.83],
  ] as const) {
    const p = at(u, v);
    expect(mooringBlocked(p.x, p.z, 0.34)).toBe(true);
    expect(waterHeight(p.x, p.z)).toBeCloseTo(surface, 5);
  }
  const g = start(0, 11);
  move(g, 60, 1);
  expect(distance(g.player, at(0, 12))).toBeLessThan(0.15);
  expect(g.boating).toBe(false);
  // Go around the ends and approach the outside of the boats by water.
  const boat = start(7.5, 11);
  move(boat, 80, 1);
  expect(boat.boating).toBe(true);
  expect(boat.height).toBeCloseTo(surface, 5);
  const near = at(0, 20);
  expect(mooringBlocked(near.x, near.z, 0.34)).toBe(false);
  move(boat, 80, 0, -1);
  move(boat, 80, -1);
  expect(boat.boating).toBe(true);
  const { x, z } = boat.player;
  expect(mooringBlocked(x, z, 0.34)).toBe(false);
  const v = (x - 84.5) * s - (z + 340.5) * c;
  expect(v).toBeGreaterThanOrEqual(19.1);
  expect(v).toBeLessThan(19.25);
});

test("stepping off either end boards a boat and returning restores walking", () => {
  for (const side of [-1, 1]) {
    const g = start(side * 7.5, 11);
    move(g, 22, 0, side);
    expect(g.boating).toBe(true);
    expect(g.height).toBeCloseTo(surface, 5);
    const boat = reload(g);
    move(boat, 24, 0, -side);
    expect(boat.boating || boat.flying).toBe(false);
    expect(boat.height).toBeCloseTo(surface + 0.27, 5);
    reload(boat);
  }
});

test("a flight over the pier lands on foot and a legacy boat save on the deck is repaired", () => {
  const g = start(0, 6);
  const deck = { ...g.player };
  g.toggleFlight();
  move(g, 90);
  expect(g.flying).toBe(true);
  expect(g.height).toBeGreaterThan(surface + 10);
  const air = reload(g);
  expect(air.toggleFlight()).toBe("正在滑翔降落");
  expect(air.falling && !air.boating).toBe(true);
  move(air, 300);
  expect(air.player).toEqual(deck);
  expect(air.flying || air.falling || air.boating).toBe(false);
  expect(air.height).toBeCloseTo(surface + 0.27, 5);
  const walk = reload(air);
  walk.restore({ ...air.snapshot(), boating: true, firstPerson: true });
  expect(walk.player).toEqual(deck);
  expect(walk.boating || walk.firstPerson).toBe(false);
  expect(walk.height).toBeCloseTo(surface + 0.27, 5);
});

test("a saved glide over the moored boats still touches down on the same clear deck", () => {
  const g = start(0, 0);
  g.toggleFlight();
  move(g, 180);
  move(g, 36, 1);
  expect(mooringBlocked(g.player.x, g.player.z, 0.34)).toBe(true);
  expect(g.toggleFlight()).toContain("附近空地");
  move(g, 1);
  const saved = g.snapshot();
  const resumed = reload(g);
  expect(resumed.falling).toBe(true);
  expect(isSaveData({ ...saved, approachPoint: { x: 0, z: 0 } })).toBe(false);
  expect(isSaveData({ ...saved, boating: true })).toBe(false);
  expect(isSaveData({ ...saved, biking: true })).toBe(true);
  const rider = world();
  rider.restore({ ...saved, biking: true });
  move(rider, 480);
  expect(rider.biking && !rider.flying && !rider.boating).toBe(true);
  expect(rider.height).toBeCloseTo(surface + 0.27, 5);
  move(g, 480);
  move(resumed, 480);
  expect(resumed.flying || resumed.boating).toBe(false);
  expect(resumed.height).toBeCloseTo(surface + 0.27, 5);
  expect(resumed.player).toEqual(g.player);
  expect(resumed.snapshot().approachPoint).toBeUndefined();
});

test("a drop beside the pier restores in midair, boards automatically and can fly back", () => {
  const g = start(7, 11);
  g.toggleFlight();
  move(g, 60);
  move(g, 5, 0, 1);
  const spot = { x: g.player.x, z: g.player.z };
  expect(dockHeight(spot.x, spot.z)).toBeUndefined();
  expect(waterHeight(spot.x, spot.z)).toBeCloseTo(surface, 5);
  expect(g.toggleFlight()).toBe("正在落向水面");
  move(g, 15);
  expect(g.falling && g.flying && !g.boating).toBe(true);
  const fall = reload(g);
  move(fall, 300);
  expect(fall.boating && !fall.flying && !fall.falling).toBe(true);
  expect(fall.player).toMatchObject(spot);
  expect(fall.height).toBeCloseTo(surface, 5);
  const boat = reload(fall);
  boat.toggleFlight();
  move(boat, 60);
  expect(boat.flying && !boat.boating && !boat.falling).toBe(true);
  const back = reload(boat);
  move(back, 5, 0, -1);
  expect(back.toggleFlight()).toBe("正在滑翔降落");
  expect(back.falling && !back.boating).toBe(true);
  move(back, 300);
  expect(distance(back.player, at(7, 11))).toBeLessThan(0.001);
  expect(back.height).toBeCloseTo(surface + 0.27, 5);
  expect(back.boating || back.flying).toBe(false);
});

test("the landing meets the east bank of the inlet beside the dry shelter", () => {
  const foot = at(0, -4.57);
  expect(foot.x).toBeCloseTo(89.05261, 5);
  expect(foot.z).toBeCloseTo(-340.8983, 5);
  for (const u of [-1.47, 0, 1.47]) {
    const step = at(u, -4.57),
      float = at(u, 1);
    expect(inside(reservoir, step.x, step.z)).toBe(false);
    expect(inside(reservoir, float.x, float.z)).toBe(true);
  }
  const g = start(4, -5);
  move(g, 59, 0, -1);
  expect(g.boating).toBe(false);
  expect(distance(g.player, at(0, -5))).toBeLessThan(0.2);
  const shed = at(6.5, -12.8);
  expect(g.solid(shed.x, shed.z, 0.34)).toBe(true);
  for (const u of [4.6, 8.4]) {
    for (const v of [-17.82, -7.78]) {
      const corner = at(u, v);
      expect(inside(reservoir, corner.x, corner.z)).toBe(false);
    }
  }
});

test("old walkway saves stay at the same position on the open lake", () => {
  for (const [x, z] of [
    [8, -360],
    [75.5, -348],
    [71.741, -332.085],
    [68.025, -328.74],
  ] as const) {
    const g = world();
    const saved = g.snapshot();
    saved.player = { x, z, yaw: 1.3 };
    g.restore(saved);
    expect(g.player).toMatchObject(saved.player);
    expect(g.boating).toBe(true);
    expect(g.height).toBeCloseTo(surface, 5);
  }
});

test("an old walkway save now inside a moored hull resumes beside it with progress intact", () => {
  const g = world();
  const saved = g.snapshot();
  saved.player = { x: 68.9, z: -339.2, yaw: 1.3 };
  expect(wasOnOldDock(saved.player.x, saved.player.z)).toBe(true);
  saved.visited = [1, 2];
  expect(mooringBlocked(saved.player.x, saved.player.z, 0.34)).toBe(true);
  g.restore(saved);
  expect(distance(g.player, saved.player)).toBeLessThan(5);
  expect(g.snapshot().visited).toEqual(saved.visited);
  expect(g.player.yaw).toBe(saved.player.yaw);
  expect(g.solid(g.player.x, g.player.z, 0.34)).toBe(false);
  expect(g.boating).toBe(false);
  reload(g);
});

test("the east-bank gangway faces between the Twin Towers and Song’en Tower", () => {
  const origin = at(0, 0);
  const bearing = (name: string) => {
    const stop = stops.find((s) => s.name === name)!;
    return Math.atan2(stop.x - origin.x, origin.z - stop.z);
  };
  expect(dockHeading).toBeCloseTo(heading, 6);
  expect(bearing("世茂双子塔")).toBeLessThan(dockHeading);
  expect(bearing("颂恩楼")).toBeGreaterThan(dockHeading);
  for (const name of ["世茂双子塔", "颂恩楼"]) {
    expect(Math.abs(bearing(name) - dockHeading)).toBeLessThan((4 * Math.PI) / 180);
  }
});

test("the former point is open water under and beside the new deck, including for old saves", () => {
  for (const [x, z] of [
    [81, -336.8],
    [79, -340],
    [80, -338],
  ] as const) {
    expect(wasInletSpur(x, z)).toBe(true);
    expect(inside(reservoir, x, z)).toBe(true);
    const g = world();
    const saved = { ...g.snapshot(), player: { x, z, yaw: 0.7 }, visited: [2, 3] };
    g.restore(saved);
    expect(g.snapshot().visited).toEqual(saved.visited);
    expect(g.player.yaw).toBe(0.7);
    expect(distance(g.player, saved.player)).toBeLessThan(2);
    expect(g.boating).toBe(x === 81);
    if (!g.boating) expect(dockHeight(g.player.x, g.player.z)).toBeCloseTo(0.27, 5);
    reload(g);
  }
});

test("the map download includes the corrected shore while the original extract is preserved", () => {
  const water = (name: string) =>
    new Map<number, number[][]>(JSON.parse(mapFile(name)).water).get(152570681)!;
  expect(water(mapFiles[0]!)).toContainEqual([77.3, -343.6]);
  expect(water(mapFiles[1]!)).toEqual(reservoir);
  expect(reservoir).not.toContainEqual([77.3, -343.6]);
});
