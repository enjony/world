import { expect, test } from "bun:test";
import * as T from "three";
import { isSaveData } from "../../backend-service/save";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import { searchPlaces, walkStart } from "../src/pages/home/campus-index";
import { coastalColleges } from "../src/pages/home/college-coast";
import { nanguangColleges } from "../src/pages/home/college-nanguang";
import { collegeFrames } from "../src/pages/home/college-scenes";
import { Crowd } from "../src/pages/home/crowd";
import { furongHall } from "../src/pages/home/furong-court";
import { Game, distance } from "../src/pages/home/game";
import { setLight } from "../src/pages/home/light-study";
import { inMappedYard } from "../src/pages/home/mapped-lots";
import { nanguang } from "../src/pages/home/nanguang";
import { canteen } from "../src/pages/home/nanguang-plan";
import { science, southStair } from "../src/pages/home/science-plan";
import { westStone } from "../src/pages/home/science-stone";
import { sportsHalls } from "../src/pages/home/sports-halls";
import { WalkingMarks } from "../src/pages/home/walking-marks";
import { WalkingGuide, walkClear, walkingSurvey } from "../src/pages/home/walking-route";
import { stairStarts } from "../src/pages/home/stair-starts";

type Site = { x: number; z: number; yaw: number };
type Target = readonly [number, number];
function point(site: Site, [u, v]: Target) {
  const c = Math.cos(site.yaw),
    s = Math.sin(site.yaw);
  return { x: site.x + u * c + v * s, z: site.z - u * s + v * c };
}

// Use the game scene builders. No mock floor, through-wall relocation or
// assignment to the player is allowed between the street and the return.
const g = new Game();
const campus = new Campus(new T.Scene(), g, true);
campus.sign = () => {};
buildings(campus);
campus.lot = "";
campus.base = undefined;
campus.place();
nanguang(campus);
nanguangColleges(campus);
sportsHalls(campus);
coastalColleges(campus);

function start(site: Site, at: Target) {
  g.reset();
  const p = point(site, at);
  expect(g.walkTo(p, -site.yaw)).toBe(true);
  expect(distance(p, g.player)).toBeLessThan(0.001);
  return g.height;
}
function walk(site: Site, target: Target, dt = 1 / 60) {
  const p = point(site, target);
  const heights = [g.height];
  for (let i = 0; i < 1400 && distance(p, g.player) > 0.084; i++) {
    const dx = p.x - g.player.x,
      dz = p.z - g.player.z;
    g.view = Math.atan2(dx, -dz);
    const before = g.height;
    g.tick(dt, 0, Math.min(1, distance(p, g.player) * 2.7), false, false);
    expect(Math.abs(g.height - before)).toBeLessThan(0.246);
    if (Math.abs(before - g.height) > 0.055) heights.push(g.height);
  }
  expect(distance(p, g.player)).toBeLessThan(0.09);
  return heights;
}
function roundTrip(floor?: 0 | 1 | 2 | 3) {
  const state = JSON.parse(JSON.stringify(g.snapshot()));
  const y = g.height;
  expect(isSaveData(state)).toBe(true);
  expect(g.footSupport?.floor).toBe(floor);
  expect(state.walkLevel).toBe(floor && floor > 1 ? floor : undefined);
  g.restore(state);
  expect(distance(g.player, state.player)).toBeLessThan(0.001);
  expect(g.height).toBeCloseTo(y, 5);
  expect(g.footSupport?.floor).toBe(floor);
}
function press(site: Site, angle: number, frames = 65) {
  g.view = -site.yaw + angle;
  for (let i = 0; i < frames; i++) {
    const y = g.height;
    g.tick(0.05, 0, 1, true, false);
    expect(Math.abs(g.height - y)).toBeLessThan(0.55);
  }
}

