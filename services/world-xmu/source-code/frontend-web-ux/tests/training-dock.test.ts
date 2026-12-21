import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import mooring from "../src/pages/home/mooring.json" with { type: "json" };
import { roofSurfaces } from "../src/pages/home/roof-surfaces";
import { expect, test } from "bun:test";
import { mapFile, mapFiles } from "../maps";
import { isSaveData } from "../../backend-service/save";
import { travelTo } from "../src/pages/home/atlas";
import { Game, distance, stops } from "../src/pages/home/game";
import {
  inside,
  lakeLevel,
  map,
  reservoir,
  span,
  waterHeight,
  wasInletSpur,
} from "../src/pages/home/geography";
import {
  dockHeading,
  dockOrigin,
  platformHeading,
  dockHeight,
  mooringBlocked,
  wasOnOldDock,
} from "../src/pages/home/training-dock";

// Compute independent world coordinates from the surveyed Blender axes.
const heading = (-142 * Math.PI) / 180;
const c = Math.cos(heading),
  s = Math.sin(heading);
const surface = lakeLevel + 0.018;
function at(u: number, v: number) {
  return { x: 79.8 + u * c + v * s, z: -340 + u * s - v * c };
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

test("stop 20 completes old saves on the float or in a car on the east bank", () => {
  const center = stops[19]!;
  expect(distance(center, dockOrigin)).toBeLessThan(0.001);
  const visited = Array.from({ length: 19 }, (_, i) => i);
  for (const driving of [false, true]) {
    const g = world();
    g.restore({ ...g.snapshot(), visited, driving });
    const parked = { ...g.car };
    expect(travelTo(g, center, 19)).toContain("水上运动中心");
    expect(g.driving).toBe(driving);
    expect(g.boating).toBe(false);
    expect(g.snapshot().visited).toEqual([...visited, 19]);
    expect(g.nearest(true)).toBe(-1);
    const copy = reload(g);
    if (driving) {
      expect(copy.car.x).toBeGreaterThan(center.x);
      expect(dockHeight(copy.car.x, copy.car.z)).toBeUndefined();
      expect(waterHeight(copy.car.x, copy.car.z)).toBeUndefined();
      copy.interact();
      expect(copy.driving).toBe(false);
      expect(copy.solid(copy.player.x, copy.player.z, 0.34)).toBe(false);
    } else {
      expect(copy.car).toEqual(parked);
      expect(copy.player).toEqual({ ...dockOrigin, yaw: dockHeading });
      expect(copy.height).toBeCloseTo(surface + 0.27, 5);
    }
  }
  expect(isSaveData({ ...world().snapshot(), visited: [20] })).toBe(false);
});

test("the tapered yard connects to the float only via the central plank", () => {
  for (const [u, v, h] of [
    [-2.4, -33.18, 1.9],
    [-15.76, -12, 2.395],
    [-14.41, -7.21, 2.395],
    [-2.4, -29, 0.51],
    [-0.65, -6, 0.468],
    [-0.65, -4.51, 0.398],
    [-0.65, -2, 0.27],
    [-5.4, 10, 0.27],
    [7.12, -1.4, 0.27],
    [-7.12, -1.4, 0.27],
  ] as const) {
    const g = start(u, v);
    const { x, z } = g.player;
    expect(dockHeight(x, z)).toBeCloseTo(h, 5);
    expect(waterHeight(x, z)).toBeUndefined();
    expect(g.height).toBeCloseTo(surface + h, 5);
    expect(g.solid(x, z, 0.34)).toBe(false);
  }
  for (const u of [-3, -1.4, 0.1, 3, 5]) {
    const { x, z } = at(u, -4.4);
    expect(dockHeight(x, z)).toBeUndefined();
    expect(waterHeight(x, z)).toBeCloseTo(surface, 5);
  }
  const g = start(-0.65, -14);
  let y = g.height;
  for (let i = 0; i < 167; i++) {
    move(g, 1, 1);
    expect(g.boating).toBe(false);
    expect(Math.abs(g.height - y)).toBeLessThan(0.05);
    y = g.height;
  }
  expect(distance(g.player, at(-0.65, -2.18))).toBeLessThan(0.12);
  move(g, 65, 0, -1);
  move(g, 177, 1);
  expect(g.boating).toBe(false);
  expect(distance(g.player, at(-5.36, 10.65))).toBeLessThan(0.16);
  reload(g);
});

test("both corners of the only arm meet the float precisely, leaving open water opposite", () => {
  for (const u of [-6.5, -5.4, -3.1]) {
    for (const v of [-1e-14, 0, 1e-14]) {
      const { x, z } = at(u, v);
      expect(dockHeight(x, z)).toBeCloseTo(0.27, 5);
      expect(mooringBlocked(x, z, 0.34)).toBe(false);
    }
  }
  for (const [u, v] of [
    [2, 6],
    [5.4, 10],
    [0, 7],
    [-5.4, 12.1],
  ] as const) {
    const { x, z } = at(u, v);
    expect(waterHeight(x, z)).toBeCloseTo(surface, 5);
    expect(mooringBlocked(x, z, 0.34)).toBe(false);
  }
});

test("thirteen rises from the short facade reach the southeast gate and upper path", () => {
  const g = start(-9.74, -7.21);
  let last = g.height;
  const treads: number[] = [];
  for (let i = 0; i < 87; i++) {
    move(g, 1, 0, -1);
    expect(g.boating).toBe(false);
    if (g.height - last > 0.1) treads.push((g.height - surface - 0.51) / 0.145);
    expect(Math.abs(g.height - last)).toBeLessThan(0.16);
    last = g.height;
  }
  expect(treads.map((x) => Math.round(x * 100))).toEqual(
    Array.from({ length: 13 }, (_, i) => 100 * (i + 1)),
  );
  expect(g.height).toBeCloseTo(surface + 2.395, 4);
  expect(distance(g.player, at(-15.76, -7.21))).toBeLessThan(0.12);
  const back = reload(g);
  move(back, 87, 0, 1);
  expect(back.height).toBeCloseTo(surface + 0.51, 4);
  expect(distance(back.player, at(-9.74, -7.21))).toBeLessThan(0.12);
  reload(back);
});

test("sidewalls, bench, windows, life jackets, rack, and parasol are solid, with car-free decks", () => {
  const g = world();
  for (const [u, v] of [
    [-12, -8.245],
    [-12, -6.175],
    [-6.9, -8.45],
    [-3.82, -11.35],
    [-3.72, -26],
    [5.45, -11.45],
    [-4.35, 7.5],
  ] as const) {
    const p = at(u, v);
    expect(mooringBlocked(p.x, p.z, 0)).toBe(true);
    expect(g.solid(p.x, p.z, 0.34)).toBe(true);
  }
  const walk = start(-6.9, -6.85);
  move(walk, 45, -1);
  expect(distance(walk.player, at(-6.9, -7.95))).toBeLessThan(0.1);
  g.interact();
  expect(g.driving).toBe(true);
  for (const [u, v] of [
    [-0.65, -4.4],
    [-11.68, -7.21],
    [-5, 5],
    [-2, -15],
  ] as const) {
    const p = at(u, v);
    expect(g.solid(p.x, p.z, 1.05)).toBe(true);
  }
});

test("dragon boats, kayaks and boards block travel at their rotated positions", () => {
  for (const [u, v] of [
    [-7.88, 5.6],
    [-9.23, 4.35],
    [8.45, 4.75],
    [-2.34, 7.4],
    [-1.18, 8.4],
    [3.35, 0.75],
    [3.95, 1.92],
    [-2.35, 2.63],
    [6.79, 3.12],
    [5, 0.75],
    [-7.88, 10.5],
  ] as const) {
    const p = at(u, v);
    expect(mooringBlocked(p.x, p.z, 0.34)).toBe(true);
    expect(waterHeight(p.x, p.z)).toBeCloseTo(surface, 5);
  }
  const g = start(-5.4, 4);
  move(g, 70, 0, -1);
  const hull = at(-7.88, 4);
  expect(distance(g.player, hull)).toBeGreaterThan(0.87);
  expect(distance(g.player, hull)).toBeLessThan(1.1);
  expect(g.boating).toBe(true);
});

test("walking to the end or following the skyline view boards a boat and returning restores walking", () => {
  for (const [p, yaw] of [
    [at(-5.4, 11), heading],
    [dockOrigin, dockHeading],
  ] as const) {
    const g = world();
    expect(g.teleport(p, yaw)).toBe(true);
    for (let i = 0; i < 68 && !g.boating; i++) move(g, 1, 1);
    expect(g.boating).toBe(true);
    expect(g.height).toBeCloseTo(surface, 5);
    const boat = reload(g);
    move(boat, 10, -1);
    expect(boat.boating || boat.flying).toBe(false);
    expect(boat.height).toBeCloseTo(surface + 0.27, 5);
    reload(boat);
  }
});

test("a flight over the pier lands on foot and a legacy boat save on the deck is repaired", () => {
  const g = start(-5.4, 6);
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
  const g = start(-5.4, 4);
  g.toggleFlight();
  move(g, 180);
  move(g, 6, 0, -1);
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
  expect(rider.biking || rider.flying || rider.boating).toBe(false);
  expect(rider.height).toBeCloseTo(surface + 0.27, 5);
  move(g, 480);
  move(resumed, 480);
  expect(resumed.flying || resumed.boating).toBe(false);
  expect(resumed.height).toBeCloseTo(surface + 0.27, 5);
  expect(resumed.player).toEqual(g.player);
  expect(resumed.snapshot().approachPoint).toBeUndefined();
});

test("a drop beside the pier restores in midair, boards automatically and can fly back", () => {
  const g = start(-5.4, 11);
  g.toggleFlight();
  move(g, 60);
  move(g, 5, 1);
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
  move(back, 5, -1);
  expect(back.toggleFlight()).toBe("正在滑翔降落");
  expect(back.falling && !back.boating).toBe(true);
  move(back, 300);
  expect(distance(back.player, at(-5.4, 11))).toBeLessThan(0.001);
  expect(back.height).toBeCloseTo(surface + 0.27, 5);
  expect(back.boating || back.flying).toBe(false);
});

test("the bank tie and all four corners of the boathouse stay dry", () => {
  const foot = at(-6.735, -6.404);
  expect(foot.x).toBeCloseTo(89.05, 2);
  expect(foot.z).toBeCloseTo(-340.9, 2);
  expect(inside(reservoir, foot.x, foot.z)).toBe(false);
  for (const u of [-9.6, -4.2])
    for (const v of [-28.5, -9]) {
      const { x, z } = at(u, v);
      expect(inside(reservoir, x, z)).toBe(false);
      expect(mooringBlocked(x, z, 0.34)).toBe(true);
    }
});

test("the exported GLB matches the step, apron and floating surfaces, with a landable roof", async () => {
  const glb = await Bun.file(
    new URL("../public/assets/watersports.glb", import.meta.url),
  ).arrayBuffer();
  const { scene } = await new GLTFLoader().parseAsync(glb, "");
  scene.position.y = surface - mooring.blenderLake;
  scene.updateMatrixWorld(true);
  const roof = roofSurfaces();
  scene.traverse((node) => {
    if (node instanceof T.Mesh && node.name.includes("折檐船屋"))
      roof.add(node, 0, new T.Box3().setFromObject(node));
  });
  const ray = new T.Raycaster();
  function top(u: number, v: number, elevation = 10) {
    const { x, z } = at(u, v);
    ray.set(new T.Vector3(x, surface + elevation, z), new T.Vector3(0, -1, 0));
    return ray.intersectObject(scene, true)[0]?.point.y;
  }
  const samples = [
    [0.4, -1.5],
    [-5.4, 3],
    [-0.65, -4.51],
    [-0.65, -6.2],
    [-15.76, -12],
    [-15.76, -18.5],
    [-14.42, -7.21],
    [-8.41, -8.55],
    [-15.76, -7.21],
  ];
  for (let i = 0; i < 13; i++) samples.push([-10.25 - (i + 0.5) * 0.305, -7.21]);
  for (const [u, v] of samples) {
    const { x, z } = at(u!, v!);
    // The bottom three steps sit below the roof overhang.
    const actual = top(u!, v!, 2.9);
    expect(actual).toBeDefined();
    expect(Math.abs(actual! - surface - dockHeight(x, z)!)).toBeLessThan(0.024);
  }
  for (const u of [-2.5, 2.5]) expect(top(u, -4.4)).toBeUndefined();
  // Probe the actual exported walls and doors at eye level, below the eaves.
  for (const [u, v, du, dv, blocked] of [
    [-5.32, -18.75, 2.4, 0, false],
    [-6.08, -18.75, 0, 3, false],
    [-6.08, -18.75, 0, -3, false],
    [-7.91, -18.75, 0, 2, true],
    [-7.91, -18.75, 0, -2, true],
    [-8.41, -8.02, 0, -3, false],
  ] as const) {
    const a = at(u, v),
      b = at(u + du, v + dv);
    ray.set(
      new T.Vector3(a.x, surface + 1.75, a.z),
      new T.Vector3(b.x - a.x, 0, b.z - a.z).normalize(),
    );
    const hit = ray.intersectObject(scene, true)[0];
    expect((hit?.distance ?? Infinity) < Math.hypot(du, dv)).toBe(blocked);
  }
  for (const [u, v] of [
    [-6.35, -13.4],
    [-6.35, -23.1],
    [-5.32, -18.75],
  ] as const) {
    const { x, z } = at(u, v);
    ray.set(new T.Vector3(x, surface + 1.75, z), new T.Vector3(0, -1, 0));
    expect(
      Math.abs(ray.intersectObject(scene, true)[0]!.point.y - surface - dockHeight(x, z)!),
    ).toBeLessThan(0.012);
  }
  const p = at(-6.9, -18.75);
  expect(roof.height(p.x, p.z)).toBeGreaterThan(surface + 3.4);
  const umbrella = at(-4.35, 7.5);
  expect(roof.height(umbrella.x, umbrella.z)).toBeUndefined();
  const g = world();
  g.roofSurface = roof.height;
  g.restore({ ...g.snapshot(), player: { ...p, yaw: heading }, flightY: surface + 20 });
  expect(g.overRoof).toBe(true);
  g.toggleFlight();
  move(g, 420);
  expect(g.onRoof).toBe(true);
  expect(g.height).toBeCloseTo(roof.height(p.x, p.z)!, 4);
  expect(g.boating || g.biking || g.flying).toBe(false);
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
  expect(distance(g.player, saved.player)).toBeLessThanOrEqual(8.01);
  expect(dockHeight(g.player.x, g.player.z)).toBeCloseTo(0.27, 5);
  expect(g.snapshot().visited).toEqual(saved.visited);
  expect(g.player.yaw).toBe(saved.player.yaw);
  expect(g.solid(g.player.x, g.player.z, 0.34)).toBe(false);
  expect(g.boating).toBe(false);
  reload(g);
});

test("the southwest arm leaves an open sightline between the Twin Towers and Song’en Tower", () => {
  const origin = at(0, 0);
  const bearing = (name: string) => {
    const stop = stops.find((s) => s.name === name)!;
    return Math.atan2(stop.x - origin.x, origin.z - stop.z);
  };
  expect(platformHeading).toBeCloseTo(heading, 6);
  expect(dockHeading).toBeCloseTo((-95 * Math.PI) / 180, 6);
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
    expect(g.boating).toBe(x !== 81);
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
