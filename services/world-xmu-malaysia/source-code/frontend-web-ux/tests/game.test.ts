import { expect, test } from "bun:test";
import { composition, findPlace, places, route, search } from "../src/places";
import {
  ground,
  project,
  distance,
  inverse,
  local,
  rise,
  statue,
  start,
  ly3,
  lySteps,
  d6,
  d6Apron,
  d6Entrance,
  foyer,
  gallery,
  insideHall,
  receptionLine,
  nearEntrance,
} from "../src/survey";
import {
  bridgePoint,
  bridgeLength,
  spanHeight,
  island,
  islandAccess,
  shoreDistance,
  support,
} from "../src/landform";
import { navigation } from "../src/navigation";
import { Explorer, idle, nearestFooting } from "../src/player";
import { Journal, saveKey } from "../src/progress";
import grid from "../../../data/survey/grid.json";
import checksums from "../../../data/survey/z19-sha256.json";
import inventory from "../../../data/survey/places.json";

const world = navigation();
function advance(
  player: Explorer,
  seconds: number,
  direction: Partial<ReturnType<typeof idle>> = {},
) {
  const inputs = { ...idle(), ...direction };
  for (let i = 0; i < seconds * 60; i++) player.update(inputs, 1 / 60);
}
test("fixed 19× survey, projection, roof and ground elevations round-trip", () => {
  expect(grid.campus).toBe(377510);
  expect(grid.zoom).toBe(19);
  expect(grid.scales).toEqual([1, 8, 16, 32]);
  const cells = new Set<string>(),
    tiles = new Set<string>();
  for (const row of grid.rows) {
    const [y, start, end] = row as [number, number, number];
    for (let i = start; i <= end; i++) {
      cells.add(i + "-" + y);
      tiles.add(
        grid.originTile[0]! +
          Math.floor(i / 2) +
          "-" +
          (grid.originTile[1]! + Math.floor(y / 2)) +
          ".png",
      );
      for (const h of [-3.15, 0, 68]) {
        const u = i * 128 - 1024,
          v = y * 128 - 2048;
        expect(u >= 0 && v >= 0 && u + 128 <= 4864 && v + 128 <= 3072).toBe(true);
        const { x, z } = ground(u, v, h),
          q = project(x, z, h);
        expect(Math.hypot(q[0] - u, q[1] - v)).toBeLessThan(1e-8);
      }
    }
  }
  expect(cells.size).toBe(492);
  expect(tiles.size).toBe(140);
  expect([...tiles].sort()).toEqual(Object.keys(checksums).sort());
  expect(Object.values(checksums).every((s) => /^[a-f0-9]{64}$/.test(s))).toBe(true);
});
test("all official names and codes resolve to safe, unique map destinations", () => {
  expect(inventory).toHaveLength(25);
  expect(new Set(places.map((p) => p.code)).size).toBe(30);
  for (const p of places) {
    expect(world.walk(p.spawn.x, p.spawn.z)).toBe(true);
    for (const term of [p.code.toLowerCase(), p.name, p.en]) {
      const matches = search(term);
      expect(matches[0]).toBe(p);
      expect(matches.filter((place) => place === p)).toHaveLength(1);
    }
    expect(findPlace(p.name)).toBe(p);
    expect(findPlace(p.code.toLowerCase())).toBe(p);
    expect(findPlace(p.en)).toBe(p);
    if (p.id) expect(findPlace(String(p.id))).toBe(p);
  }
  for (const alias of [
    "图书馆",
    "门厅",
    "侧廊",
    "foyer",
    "gallery",
    "grand hall",
    "A3 Gallery",
    "A3 Foyer",
  ])
    expect(search(alias)[0]?.code).toBe("A3");
  expect(findPlace("图书馆")?.code).toBe("A3");
  expect(search("凌云")).toHaveLength(9);
  expect(search("unknown")).toHaveLength(0);
  expect(distance(findPlace("gate")!.marker, start)).toBeLessThan(0.1);
  expect(distance(findPlace("bridge")!.marker, bridgePoint(0))).toBeLessThan(0.01);
  for (const place of route) {
    expect(composition(place, place.spawn).ready).toBe(true);
    expect(composition(place, { ...place.spawn, yaw: place.spawn.yaw + Math.PI }).ready).toBe(
      false,
    );
  }
});
test("walk from entrance up the terrace through the portico and return", () => {
  const player = new Explorer(world);
  expect(player.feet).toBeCloseTo(-rise);
  advance(player, 17, { forward: 1, boost: true });
  expect(player.z).toBeLessThan(0);
  expect(player.z).toBeGreaterThan(-3.5);
  expect(player.feet).toBeCloseTo(0);
  advance(player, 14.6, { forward: -1, boost: true });
  expect(player.z).toBeGreaterThan(108);
  expect(player.feet).toBeCloseTo(-rise);
  expect(world.walk(statue.x, statue.z)).toBe(false);
  expect(world.walk(3, 4.61)).toBe(false);
  for (const sign of [-1, 1]) {
    for (const x of [3, 5.76, 8.47]) expect(world.walk(sign * x, 4.72 - 0.013 * x * x)).toBe(false);
    expect(world.walk(sign * 4.14, -1.66)).toBe(false);
    expect(world.walk(sign * 2.25, -1.66)).toBe(true);
  }
  expect(world.walk(0, 4.61)).toBe(true);
  expect(world.walk(-8, -30)).toBe(false);
});
test("A3 entrance stays visible along the full walk from the postcard spot", () => {
  const camera = findPlace("A3")!.spawn;
  for (let z = camera.z; z > foyer.lobby; z -= 0.5) {
    expect(nearEntrance({ x: camera.x, z, y: 1.69 })).toBe(true);
  }
  expect(nearEntrance({ ...start, y: 1.69 })).toBe(false);
  expect(nearEntrance({ ...camera, y: 80 })).toBe(false);
});
test("A3 opens progressively, stops at the second screen and closes only after exit", () => {
  for (const hz of [10, 30, 60, 120]) {
    const p = new Explorer(world);
    const move = (t: number, forward: number) => {
      const input = { ...idle(), forward, boost: true };
      for (let i = 0; i < Math.round(t * hz); i++) p.update(input, 1 / hz);
    };
    p.travel({ x: 0.98, z: 3.66, pitch: 0, yaw: 0 });
    p.enter();
    expect(p.door).toBe(0);
    move(1.4, 1);
    expect(p.blocked).toBe(true);
    expect(p.z - foyer.door).toBeGreaterThanOrEqual(0.47);
    expect(p.atDoor).toBe(true);
    const outside = new Explorer(world);
    expect(outside.restore(p.snapshot())).toBe(true);
    expect(outside.door).toBe(0);
    p.enter();
    move(0.3, 1);
    expect(p.door).toBeGreaterThan(0);
    expect(p.door).toBeLessThan(0.7);
    expect(insideHall(p)).toBe(false);
    move(1.6, 1);
    expect(p.blocked).toBe(true);
    expect(p.door).toBe(1);
    expect(insideHall(p)).toBe(true);
    const stop = foyer.lobby - (foyer.setback * Math.abs(p.x)) / foyer.wall;
    expect(p.z - stop).toBeGreaterThan(0.34);
    expect(p.z - stop).toBeLessThan(0.64);
    p.flight();
    p.cycle();
    expect(p.ride).toBe("walk");
    move(2, -1);
    move(1.2, 0);
    expect(p.z).toBeGreaterThan(5);
    expect(p.door).toBe(0);
  }
});
test("the A3 sill restores clear of both leaves and rejects vehicles and obstructions", () => {
  for (const x of [-1.23, -0.51, 0, 1.23]) {
    for (const z of [foyer.door - 0.16, foyer.door, foyer.door + 0.38, -6.96]) {
      const p = new Explorer(world);
      const save = { ...p.snapshot(), x, z, feet: 0, yaw: 0 };
      expect(p.restore({ ...save, ride: "bike" })).toBe(false);
      expect(p.restore({ ...save, ride: "fly" })).toBe(false);
      expect(p.restore(save)).toBe(true);
      expect(p.door).toBe(1);
      advance(p, 2.65, { forward: -1 });
      expect(p.z).toBeGreaterThan(3.4);
    }
  }
  for (const side of [-1, 1]) {
    expect(world.walk(side * 5.11, -5)).toBe(true);
    expect(world.walk(side * 7.37, -4.14)).toBe(false);
    expect(world.walk(side * 2.1, foyer.door)).toBe(false);
    expect(world.walk(side * 2.63, -9.12)).toBe(false);
    expect(world.walk(side * 2.63, -7.25)).toBe(true);
  }
  expect(world.clear(0, -6, 0, 0.34, 4.32)).toBe(false);
  expect(world.clear(0, -6, 0, 0.34, 2.3)).toBe(true);
  expect(world.air(0, -6, 68)).toBe(true);
  const p = new Explorer(world, true);
  p.travel({ x: 0, z: 1, pitch: 0, yaw: 0 });
  p.cycle();
  p.enter();
  advance(p, 0.7, { forward: 1, boost: true });
  expect(p.door).toBe(0);
  expect(p.blocked).toBe(true);
  p.cycle();
  expect(p.ride).toBe("walk");
  p.enter();
  expect(p.door).toBe(1);
  advance(p, 0.39, { forward: 1 });
  expect(insideHall(p)).toBe(true);
});
test("map arrivals and earlier saves behind reception find the public side of the same pane", () => {
  const person = new Explorer(world, true);
  for (const x of [-6.06, 6.06]) {
    const edge = { x, z: -9.05, yaw: 0.3, pitch: 0.02, feet: 0, ride: "walk" as const };
    expect(person.restore(edge)).toBe(true);
    expect(person.snapshot()).toEqual(edge);
    expect(world.walk(x * 1.001, edge.z)).toBe(false);
  }
  for (const x of [-2.3, -1.1, 0, 0.89, 2.5]) {
    const line = receptionLine(x);
    const old = { x, z: line - 0.44, yaw: 0.27, pitch: -0.22, ride: "walk" as const, feet: 0 };
    expect(world.walk(x, old.z)).toBe(false);
    expect(world.air(x, old.z, 70)).toBe(true);
    expect(person.restore({ ...old, ride: "bike" })).toBe(false);
    expect(person.restore({ ...old, ride: "fly" })).toBe(false);
    expect(person.restore({ ...old, z: line - 0.05 })).toBe(false);
    expect(person.restore({ ...old, z: -9.47 })).toBe(false);
    expect(person.restore({ ...old, feet: 50 })).toBe(false);
    const at = nearestFooting(world, old)!;
    expect(at.x).toBe(x);
    expect(at.z).toBeGreaterThan(line + 0.41);
    expect(person.restore(old)).toBe(true);
    expect(person.snapshot()).toEqual({ ...old, z: at.z });
    expect(person.door).toBe(1);
    const valid = { ...old, z: line + 0.435 };
    expect(person.restore(valid)).toBe(true);
    expect(person.snapshot()).toEqual(valid);
  }
});
test("either gallery is foot-only and every saved stride can return through the same door", () => {
  for (const sign of [-1, 1]) {
    const player = new Explorer(world, true);
    player.travel({ x: 0, z: -2.5, pitch: 0, yaw: 0 });
    player.enter();
    advance(player, 1.16, { forward: 1 });
    advance(player, 0.5);
    expect(player.z).toBeCloseTo(-7.52, 1);
    // Crossing the old return at 6.4 m must never close the sliding door.
    for (let i = 0; i < 52; i++) {
      advance(player, 0.1, { strafe: sign });
      const saved = player.snapshot();
      const copy = new Explorer(world);
      expect(copy.restore(saved)).toBe(true);
      expect(copy.snapshot()).toEqual(saved);
      expect(copy.door).toBe(1);
      expect(player.door).toBe(1);
      expect(copy.restore({ ...saved, ride: "bike" })).toBe(false);
      expect(copy.restore({ ...saved, ride: "fly" })).toBe(false);
    }
    expect(player.blocked).toBe(true);
    expect(player.x * sign).toBeCloseTo(gallery.end - gallery.jamb / 2 - 0.34, 1);
    const copy = new Explorer(world, true);
    expect(copy.restore(player.snapshot())).toBe(true);
    copy.cycle();
    copy.flight();
    expect(copy.ride).toBe("walk");
    advance(copy, 4.46, { strafe: -sign });
    advance(copy, 0.5);
    expect(Math.abs(copy.x)).toBeLessThan(0.3);
    advance(copy, 3.2, { forward: -1 });
    expect(copy.z).toBeGreaterThan(4);
    expect(copy.door).toBe(0);
    expect(insideHall(copy)).toBe(false);
  }
});
test("a player at the centre stile can sidestep either way without backing up", () => {
  for (const hz of [10, 30, 60, 120])
    for (const side of [-1, 1]) {
      const player = new Explorer(world, true);
      player.travel({ x: 0, z: -2.5, yaw: 0, pitch: 0 });
      player.enter();
      const walk = (forward: number, strafe: number, seconds: number) => {
        const input = { ...idle(), forward, strafe };
        for (let frame = 0; frame < seconds * hz; frame++) player.update(input, 1 / hz);
      };
      walk(1, 0, 3);
      expect(player.blocked).toBe(true);
      const stopped = player.z;
      expect(stopped - foyer.lobby).toBeGreaterThanOrEqual(0.41);
      expect(stopped - foyer.lobby).toBeLessThan(0.46);
      walk(0, side, 5.5);
      expect(player.x * side).toBeGreaterThan(19.34);
      expect(player.z).toBeCloseTo(stopped, 3);
      expect(player.door).toBe(1);
    }
});
test("the glass walls, columns and ceiling bound the side galleries", () => {
  for (const sign of [-1, 1]) {
    for (let i = 66; i <= 194; i++) {
      const x = (sign * i) / 10;
      expect(world.walk(x, gallery.front)).toBe(false);
      expect(world.walk(x, gallery.back)).toBe(false);
      expect(world.walk(x, gallery.axis)).toBe(true);
      expect(world.air(x, gallery.axis, 0)).toBe(false);
      expect(world.clear(x, gallery.axis, 0, 0.34, foyer.ceiling + 0.01)).toBe(false);
    }
    for (const { x, z, radius } of gallery.columns) {
      expect(world.walk(x * sign, z)).toBe(false);
      expect(world.walk(x * sign, z - radius - 0.33)).toBe(false);
      expect(world.walk(x * sign, z - radius - 0.35)).toBe(true);
      expect(world.walk(sign * (x + radius * 0.9), z - radius * 0.9)).toBe(false);
      expect(world.walk(sign * (x + radius), z - radius - 0.34)).toBe(true);
    }
  }
});
test("the bridge deck is continuous in both directions and safe at both ends", () => {
  for (const dir of [-1, 1]) {
    let prev = 0;
    for (let i = -22; i <= 22; i += 0.125) {
      const p = bridgePoint(i * dir),
        y = support(p.x, p.z);
      expect(world.walk(p.x, p.z)).toBe(true);
      if (Math.abs(i) < bridgeLength / 2) expect(y).toBeCloseTo(spanHeight(i), 4);
      expect(Math.abs(y - prev)).toBeLessThan(0.22);
      prev = y;
    }
  }
  const water = bridgePoint(0, 6);
  expect(shoreDistance(water.x, water.z)).toBeLessThan(0);
  expect(world.walk(water.x, water.z)).toBe(false);
  expect(world.landing(water.x, water.z, 34)).toBe(false);
});
test("the island has lateral access and a clear channel in front of the stage", () => {
  for (let i = -25; i < 3; i += 0.2) {
    const p = local(island, i, islandAccess.z);
    expect(world.walk(p.x, p.z, 0.46)).toBe(true);
  }
  for (const z of [-16, -15, -14, -13, -12])
    for (const x of [-2.6, 0, 2.6]) {
      const p = local(island, x, z);
      expect(world.walk(p.x, p.z)).toBe(false);
      expect(world.landing(p.x, p.z, 32)).toBe(false);
    }
});
test("a restored flight at the statue rejects a narrow descent and can move clear to land", () => {
  for (const sign of [-1, 1])
    for (const dx of [3.93, 3.94, 3.96]) {
      const p = new Explorer(world);
      const x = statue.x + sign * dx;
      expect(p.restore({ x, z: statue.z, yaw: 0, pitch: 0, feet: 10, ride: "fly" })).toBe(true);
      p.flight();
      if (dx < 3.95) {
        expect(p.landing).toBe(false);
        advance(p, 0.45);
        expect(p.feet).toBeCloseTo(10);
        advance(p, 0.08, { strafe: sign });
        p.flight();
      }
      expect(p.landing).toBe(true);
      advance(p, 5);
      expect(p.ride).toBe("walk");
      expect(p.landing).toBe(false);
      expect(p.height).toBeCloseTo(0);
    }
});
test("flight clears the lawn, respects roofs and returns to walking", () => {
  const p = new Explorer(world);
  p.cycle();
  expect(p.ride).toBe("bike");
  p.flight();
  advance(p, 3);
  expect(p.ride).toBe("fly");
  expect(p.height).toBeGreaterThan(19);
  advance(p, 2, { lift: 1 });
  expect(p.height).toBeGreaterThan(39);
  p.flight();
  advance(p, 6);
  expect(p.ride).toBe("walk");
  expect(p.height).toBeCloseTo(0);
  p.travel({ x: 0, z: 2, pitch: 0, yaw: 0 });
  p.flight();
  expect(p.ride).toBe("walk");
  expect(world.air(0, -24, 26)).toBe(false);
  expect(world.air(0, -24, 70)).toBe(true);
  expect(world.landing(0, -24, 70)).toBe(false);
  p.jump();
  advance(p, 0.3);
  expect(p.height).toBeGreaterThan(0.5);
  advance(p, 1);
  expect(p.height).toBeCloseTo(0);
});
test("collision remains consistent across render rates and cannot tunnel through a trunk", () => {
  for (const hz of [10, 30, 60, 120]) {
    const p = new Explorer(navigation([{ x: 4.9, z: 109, r: 0.18 }]));
    p.yaw = 0;
    p.cycle();
    const input = { ...idle(), forward: 1, boost: true };
    for (let i = 0; i < 2 * hz; i++) p.update(input, 1 / hz);
    expect(p.z).toBeGreaterThan(109.59);
    expect(p.z).toBeLessThan(109.85);
  }
});
test("local progress restores and preserves other tabs, incompatible data and other services", () => {
  const mem = new Map<string, string>([["world-xmu.save", "other"]]);
  const storage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => mem.set(k, v),
  } as unknown as Storage;
  const a = new Journal(storage),
    b = new Journal(storage),
    p = new Explorer(world);
  a.read(p);
  b.read(p);
  expect(mem.size).toBe(1);
  advance(p, 1, { forward: 1 });
  p.cycle();
  a.touch();
  a.flush(p, true);
  const first = mem.get(saveKey);
  b.touch();
  b.flush(p, false);
  expect(mem.get(saveKey)).toBe(first);
  expect(b.warning).toContain("其他页面");
  const c = new Journal(storage),
    q = new Explorer(world);
  expect(c.read(q)).toBe(true);
  expect(q.snapshot()).toEqual(p.snapshot());
  expect(mem.get("world-xmu.save")).toBe("other");
  mem.set(saveKey, "bad");
  const d = new Journal(storage);
  expect(d.read(q)).toBe(false);
  d.touch();
  d.flush(q, false);
  expect(mem.get(saveKey)).toBe("bad");
  expect(q.restore({ ...q.snapshot(), x: 50000 })).toBe(false);
  expect(q.restore({ ...q.snapshot(), feet: Infinity })).toBe(false);
});