test("stair searches face the first tread and leave the medical point separate", () => {
  const all = searchPlaces("楼梯", "").map((p) => p.key);
  for (const [query, key, site] of [
    ["科艺中心", "b382415", "科学艺术中心"],
    ["科艺中心西侧楼梯", "b382415", "科学艺术中心"],
    ["芙蓉路侧梯", "science-side", "科学艺术中心 · 二楼侧梯"],
    ["科学艺术中心二楼侧梯", "science-side", "科学艺术中心 · 二楼侧梯"],
    ["芙蓉餐厅3楼", "b389962", "芙蓉餐厅"],
    ["南光餐厅二楼", "b382450", "南光餐厅"],
    ["联兴楼外梯", "b382436", "联兴楼"],
  ] as const) {
    expect(all).toContain(key);
    const match = searchPlaces(query, "")[0]!;
    expect(match.key).toBe(key);
    const p = walkStart(match);
    const [base, yaw] = stairStarts[site] ?? [point(canteen, [0, 10]), -canteen.yaw];
    expect(distance(p, base)).toBeLessThan(0.001);
    expect(Math.cos(p.yaw - yaw)).toBeCloseTo(1, 6);
    start({ x: p.x, z: p.z, yaw: -p.yaw }, [0, 0]);
    const y = g.height;
    for (let n = 0; n < 480; n++) g.tick(1 / 60, 0, 1, false, false);
    expect(g.height).toBeGreaterThan(y + 0.08);
  }
  expect(searchPlaces("科艺中心2楼入口", "")[0]!.key).toBe("science-side");
  expect(searchPlaces("AED（科艺中心2楼入口）", "")[0]!.key).toBe("p395602");
});

test("stair directions find the intended entrance with short and full building names", () => {
  const list = searchPlaces("楼梯", "").map((p) => p.key);
  expect(list.slice(0, 4)).toEqual(["b382415", "science-side", "b389962", "b382450"]);
  expect(list).toContain("p395598");
  expect(searchPlaces("楼梯", "医疗").every((p) => p.name.startsWith("AED"))).toBe(true);
  for (const name of ["科学艺术中心", "科艺中心"]) {
    for (const [suffix, key] of [
      ["西面的楼梯", "b382415"],
      ["西面楼梯", "b382415"],
      ["西梯", "b382415"],
      ["南侧楼梯", "science-side"],
      ["南梯", "science-side"],
    ] as const)
      expect(searchPlaces(name + suffix, "文化").map((p) => p.key)).toEqual([key]);
  }
  expect(searchPlaces("西广场大阶", "")[0]?.key).toBe("b382415");
  expect(searchPlaces("颂恩楼楼梯", "")[0]?.key).toBe("b377588");
  expect(searchPlaces("芙蓉餐厅3楼楼梯", "")[0]?.key).toBe("b389962");
  expect(searchPlaces("芙蓉餐厅三楼公厕", "")[0]?.key).toBe("p390038");
  expect(searchPlaces("南光餐厅室内楼梯", "")[0]?.key).toBe("b382450");
  expect(searchPlaces("南光餐厅三楼", "")).toHaveLength(0);
});

test("科学艺术中心 · the plaza is west of the hall, the high landing is to its east", () => {
  // Independent orientation checks. A perfectly climbable east-facing
  // replica would pass a round-trip test using the same local frame.
  const [square, heading] = stairStarts["科学艺术中心"]!;
  const centre = point(science, [0, 0]);
  const door = point(science, [0, science.door]);
  expect(inMappedYard(square.x, square.z)).toBe(true);
  expect(square.x).toBeLessThan(-760);
  expect(square.z).toBeLessThan(-178);
  expect(door.x).toBeGreaterThan(square.x + 20);
  expect(door.z).toBeGreaterThan(square.z + 8);
  expect(centre.x).toBeGreaterThan(door.x + 39);
  expect(Math.sin(heading)).toBeGreaterThan(0.9);
  expect(distance(square, point(science, [0, science.start]))).toBeLessThan(0.001);
  const east = point(science, [0, -55]);
  expect(g.walks?.sample(east.x, east.z)).toBeUndefined();
  start(science, [0, -55]);
  walk(science, [0, -49.1]);
  press(science, Math.PI);
  // On open ground the actor can slide sideways along an oblique facade.
  // Measure the perpendicular clearance from the wall, including body radius.
  const depth =
    (g.player.x - science.x) * Math.sin(science.yaw) +
    (g.player.z - science.z) * Math.cos(science.yaw);
  expect(depth).toBeGreaterThan(-48.93);
  expect(depth).toBeLessThanOrEqual(-48.8);
});

