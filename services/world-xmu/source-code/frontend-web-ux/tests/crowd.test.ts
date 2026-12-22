import { expect, test } from "bun:test";
import { BridgeDecks } from "../src/pages/home/bridge-decks";
import { Crowd, floorAt } from "../src/pages/home/crowd";
import { contactTime, personalRadius } from "../src/pages/home/crowd-contact";
import { Game, angleDiff } from "../src/pages/home/game";
import { gait, skeleton } from "../src/pages/home/pedestrian-gait";
import { routes, onWalk, besidePromenade } from "../src/pages/home/walking-routes";
import { tunnelZ, tunnelFloor } from "../src/pages/home/relief";
import { edgeDistance, map } from "../src/pages/home/geography";

const step = 1 / 60;
test("swept capsule catches both ends, the side and a complete pass in a single step", () => {
  const body = { x: 0, z: 0, dx: 1, dz: 0, reach: 1.22, width: 1.06, speed: 23, tunnel: false };
  const edge = body.width + personalRadius;
  expect(contactTime(body, { x: 6, z: 0 }, 12, 0)).toBeCloseTo((6 - body.reach - edge) / 12, 7);
  expect(contactTime(body, { x: -6, z: 0 }, -12, 0)).toBeCloseTo((6 - body.reach - edge) / 12, 7);
  expect(contactTime(body, { x: 0.27, z: 3 }, 0, 8)).toBeCloseTo((3 - edge) / 8, 7);
  expect(contactTime(body, { x: 6, z: edge + 0.01 }, 12, 0)).toBe(1);
  expect(contactTime(body, { x: 1, z: 1 }, 0, -2)).toBe(1);
  expect(contactTime(body, { x: 1, z: 1 }, 0, 2)).toBe(0);
  expect(contactTime(body, { x: 1, z: 1 }, 0, 0)).toBe(1);
});

test("every turn is continuous, with both directions outside the promenade and the wet edge", () => {
  let clearance = Infinity;
  for (const lane of routes) {
    const a = { x: 0, z: 0 },
      b = { x: 0, z: 0 };
    for (const turn of [lane.span, lane.half, lane.half + lane.span, lane.half * 2]) {
      onWalk(lane, turn - 0.01, a);
      onWalk(lane, turn + 0.01, b);
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(0.02, 5);
    }
    if (lane.place !== "sand") continue;
    for (let s = 0; s < lane.half * 2; s += 0.16) {
      onWalk(lane, s, a);
      if (besidePromenade(a.x, a.z, 1)) throw Error("Route crosses a beach railing");
      clearance = Math.min(clearance, edgeDistance(map.sand[1]!, a.x, a.z));
    }
  }
  expect(clearance).toBeGreaterThan(5);
});

test("a planted foot stays in world space and both knee chains close across the swing", () => {
  const p = new Crowd([{ ...routes[0]!, count: 1 }]).people[0]!;
  const pose = skeleton();
  p.pace = 1.32;
  p.yaw = Math.PI / 2;
  p.z = -510;
  const x0 = -745.8;
  let planted = 0,
    highest = 0;
  for (let i = 0; i <= 100; i++) {
    p.distance = (i / 100) * p.stride;
    p.x = x0 + p.distance;
    gait(pose, p, floorAt(false, p.x, p.z));
    const foot = pose.left;
    if (i === 0) planted = p.x + p.scale * foot.foot;
    if (i < 59) expect(p.x + p.scale * foot.foot).toBeCloseTo(planted, 7);
    for (const leg of [foot, pose.right]) {
      const length = 0.436 * leg.length;
      expect(leg.knee - length * Math.cos(leg.shin)).toBeCloseTo(leg.height, 6);
      expect(leg.bend + length * Math.sin(leg.shin)).toBeCloseTo(leg.foot, 6);
      expect(leg.height - leg.base).toBeGreaterThanOrEqual(0.075);
      expect(leg.thigh).toBeGreaterThanOrEqual(leg.shin);
      highest = Math.max(highest, leg.height - leg.base);
    }
  }
  expect(highest).toBeGreaterThan(0.17);
  p.pace = 0;
  gait(pose, p, floorAt(false, p.x, p.z));
  expect(Math.abs(pose.left.foot) + Math.abs(pose.right.foot)).toBe(0);
});

test("neighbours make room on intersecting paths, including when they meet a wall", () => {
  const lane = routes[0]!;
  const crossing = { ...lane, dx: -lane.dz, dz: lane.dx };
  const g = new Game();
  const crowd = (g.crowd = new Crowd([lane, crossing]));
  const wall = { x: lane.x + lane.dz * 2, z: lane.z - lane.dx * 2, height: 1, w: 1, d: 1 };
  g.obstacles = [wall];
  let closest = 100;
  for (let j = 0; j < 60 * 40; j++) {
    crowd.step(step, g);
    for (const p of crowd.people) {
      if (g.solid(p.x, p.z, 0.275)) throw Error("Walked through the boundary");
      for (const q of crowd.people)
        if (p.id > q.id) closest = Math.min(closest, Math.hypot(p.x - q.x, p.z - q.z));
    }
  }
  expect(closest).toBeGreaterThan(0.54);
  expect(Math.min(...crowd.people.map((p) => p.distance))).toBeGreaterThan(21);
});