test("both dining halls share the rendered approach and a clear path to the door", () => {
  for (const { z, height } of lySteps) {
    const q = local(ly3, 0, z);
    expect(support(q.x, q.z)).toBeCloseTo(height, 5);
  }
  for (const radius of [16, 22, 26.81, 28.2, 29.39]) {
    const p = local(d6, 0, radius);
    expect(support(p.x, p.z)).toBeCloseTo(d6Apron.height, 5);
  }
  for (const [hall, code, end, landing] of [
    [ly3, "LY3", 21.4, 1.62],
    [d6Entrance, "D6", 15.45, 0.115],
  ] as const) {
    const player = new Explorer(world);
    player.travel(findPlace(code)!.spawn);
    advance(player, 7, { forward: 1, boost: true });
    const p = inverse(hall, player);
    expect(player.blocked).toBe(true);
    expect(p.z).toBeCloseTo(end, 1);
    expect(Math.abs(p.x)).toBeLessThan(0.04);
    expect(player.feet).toBeCloseTo(landing, 4);
    advance(player, 4, { forward: -1, boost: true });
    expect(player.feet).toBeCloseTo(0, 3);
    expect(inverse(hall, player).z).toBeGreaterThan(41);
  }
  for (const x of [-18, 18]) {
    const q = local(ly3, x, 26);
    expect(world.walk(q.x, q.z)).toBe(false);
  }
});