test("科学艺术中心 · cross the west drive, climb, turn and return across the square", () => {
  const road = start(science, [0, 85]);
  walk(science, [0, science.start]);
  walk(science, [0, 45.52]);
  walk(science, [6.8, 45.52]);
  roundTrip(0);
  walk(science, [6.8, 67.9]);
  walk(science, [0, 67.9]);
  walk(science, [0, 85]);
  expect(g.height).toBeCloseTo(road, 2);
});

test("科艺中心 · walk around either stone end to reach the first tread from the side", () => {
  for (const side of [-1, 1]) {
    start(science, [side * 17.75, 61.3]);
    // Even at a sprint the character cannot cut through a curved end.
    press(science, (-side * Math.PI) / 2, 12);
    const u =
      (g.player.x - science.x) * Math.cos(science.yaw) -
      (g.player.z - science.z) * Math.sin(science.yaw);
    expect(side * u).toBeGreaterThan(15.2);
    expect(g.footSupport).toBeUndefined();
    walk(science, [side * 16.25, 64.65]);
    walk(science, [side * 12.15, 64.65]);
    walk(science, [side * 12.15, 62.52]);
    expect(g.height).toBeCloseTo(8.31, 2);
    walk(science, [side * 12.15, 45.95]);
    expect(g.height).toBeCloseTo(12.81, 2);
    walk(science, [side * 12.15, 64.65]);
    walk(science, [side * 17.75, 64.65]);
    expect(g.footSupport).toBeUndefined();
  }
});

test("western stair · every rendered stone supports a foot at its actual height", () => {
  const level = new Game();
  const c = new Campus(new T.Scene(), level, true);
  c.base = 8.53;
  c.place(science.x, science.z, science.yaw);
  westStone(c, 12.81);
  const batches = [...c.bins].map(([shape, instances]) => {
    const mesh = new T.InstancedMesh(shape, new T.MeshBasicMaterial(), instances.length);
    instances.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
    return mesh;
  });
  const ray = new T.Raycaster();
  ray.ray.direction.set(0, -1, 0);
  // Independently measure from the square, including the grating and the
  // deep sixteenth course. Do not derive sample positions from the mesh.
  let v = 62.825;
  for (let n = 1; n <= 31; n++) {
    const length = n === 1 ? 0.575 : n === 16 ? 1.505 : 0.305;
    for (const [u, offset] of [
      [0, 0.5],
      [-7.29, 0.22],
      [5.26, 0.78],
      [10.71, 0.9],
      [-11.8, 0.12],
    ] as const) {
      const { x, z } = point(science, [u, v - length * offset]);
      ray.ray.origin.set(x, 14, z);
      const y = ray.intersectObjects(batches, false)[0]?.point.y;
      const support = level.walks!.sample(x, z);
      expect(support?.y).toBeCloseTo(8.16 + n * 0.15, 4);
      expect(y).toBeDefined();
      expect(Math.abs(y! - support!.y)).toBeLessThan(0.01);
    }
    v -= length;
  }
  expect(v).toBeCloseTo(science.lip, 4);
});

test("西阶 · night lighting follows the tread profile and clears when the hour changes", () => {
  const scene = new T.Scene();
  const sun = new T.DirectionalLight();
  const campus = new Campus(scene, new Game());
  campus.base = 8.53;
  campus.place(science.x, science.z, science.yaw);
  westStone(campus, 12.81);
  const stone = scene.getObjectByName("西阶 · 门廊反光");
  if (!(stone instanceof T.Mesh)) throw Error("Missing west stair lighting");
  scene.updateMatrixWorld();
  const ray = new T.Raycaster();
  ray.ray.direction.set(0, -1, 0);
  try {
    for (const hour of [0, 1, 2, 3, 2, 0]) {
      setLight(scene, sun, hour);
      // The hook only reads the time of day. No renderer is needed for a ray test.
      Reflect.apply(stone.onBeforeRender, stone, []);
      for (const [v, height] of [
        [62.54, 8.31],
        [57.23, 10.56],
        [52.05, 12.81],
        [48, 12.81],
      ] as const) {
        const { x, z } = point(science, [1, v]);
        ray.ray.origin.set(x, 14, z);
        const hit = ray.intersectObject(stone)[0];
        if (hour === 2) expect(hit?.point.y).toBeCloseTo(height, 2);
        else expect(hit).toBeUndefined();
      }
    }
  } finally {
    setLight(scene, sun, 0);
  }
});