// Start from a measured approach, avoiding random choices and test-only
// movement modes. A single walker faces the player in the same lane.
function meet(
  distance: number,
  mode: "foot" | "motorcycle" | "car" | "reverse",
  speed: number,
  tunnel = false,
) {
  const g = new Game();
  const route = routes.find((r) => (r.place === "tunnel") === tunnel)!;
  const crowd = (g.crowd = new Crowd([{ ...route, count: 1 }]));
  const p = crowd.people[0]!;
  p.progress = 32;
  onWalk(route, p.progress, p);
  p.vx = route.dx * p.cruise;
  p.vz = route.dz * p.cruise;
  p.yaw = Math.atan2(route.dx, -route.dz);
  g.driving = mode === "car" || mode === "reverse";
  g.biking = mode === "motorcycle";
  const a = g.subject;
  a.x = p.x + distance * route.dx;
  a.z = p.z + distance * route.dz;
  g.view = a.yaw = p.yaw + (mode === "reverse" ? 0 : Math.PI);
  g.speed = speed;
  return { g, crowd, p, route };
}
test("early warning allows a pass with no impact; a parked coupe leaves room to walk around it", () => {
  for (const parked of [false, true]) {
    const { g, p, crowd, route } = meet(6, parked ? "car" : "foot", parked ? 0 : 4.35);
    let veer = 0,
      notice = 0;
    const x = p.x,
      z = p.z;
    for (let i = 0; i < 720; i++) {
      g.tick(step, 0, parked ? 0 : 1, false, false);
      veer = Math.max(veer, Math.abs((p.x - x) * route.dz - (p.z - z) * route.dx));
      notice = Math.max(notice, p.alert);
    }
    expect(crowd.contacts).toBe(0);
    expect(veer).toBeGreaterThan(parked ? 1.33 : 0.62);
    if (!parked) expect(notice).toBeGreaterThan(0.4);
    expect((p.x - x) * route.dx + (p.z - z) * route.dz).toBeGreaterThan(9);
  }
});

for (const [mode, distance, speed, r, reach] of [
  ["foot", 1.02, 10, 0.34, 0],
  ["motorcycle", 1.73, 39, 0.38, 0.76],
  ["car", 3.25, 23, 1.06, 1.22],
  ["reverse", 3.25, -7.5, 1.06, 1.22],
] as const)
  test(mode + " brakes, the walker recovers and the player can continue", () => {
    const { g, crowd, p } = meet(distance, mode, speed);
    let min = 100,
      slowed = 100,
      flinch = 0;
    const a = g.subject,
      x = a.x,
      z = a.z;
    const s = Math.sin(a.yaw),
      c = Math.cos(a.yaw);
    for (let i = 0; i < 180; i++) {
      g.tick(step, 0, Math.sign(speed), true, false);
      const dx = p.x - a.x,
        dz = p.z - a.z;
      const gap = Math.hypot(dx * c + dz * s, Math.max(0, Math.abs(dx * s - dz * c) - reach));
      min = Math.min(min, gap);
      slowed = Math.min(slowed, Math.abs(g.speed));
      flinch = Math.max(flinch, p.flinch);
    }
    expect(min).toBeGreaterThanOrEqual(personalRadius + r - 1e-6);
    expect(crowd.contacts).toBe(1);
    expect(flinch).toBeGreaterThan(0.38);
    expect(p.flinch).toBe(0);
    expect(slowed).toBeLessThan(Math.abs(speed) * 0.55);
    expect(Math.hypot(a.x - x, a.z - z)).toBeGreaterThan(5);
  });

test("tunnel contact follows the floor; crossing on the road above has no effect", () => {
  const check = (upper: boolean) => {
    const { g, crowd, p } = meet(1.73, "motorcycle", 39, true);
    g.onOverpass = upper;
    expect(g.underground).toBe(!upper);
    expect(floorAt(true, p.x, p.z)).toBeCloseTo(tunnelFloor, 0.5);
    g.tick(step, 0, 1, true, false);
    expect(Math.abs(p.z - tunnelZ(p.x))).toBeLessThan(3.11);
    expect(crowd.contacts).toBe(upper ? 0 : 1);
    expect(p.alert > 0).toBe(!upper);
  };
  check(false);
  check(true);
});