test("spectators can use all four stairways and return, with the canopy and goal nets solid", async () => {
  const { aisles, stand, terrace, track, pitch } = await import("../src/athletics");
  const nav = navigation();
  for (const x of [...aisles, 0, 12]) {
    const p = new Explorer(nav, true);
    p.travel({ ...local(stand, x, -9), yaw: stand.yaw + Math.PI, pitch: 0 });
    for (let i = 0; i < terrace.rows; i++) {
      const q = local(stand, x, terrace.front + (i + 0.5) * terrace.step);
      expect(nav.walk(q.x, q.z)).toBe(true);
      const n = aisles.includes(x) ? i + 1 : 2 * Math.ceil((i + 1) / 2);
      expect(support(q.x, q.z)).toBeCloseTo(n * terrace.rise, 5);
    }
    advance(p, 4, { forward: 1 });
    expect(p.blocked).toBe(true);
    // The last 90 Hz step may slide by up to one stride before contact.
    expect(Math.abs(inverse(stand, p).x - x)).toBeLessThan(0.05);
    expect(inverse(stand, p).z).toBeGreaterThan(1.25);
    expect(p.feet).toBeCloseTo(terrace.rows * terrace.rise, 3);
    p.flight();
    expect(p.ride).toBe("walk");
    expect(nav.landing(p.x, p.z, 18)).toBe(false);
    advance(p, 3.2, { forward: -1 });
    expect(inverse(stand, p).z).toBeLessThan(-10);
    expect(p.feet).toBeCloseTo(0, 4);
  }
  for (const side of [-1, 1]) {
    const opening = local(track, pitch.half * side, 0);
    expect(nav.walk(opening.x, opening.z)).toBe(true);
    expect(nav.landing(opening.x, opening.z, 18)).toBe(false);
    const stop = local(track, (pitch.half + 1.4) * side, 0);
    expect(nav.walk(stop.x, stop.z)).toBe(false);
  }
});