test("科学艺术中心 · 31 west risers in five lanes, a deeper middle course and solid doors", () => {
  for (const u of [-11, -6.8, 0, 6.8, 11]) {
    const foot = start(science, [u, 63]);
    const up = walk(science, [u, 45]);
    expect(up.length - 1).toBe(31);
    expect(g.height - foot).toBeCloseTo(4.65, 2);
    roundTrip(0);
    press(science, 0);
    expect(distance(g.player, point(science, [u, 44.6]))).toBeLessThan(0.2);
    expect(walk(science, [u, 63]).length - 1).toBe(31);
    expect(g.height).toBeCloseTo(foot, 2);
  }
  start(science, [0, science.start]);
  // The lowest course is deeper than the regular 305 mm steps above it.
  walk(science, [0, 62.65]);
  expect(g.height).toBeCloseTo(8.31, 3);
  roundTrip(0);
  walk(science, [0, 62.32]);
  expect(g.height).toBeCloseTo(8.31, 3);
  walk(science, [0, 62.09]);
  expect(g.height).toBeCloseTo(8.46, 3);
  walk(science, [0, 57.76]);
  roundTrip(0);
  expect(g.height).toBeCloseTo(8.16 + 16 * 0.15, 2);
  const y = g.height;
  walk(science, [0, 57.4]);
  walk(science, [0, 56.87]);
  expect(g.height).toBeCloseTo(y, 4);
  // The curved stone coping is solid even during a sprint across the flight.
  for (const s of [-1, 1]) {
    press(science, (s * Math.PI) / 2, 90);
    expect(distance(g.player, point(science, [s * 13.54, 56.87]))).toBeLessThan(0.24);
    expect(g.height).toBeCloseTo(y, 4);
    walk(science, [0, 56.87]);
  }
  walk(science, [0, science.start]);
  expect(g.footSupport).toBeUndefined();
});

test("科学艺术中心 · separate entrance from Furong Road at the southern wing", () => {
  const { u } = southStair;
  const door = point(southStair, [u, southStair.door]);
  const [road] = stairStarts["科学艺术中心 · 二楼侧梯"]!;
  expect(road.z).toBeGreaterThan(door.z + 11);
  expect(road.x).toBeGreaterThan(-710);
  const ground = start(southStair, [u, southStair.start]);
  const up = walk(southStair, [u, 32.52]);
  expect(up.length).toBeGreaterThanOrEqual(22);
  expect(g.height - ground).toBeGreaterThan(3.5);
  expect(g.height).toBeCloseTo(12.81, 2);
  roundTrip(0);
  press(southStair, 0);
  expect(distance(g.player, point(southStair, [u, 31.7]))).toBeLessThan(0.2);
  walk(southStair, [u, southStair.start]);
  expect(g.height).toBeCloseTo(ground, 2);
  expect(g.footSupport).toBeUndefined();
});

