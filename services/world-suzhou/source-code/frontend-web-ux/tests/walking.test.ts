import { beforeAll, expect, test } from "bun:test";
import {
  bank,
  bridges,
  dongbei,
  entryWay,
  houses,
  local,
  places,
  profile,
  tea,
  transform,
  worldBounds,
  type Point,
  type Pose,
} from "../src/geography";
import { paths } from "../src/park";
import { valid } from "../src/persistence";
import { clear, floor, gardenWalls, groves, rockBeds, roundDoor, styles } from "../src/park-plan";
import {
  aim,
  approachTrees,
  furniture,
  grade,
  move,
  planterPoints,
  registerGarden,
  trees,
  walkable,
  westWillow,
} from "../src/walking";

beforeAll(() => registerGarden({ clear, floor }));

function walk(p: Pose, points: Point[]) {
  let length = 0;
  for (const target of points) {
    p.yaw = aim(p, target);
    const d = Math.hypot(target[0] - p.x, target[1] - p.z);
    length += d;
    // Every frame uses the actual keyboard movement path, including sliding.
    // A blocked sample cannot be hidden by resetting to the next waypoint.
    const count = Math.ceil(d / 0.086);
    for (let i = 0; i < count; i++) {
      const h = grade(p.x, p.z);
      move(p, 1, 0, d / count);
      if (Math.abs(grade(p.x, p.z) - h) > 0.161) throw Error("Height jump at " + JSON.stringify(p));
    }
    if (Math.hypot(target[0] - p.x, target[1] - p.z) > 0.001)
      throw Error("Blocked toward " + target.join(",") + " at " + JSON.stringify(p));
  }
  return length;
}
function roundTrip(points: Point[]) {
  const [x, z] = points[0]!;
  const p = { x, z, yaw: 0, pitch: 0 };
  expect(walkable(x, z)).toBe(true);
  const length = walk(p, points.slice(1));
  walk(p, points.slice(0, -1).reverse());
  expect(Math.hypot(x - p.x, z - p.z)).toBeLessThan(0.0001);
  return length;
}
const trail = (id: number) => paths.find(([key]) => key === id)![2].slice();
function place(id: string): Point {
  const p = places.find((q) => q.id === id)!;
  return [p.x, p.z];
}
const road = profile.filter(([z]) => z <= 339).map(([z, , , x]): Point => [x, z]);

test("every arrival is supported, including the full Pingjiang walking line in both directions", () => {
  for (const { x, z } of places) expect(walkable(x, z)).toBe(true);
  expect(roundTrip(road)).toBeGreaterThan(1480);
  for (const p of [
    [NaN, -206],
    [-57, Infinity],
    [-700, -1250],
    [-70, 700],
  ] as Point[])
    expect(walkable(...p)).toBe(false);
});

test("walk from Pingjiang via Dongbei, the garden entrance, Yuanxiang Hall, Xiaofeihong and Hefeng Simian Pavilion and back", () => {
  const start = place("canal");
  const route: Point[] = [
    start,
    [bank(start[1]).road, start[1]],
    ...road.filter(([, z]) => z < start[1]).reverse(),
    [-214.2, -1164.4],
    ...dongbei.slice(9).reverse(),
    ...entryWay,
    ...trail(508112916).reverse(),
    ...trail(508112917).reverse().slice(3),
    ...trail(508112921).reverse().slice(5),
    // The two surveyed path networks are separated by a walkable lawn.
    ...trail(508112954).reverse(),
    ...trail(508112955).reverse(),
    place("hall"),
    trail(508112955)[0]!,
    ...trail(508112974).reverse(),
    [-530, -1241.9],
    ...trail(508113013).reverse().slice(2),
    ...trail(508113014).slice(2),
    ...trail(508113007).reverse(),
    place("garden"),
    ...trail(485084818),
    ...trail(508113007),
    [-536.7, -1233.3],
    ...trail(508112981).reverse(),
    ...trail(508112983).reverse(),
    [-555.5, -1267.3],
    place("lotus"),
  ];
  expect(roundTrip(route)).toBeGreaterThan(1430);
});

for (const b of bridges) {
  test(b.name + " has two reachable approaches, a continuous deck and solid rails", () => {
    const at = (u: number, v = 0) => transform(b.x, b.z, b.axis, u, v);
    const half = b.length / 2;
    const points = [at(-half - 0.9), at(0), at(half + 0.9)];
    if (!b.roof) {
      const [, z] = points.at(-1)!;
      points.push([bank(z).road, z]);
    }
    expect(roundTrip(points)).toBeGreaterThan(b.length + 1.7);
    for (const side of [-1, 1]) {
      const p = { x: b.x, z: b.z, yaw: b.axis, pitch: 0 };
      // Travel along local Z, into a rail. A large input step still cannot tunnel.
      move(p, -side, 0, 4);
      const [, v] = local(p.x, p.z, b, b.axis);
      expect(side * v).toBeGreaterThan(0.3);
      expect(Math.abs(v)).toBeLessThan(b.width * 0.5 - 0.4);
      expect(walkable(...at(0, side * (b.width * 0.5 - 0.12)))).toBe(false);
    }
  });
}