test("walking on a raised deck leaves people on the road below undisturbed", () => {
  const { g, crowd, p } = meet(0.7, "foot", 10);
  const { x, z } = g.player;
  g.bridges = new BridgeDecks();
  g.bridges.flat(
    300926349,
    8,
    [
      [x - 5, z],
      [x + 5, z],
    ],
    g.height + 8,
    "天桥",
  );
  g.restore({ ...g.snapshot(), onOverpass: true, bridgeId: 300926349 });
  expect(g.onBridge).toBe(true);
  expect(g.onFootbridge).toBe(false);
  const control = meet(0.7, "foot", 10);
  for (let i = 0; i < 15; i++) {
    g.tick(step, 0, 1, true, false);
    control.crowd.step(step);
  }
  expect(g.onBridge).toBe(true);
  expect(crowd.contacts).toBe(0);
  expect(p.alert).toBe(0);
  expect(p.x).toBeCloseTo(control.p.x, 6);
  expect(p.z).toBeCloseTo(control.p.z, 6);
});

test("crowd movement and contact are local, outside the player save and camera angle", () => {
  const { g, crowd, p } = meet(1.73, "motorcycle", 39);
  const snapshot = g.snapshot();
  const initial = p.yaw;
  for (let i = 0; i < 15; i++) crowd.step(step, g);
  expect(g.snapshot()).toEqual(snapshot);
  expect(Math.abs(angleDiff(p.yaw, initial))).toBeLessThan(1.3);
  expect(JSON.stringify(snapshot)).not.toContain("crowd");
});

test("getting out leaves room for a first step, without changing teleport results", () => {
  for (const situation of ["post", "occupied", "approach", "clear"]) {
    const g = new Game();
    g.driving = true;
    const { x, z } = g.car;
    g.car.yaw = Math.PI / 2;
    const crowded = situation === "occupied" || situation === "approach";
    if (situation === "post")
      g.obstacles = [{ x: x + 0.98, z: z - 1.85, w: 0.4, d: 0.4, height: 4 }];
    const spot = g.teleportLanding(g.car, g.car.yaw);
    if (crowded) {
      g.crowd = new Crowd([{ ...routes[0]!, count: 1 }]);
      const visitor = g.crowd.people[0]!;
      visitor.x = x + (situation === "approach" ? 1.4 : 0);
      visitor.z = z - 1.85;
      expect(g.teleportLanding(g.car, g.car.yaw)).toEqual(spot);
    }
    expect(g.interact()).toBe("");
    expect(g.player.z).toBeCloseTo(z + (situation === "clear" ? -1.85 : 1.85), 5);
    expect(g.canEnter).toBe(true);
    for (let i = 0; i < 40; i++) g.tick(step, 0, 1, false, false);
    expect(g.player.x - x).toBeGreaterThan(1.5);
  }
});

test("a glancing step at the north gatepost leaves room to pass between a walker and a car", () => {
  const g = new Game();
  // Recorded Danan approach, starting just outside the left-hand door.
  // Keep the gate's actual footprint even if the district isn't loaded.
  g.obstacles = [
    {
      x: -743.8376,
      z: -514.626,
      w: 4.29,
      d: 4.29,
      height: 9.24,
      outline: [
        [-742.4699, -515.2895],
        [-743.3642, -513.1814],
        [-745.2053, -513.9624],
        [-744.311, -516.0706],
      ],
    },
  ];
  const crowd = (g.crowd = new Crowd());
  g.interact();
  for (let i = 0; i < 180; i++) {
    if (g.tick(step, 0, 1, false, false) !== -1) break;
  }
  for (let i = 0; i < 14; i++) g.tick(step, 0, 1, false, false);
  for (let i = 0; i < 40 && g.car.yaw > 1.74; i++) g.tick(step, -1, 1, false, false);
  for (let i = 0; i < 4; i++) g.tick(step, 0, 1, false, false);
  for (let i = 0; i < 200 && g.speed > 0; i++) g.tick(step, 0, 0, false, true);
  const { x, z, yaw } = g.car;
  // Reproduce the old exit independent of the improved door selection.
  g.driving = false;
  g.player = { x: x - 1.85 * Math.cos(yaw), z: z - 1.85 * Math.sin(yaw), yaw };
  g.recenter();
  const start = g.player.x;
  let closest = Infinity;
  for (let i = 0; i < 90; i++) {
    g.tick(step, 0, 1, false, false);
    for (const p of crowd.people)
      closest = Math.min(closest, Math.hypot(g.player.x - p.x, g.player.z - p.z));
    expect(g.solid(g.player.x, g.player.z, 0.34)).toBe(false);
    const along = (g.player.x - x) * Math.sin(yaw) - (g.player.z - z) * Math.cos(yaw);
    const side = (g.player.x - x) * Math.cos(yaw) + (g.player.z - z) * Math.sin(yaw);
    if (Math.abs(along) < 2.55) expect(Math.abs(side)).toBeGreaterThanOrEqual(1.35);
  }
  expect(closest).toBeGreaterThan(0.619);
  expect(crowd.contacts).toBe(1);
  expect(g.player.x - start).toBeGreaterThan(3);
});