test("芙蓉餐厅 upper return meets the 3F bridge without sealing 1F or 2F", () => {
  const f = furongHall;
  const road = start(f, [-1.83, 44]);
  walk(f, [-1.83, 30.2]);
  const first = g.height;
  walk(f, [-1.83, 25]);
  roundTrip(1);
  walk(f, [-1.83, 19]);
  roundTrip(2);
  expect(g.height - first).toBeCloseTo(3.87, 3);
  walk(f, [1.86, 19]);
  walk(f, [1.86, 25]);
  roundTrip(2);
  walk(f, [1.86, 31.4]);
  expect(g.height - first).toBeCloseTo(8.12, 3);
  roundTrip(3);
  walk(f, [-1.83, 31.4]);
  walk(f, [-1.83, 24]);
  roundTrip(3);
  walk(f, [-1.83, 6]);
  roundTrip(3);
  expect(g.toggleBike()).toContain("室外");
  expect(g.toggleFlight()).toContain("餐厅");
  expect(g.flying || g.biking || g.canEnter).toBe(false);
  walk(f, [-1.83, 31.4]);
  walk(f, [1.86, 31.4]);
  walk(f, [1.86, 19]);
  walk(f, [1.86, 6]);
  roundTrip(2);
  walk(f, [1.86, 19]);
  walk(f, [-1.83, 19]);
  walk(f, [-1.83, 44]);
  expect(g.height).toBeCloseTo(road, 1);
  expect(g.footSupport).toBeUndefined();
  start(f, [-6.94, 44]);
  walk(f, [-6.94, 5.7]);
  roundTrip(1);
  expect(g.height).toBeCloseTo(first, 3);
  walk(f, [-6.94, 44]);
});

test("open dining halls exclude trees independently of walkable space", () => {
  for (const [site, u, v] of [
    [canteen, -1.89, -25.77], // a scattered tree used to reach through the second floor
    [canteen, 0, -8],
    [furongHall, -1.83, 25],
    [furongHall, 1.86, 6],
  ] as const) {
    const { x, z } = point(site, [u, v]);
    expect(inMappedYard(x, z)).toBe(true);
  }
  const { x, z } = point(canteen, [-20, -26]);
  expect(inMappedYard(x, z)).toBe(false);
});

test("南光餐厅 east entrance, split flight, dining aisle, save and street return", () => {
  const f = canteen;
  const road = start(f, [0, 9]);
  walk(f, [0, -3]);
  const first = g.height;
  roundTrip(1);
  walk(f, [0, -9]);
  roundTrip(1);
  walk(f, [0, -13.55]);
  expect(g.footSupport?.deck.platform).toBe(true);
  expect(g.height - first).toBeCloseTo(2.625, 3);
  roundTrip(1);
  walk(f, [3.6, -13.55]);
  walk(f, [3.6, -8]);
  roundTrip(2);
  walk(f, [3.6, -4.7]);
  expect(g.height - first).toBeCloseTo(5.25, 3);
  for (const end of [
    [-3, -4.7],
    [-3, -16],
    [-0.2, -16],
    [-0.2, -31],
  ] as const)
    walk(f, end);
  roundTrip(2);
  for (const end of [
    [-0.2, -16],
    [-3, -16],
    [-3, -4.7],
    [3.6, -4.7],
    [3.6, -13.55],
    [0, -13.55],
    [0, 9],
  ] as const)
    walk(f, end);
  expect(g.height).toBeCloseTo(road, 1);
  expect(g.snapshot().walkLevel).toBeUndefined();
  // A different aisle also reaches the ground-floor canteen.
  start(f, [0, 9]);
  for (const end of [
    [0, -3],
    [-3.9, -3],
    [-3.9, -14],
    [-3, -14],
    [-3, -16],
    [0, -16],
    [0, -32],
  ] as const)
    walk(f, end);
  roundTrip(1);
});

test("芙蓉餐厅 · visit the counters on all three floors in one continuous walk", () => {
  const f = furongHall;
  start(f, [-6.94, 44]);
  walk(f, [-6.94, -23]);
  roundTrip(1);
  walk(f, [-6.94, 30.15]);
  walk(f, [-1.83, 30.15]);
  walk(f, [-1.83, 19]);
  walk(f, [1.86, 19]);
  walk(f, [1.86, -23]);
  roundTrip(2);
  walk(f, [1.86, 31.3]);
  walk(f, [-1.83, 31.3]);
  walk(f, [-1.83, 7.6]);
  walk(f, [-6.86, 7.6]);
  walk(f, [-6.86, -23]);
  roundTrip(3);
  // Street-level contact uses map coordinates. Place a passer-by just
  // below this aisle and check that the upstairs walk stays unobstructed.
  const crowd = new Crowd();
  const below = point(f, [-6.86, -22.42]);
  Object.assign(crowd.people[0]!, below, { tunnel: false });
  crowd.step(1 / 60, g);
  const old = { ...g.player };
  walk(f, [-6.86, -21.6]);
  crowd.contact(g, old.x, old.z);
  expect(crowd.contacts).toBe(0);
  expect(g.footSupport?.floor).toBe(3);
});