test("tea customers can reach both open aisles but cannot pass through tables, stools or the rear wall", () => {
  for (const u of [-0.93, 0.93]) {
    const at = (v: number) => transform(tea.x, tea.z, tea.angle, u, v);
    roundTrip([at(4.5), at(1.6), at(-1)]);
    expect(walkable(...at(-1.95))).toBe(false);
  }
  for (const { x, z } of furniture) expect(walkable(x, z)).toBe(false);
});

test("walking cannot cut through the canal, pond, columns, screens, trees, planters or masonry", () => {
  for (const { x, z } of [
    ...trees,
    ...approachTrees,
    westWillow,
    ...groves,
    ...houses,
    ...rockBeds.filter((b) => b.id % 5 === 0),
  ])
    expect(walkable(x, z)).toBe(false);
  for (const pt of houses.flatMap(planterPoints)) expect(walkable(...pt)).toBe(false);
  for (const [a, b] of gardenWalls)
    expect(walkable((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)).toBe(false);
  for (const { h, pillars, screens } of styles) {
    expect(walkable(h.x, h.z)).toBe(true);
    for (const pt of pillars) expect(walkable(...pt)).toBe(false);
    for (const [a, b] of screens)
      expect(walkable((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)).toBe(false);
  }
  for (const z of [-1135, -490, -206, -107, 82, 158, 301])
    expect(walkable(bank(z).center, z)).toBe(false);
  expect(walkable(-526, -1272)).toBe(false);
});

test("all three open sides of the six-sided pavilion can be climbed and descended", () => {
  const { h, radius, walls } = styles.find((s) => s.h.id === 485084751)!;
  expect(walls).toBe(6);
  for (let k = 1; k < walls; k += 2) {
    const angle = h.angle + ((k + 0.5) * 2 * Math.PI) / walls;
    const at = (r: number) => transform(h.x, h.z, angle, r * Math.cos(Math.PI / walls), 0);
    const steps = [radius + 0.98, radius + 0.62, radius + 0.3, radius, 0].map(at);
    roundTrip(steps);
    expect(steps.slice(1).map((p) => grade(...p))).toEqual([0.132, 0.264, 0.396, 0.396]);
  }
});

test("the gate aperture and both arms of the path remain connected", () => {
  const at = (x: number, z: number) => transform(roundDoor.x, roundDoor.z, roundDoor.angle, x, z);
  const approach = trail(508113023).slice(-2);
  for (const id of [508113018, 508113019]) {
    roundTrip([...approach, at(0, -1.13), ...trail(id).slice(0, 2)]);
  }
  for (const side of [-1, 1]) {
    expect(walkable(...at(side * 0.38, 0))).toBe(true);
    expect(walkable(...at(side * 0.82, 0))).toBe(false);
  }
});

test("the far western loops, north garden and entire Dongbei route can be walked and saved", () => {
  const north = trail(508112936);
  north.push([-355.6, -1350]);
  for (const line of [
    ...[542534203, 542534206, 542534207, 542534210, 542534211, 508112933].map(trail),
    north,
    dongbei,
  ]) {
    roundTrip(line);
    for (const [x, z] of line) expect(valid({ x, z, yaw: 0, pitch: 0 })).toBe(true);
  }
  expect(walkable(worldBounds.minX - 1, -1234)).toBe(false);
  expect(walkable(-382, worldBounds.minZ - 1)).toBe(false);
  expect(walkable(-666, -1065)).toBe(false);
  expect(walkable(-213.8, -1183.6)).toBe(false);
});

test("both long approaches reach Dongbei and retain walking clearance through the walls", () => {
  for (const id of [485084780, 685088117]) {
    const route = trail(id);
    const [x, z] = route[0]!,
      [u, v] = route[1]!;
    const angle = Math.atan2(v - z, u - x);
    const at = (s: number, t: number) => transform(x, z, angle, s, t);
    roundTrip([at(-2, 0), ...route]);
    for (const side of [-1, 1]) {
      roundTrip([at(-2, side * 0.605), at(2, side * 0.605)]);
      expect(walkable(...at(5, side * 0.7))).toBe(false);
    }
  }
  roundTrip(trail(862957756));
  roundTrip(trail(508222888));
});

test("the entrance clears the four stone bases while the side walls and empty lawns stay closed", () => {
  const at = (u: number, v: number) => transform(...entryWay[1]!, -0.12, u, v);
  roundTrip(entryWay);
  for (const side of [-1, 1]) {
    roundTrip([at(side * 1.57, -2), at(side * 1.57, 2)]);
    for (const face of [-0.541, 0.541]) {
      expect(walkable(...at(side * 2.13, face))).toBe(false);
      expect(walkable(...at(side * 1.66, face))).toBe(false);
    }
    for (const u of [2.8, 4.861, 8.79, 12.49]) expect(walkable(...at(side * u, 0))).toBe(false);
  }
  for (const point of [
    [-629, -1169],
    [-570, -1201],
    [-517, -1179],
    [-491, -1202],
    [-345.3, -1135],
    [-237, -1160],
    [-207, -1169],
  ] as Point[])
    expect(walkable(...point)).toBe(false);
});