test("hill trail keeps the full walking width, both bends, anchor and tower airspace", async () => {
  const { hillPath, redTower, pedestal, hillView } = await import("../src/hill");
  const center = project(redTower.x, redTower.z, pedestal);
  expect(center[0]).toBeCloseTo(1483, 0);
  expect(center[1]).toBeCloseTo(987, 0);
  expect(world.walk(redTower.x, redTower.z)).toBe(false);
  expect(world.air(redTower.x, redTower.z, pedestal + 35)).toBe(false);
  expect(world.air(redTower.x, redTower.z, pedestal + 39)).toBe(true);
  expect(findPlace("红塔")?.code).toBe("tower");
  expect(distance(findPlace("tower")!.spawn, hillView)).toBeLessThan(0.001);
  let length = 0;
  for (let i = 1; i < hillPath.length; i++) {
    const p = hillPath[i - 1]!,
      q = hillPath[i]!;
    length += distance(p, q);
    for (let j = 0; j <= 10; j++) {
      const t = j / 10,
        x = p.x + (q.x - p.x) * t,
        z = p.z + (q.z - p.z) * t;
      if (!world.walk(x, z, 1.51)) throw Error("Trail obstructed at " + i + " " + x + " " + z);
    }
    expect(Math.abs(support(p.x, p.z) - support(q.x, q.z))).toBeLessThan(0.32 * distance(p, q));
  }
  expect(length).toBeGreaterThan(450);
});

test("a low interrupted landing settles at hover clearance and can land again", () => {
  const p = new Explorer(world);
  p.travel(findPlace("field")!.spawn);
  p.flight();
  advance(p, 5);
  p.flight();
  for (let i = 0; i < 400 && p.height > 0.5; i++) p.update(idle(), 1 / 90);
  expect(p.landing).toBe(true);
  expect(p.height).toBeLessThan(0.6);
  const restored = new Explorer(world);
  expect(restored.restore(p.snapshot())).toBe(true);
  expect(restored.moving).toBe(true);
  p.flight();
  for (const player of [p, restored]) {
    advance(player, 3);
    expect(player.ride).toBe("fly");
    expect(player.height).toBeCloseTo(0.92);
    expect(player.moving).toBe(false);
    player.flight();
    advance(player, 3);
    expect(player.ride).toBe("walk");
    expect(player.moving).toBe(false);
  }
});