test("南光餐厅 · the ramp reaches the same open doorway and left aisle as the steps", () => {
  const f = canteen;
  const y = start(f, [-8.2, 7]);
  for (const p of [
    [-8.2, 0.95],
    [0, 0.95],
    [0, -3],
    [-3.42, -3],
    [-3.42, -13.55],
  ] as const)
    walk(f, p);
  roundTrip(1);
  for (const p of [
    [-3.42, -3],
    [0, -3],
    [0, 0.95],
    [-8.2, 0.95],
    [-8.2, 7],
  ] as const)
    walk(f, p);
  expect(g.height).toBeCloseTo(y, 2);
  expect(g.footSupport).toBeUndefined();
});

test("a sprint cannot climb the back of the Furong flight or cross the third-floor guard", () => {
  const f = furongHall;
  start(f, [-6.94, 44]);
  walk(f, [-6.94, 17]);
  walk(f, [-1.83, 17]);
  const y = g.height;
  press(f, Math.PI);
  expect(g.height).toBeCloseTo(y, 3);
  expect(distance(g.player, point(f, [-1.83, 20.25]))).toBeLessThan(0.45);
  start(f, [-1.83, 44]);
  for (const p of [
    [-1.83, 19],
    [1.86, 19],
    [1.86, 31.3],
    [-1.83, 31.3],
    [-1.83, 24],
  ] as const)
    walk(f, p);
  press(f, Math.PI / 2);
  expect(g.footSupport?.floor).toBe(3);
  expect(distance(g.player, point(f, [-0.3, 24]))).toBeLessThan(0.25);
});

test("closed walls and furniture remain solid and saved altitudes cannot invent a floor", () => {
  const f = canteen;
  start(f, [4.5, 7]);
  press(f, 0);
  expect(distance(g.player, point(f, [4.5, 1]))).toBeLessThan(0.6);
  start(f, [0, 9]);
  walk(f, [0, -9]);
  const y = g.height;
  press(f, Math.PI / 2);
  expect(distance(g.player, point(f, [1.22, -9]))).toBeLessThan(0.35);
  expect(Math.abs(g.height - y)).toBeLessThan(0.18);
  const state = g.snapshot();
  for (const patch of [
    { walkLevel: 1 },
    { walkLevel: 4 },
    { walkLevel: 2, biking: true },
    { walkLevel: 3, driving: true },
    { walkLevel: 2, flightY: 50 },
    { walkLevel: 2, rooftop: true },
  ])
    expect(isSaveData({ ...state, ...patch })).toBe(false);
  g.restore({ ...state, walkLevel: 3 });
  expect(g.footSupport).toBeUndefined();
  expect(g.snapshot().walkLevel).toBeUndefined();
});

test("王清明游泳馆 · entrance matches the top tread, two closed pairs of doors", () => {
  const [x, z, yaw] = collegeFrames.pool;
  const f = { x, z, yaw };
  for (const u of [-1.748, 1.748]) {
    const initial = start(f, [u, 19]);
    const ascent = walk(f, [u, 12.6]);
    expect(ascent.length).toBeGreaterThanOrEqual(7);
    expect(g.height - initial).toBeCloseTo(0.91, 1);
    press(f, 0);
    // Handles on the glass extend out to 12.11 m. Leave room for the body.
    expect(distance(g.player, point(f, [u, 12.44]))).toBeLessThan(0.17);
    roundTrip(0);
    walk(f, [u, 19]);
    expect(g.height).toBeCloseTo(initial, 2);
  }
});

test("南光餐厅 · the public doorway has a solid wall above it", () => {
  const f = canteen;
  const door = point(f, [0, 0]);
  start(f, [0, 9]);
  walk(f, [0, -3]);
  expect(g.walks!.camera(door.x, door.z, g.height + 1.55)).toBe(false);
  for (const p of [
    [0, -13.55],
    [3.6, -13.55],
    [3.6, -4.3],
    [0, -4.3],
  ] as const)
    walk(f, p);
  expect(g.walks!.camera(door.x, door.z, g.height + 1.55)).toBe(true);
  press(f, Math.PI);
  expect(distance(g.player, point(f, [0, -0.48]))).toBeLessThan(0.19);
  roundTrip(2);
});

test("法学院新楼 · the flat apron reaches both door leaves and ends at the glass", () => {
  const [x, z, yaw] = collegeFrames.lawEast;
  const site = { x, z, yaw };
  for (const u of [-1.19, 0, 1.19]) {
    const court = start(site, [u, 9]);
    walk(site, [u, 1.62]);
    expect(g.height - court).toBeCloseTo(0.115, 3);
    roundTrip(0);
    press(site, 0);
    expect(distance(g.player, point(site, [u, 1.42]))).toBeLessThan(0.15);
    walk(site, [u, 9]);
    expect(g.height).toBeCloseTo(court, 3);
  }
});

test("联兴楼 · climb each open flight and turn on its own landing", () => {
  const [x, z, yaw] = collegeFrames.lianxing;
  const f = { x, z, yaw };
  const near = -11.675,
    far = -3.825;
  const street = start(f, [near, 9.3]);
  walk(f, [near, 3.8]);
  const base = g.height;
  expect(base).toBeGreaterThan(street);
  roundTrip(1);
  for (let i = 0; i < 5; i++) {
    const u = i % 2 ? near : far;
    const up = walk(f, [u, i % 2 ? 5.78 : 3.8]);
    expect(up.length).toBeGreaterThanOrEqual(12);
    expect(g.height - base).toBeCloseTo((i + 1) * 2.08, 3);
    roundTrip((1 + Math.floor((i + 1) / 2)) as 1 | 2 | 3);
    walk(f, [u, i % 2 ? 3.8 : 5.78]);
  }
  press(f, Math.PI);
  expect(g.height - base).toBeCloseTo(10.4, 3);
  for (let i = 4; i >= 0; i--) {
    const v = i % 2 ? 5.78 : 3.8;
    walk(f, [i % 2 ? near : far, v]);
    walk(f, [i % 2 ? far : near, v]);
    expect(g.height - base).toBeCloseTo(i * 2.08, 3);
  }
  walk(f, [near, 9.3]);
  expect(g.height).toBeCloseTo(street, 2);
  expect(g.snapshot().walkLevel).toBeUndefined();
});

test("pre-stair saves keep a nearby pedestrian and relocate only an obstructed vehicle", () => {
  const f = science;
  start(f, [0, 63]);
  const old = g.snapshot();
  const p = point(f, [0, 54.2]);
  g.restore({ ...old, player: { ...p, yaw: -f.yaw }, biking: true, firstPerson: true });
  expect(distance(g.player, p)).toBeLessThan(0.001);
  expect(g.biking).toBe(false);
  expect(g.firstPerson).toBe(false);
  expect(g.footSupport?.floor).toBe(0);
  // At a generic porch the old map had clear ground in front of the door.
  const porch = { x: -736.954, z: -594.63, yaw: 0 };
  g.restore({ ...old, car: porch });
  expect(distance(g.player, old.player)).toBeLessThan(0.001);
  expect(distance(g.car, porch)).toBeGreaterThan(0.34);
  expect(distance(g.car, porch)).toBeLessThan(10);
  expect(g.walks?.sample(g.car.x, g.car.z)).toBeUndefined();
});

test("following from a saved upper landing walks the turns and exits before joining the road", () => {
  const [x, z, yaw] = collegeFrames.lianxing;
  const guideHome = (
    site: Site,
    at: Target,
    turns: Target[],
    expected: number[],
    steady: boolean,
  ) => {
    start(site, at);
    for (const p of turns) walk(site, p);
    roundTrip(g.footSupport!.floor);
    const saved = g.snapshot();
    const home = point(site, at);
    const nav = new WalkingGuide(g, home);
    for (let i = 0; i < 400 && nav.state === "planning"; i++) nav.update();
    expect(nav.state).toBe("ready");
    expect(g.snapshot()).toEqual(saved);
    nav.toggleFollow();
    const floors: number[] = [];
    let maxDelta = 0;
    // Refresh directions at the HUD rate, including reduced motion and sprint.
    for (let i = 0; i < 600 && distance(g.player, home) > 1.65; i++) {
      nav.update();
      for (let j = 0; j < 6; j++) {
        const y = g.height;
        const floor = g.footSupport?.floor ?? -1;
        if (floors.at(-1) !== floor) floors.push(floor);
        const move = nav.steer(0, 1, 1 / 60, steady);
        g.tick(1 / 60, move?.x ?? 0, move?.y ?? 1, steady, false);
        maxDelta = Math.max(maxDelta, Math.abs(g.height - y));
      }
    }
    expect(nav.following).toBe(true);
    nav.dispose();
    expect(distance(g.player, home)).toBeLessThanOrEqual(1.65);
    expect(g.footSupport).toBeUndefined();
    expect(floors).toEqual(expected);
    expect(maxDelta).toBeLessThan(0.246);
    expect(g.car).toEqual(saved.car);
  };
  guideHome(
    science,
    [0, 68],
    [
      [0, 45.94],
      [7.78, 45.94],
    ],
    [0, -1],
    false,
  );
  guideHome(
    furongHall,
    [-1.83, 44],
    [
      [-1.83, 19],
      [1.86, 19],
      [1.86, 31.4],
      [-1.83, 31.4],
      [-1.83, 6],
    ],
    [3, 2, 1, -1],
    false,
  );
  guideHome(
    canteen,
    [0, 10],
    [
      [0, -13.55],
      [3.6, -13.55],
      [3.6, -4.7],
      [-3, -4.7],
      [-3, -16],
    ],
    [2, 1, -1],
    true,
  );
  guideHome(
    { x, z, yaw },
    [-11.675, 10.2],
    [
      [-11.675, 3.8],
      [-3.825, 3.8],
      [-3.825, 5.78],
      [-11.675, 5.78],
      [-11.675, 3.8],
      [-3.825, 3.8],
      [-3.825, 5.78],
      [-11.675, 5.78],
      [-11.675, 3.8],
      [-3.825, 3.8],
    ],
    [3, 2, 1, 0, -1],
    true,
  );
});

test("projected arrows stay on the returning stair above the first floor", () => {
  start(canteen, [0, 10]);
  for (const p of [
    [0, -13.55],
    [3.6, -13.55],
    [3.6, -5],
  ] as const)
    walk(canteen, p);
  const end = { ...point(canteen, [3.6, -12.4]), floor: 1 as const };
  const upper = { ...g.player, floor: 2 as const };
  expect(walkClear(walkingSurvey(g), upper, end, true)).toBe(true);
  expect(walkClear(walkingSurvey(g), upper, { ...upper, floor: 1 }, true)).toBe(false);
  const marks = new WalkingMarks(new T.Scene());
  // The first arrow is 4.3 m from the walker, beyond the midpoint of the
  // segment but still above the first-floor slab.
  marks.draw(g, [end], 0, 4.3);
  const shape = marks.mesh.geometry;
  expect(shape.drawRange.count).toBe(24);
  const pos = shape.getAttribute("position");
  for (let i = 0; i < 12; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    const y = g.walks!.sample(x, z, 2)!.y;
    expect(Math.abs(pos.getY(i) - y - 0.1)).toBeLessThan(0.22);
    expect(pos.getY(i) - g.walks!.sample(x, z, 1)!.y).toBeGreaterThan(3);
  }
  marks.dispose();
});
