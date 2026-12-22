import { expect, test } from "bun:test";
import { Journey, neutral } from "../src/journey";
import { Navigation } from "../src/navigation";
import { plantings } from "../src/plantings";
import { Land, decode, terrainIndices, across, down } from "../src/land";
import { circuit, origin, places } from "../src/places";
import { distance, ground, local, project, wings, type Point } from "../src/survey";

const land = new Land(
  decode(await Bun.file(new URL("../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const nav = new Navigation(land, plantings(land));
const forward = { ...neutral(), forward: 1 };
function go(j: Journey, target: Point, run = true) {
  let count = 0;
  while (distance(j.eye, target) > 0.45 && count++ < 1200) {
    j.eye.yaw = Math.atan2(target.x - j.eye.x, j.eye.z - target.z);
    j.tick({ ...forward, run });
  }
  if (distance(j.eye, target) > 0.5)
    throw Error("Blocked at " + JSON.stringify([j.eye.x, j.feet, j.eye.z, target]));
}

test("the campus uses a single reversible orthographic survey", () => {
  expect(new Set(wings.map((p) => p.id)).size).toBe(wings.length);
  expect(wings.length).toBeGreaterThanOrEqual(139);
  for (const wing of wings) {
    const h = wing.h + wing.rise;
    const p = project(wing.x, wing.z, h);
    expect(distance(wing, ground(p.u, p.v, h))).toBeLessThan(0.00001);
    for (let i = -5; i <= 5; i++)
      for (let j = -5; j <= 5; j++) {
        const q = local(wing, (wing.w * i) / 10, (wing.d * j) / 10);
        expect(land.ground(q.x, q.z)).toBe(0);
      }
    expect(nav.support(wing.x, wing.z)).toBeNull();
  }
});
test("all arrivals and route goals are unobstructed", () => {
  for (const p of [...places, ...circuit]) {
    expect(nav.nearest(p, 0)?.x, p.name).toBe(p.x);
  }
  expect(nav.support(0, 87)).toBeNull();
  expect(nav.support(-11.68, 149)).toBeNull();
  expect(nav.support(0, 149)).toBe(0);
});
test("run both sides of the pool, climb, finish and restart", () => {
  const j = new Journey(nav);
  j.start();
  for (let i = 0; i < 80; i++) j.tick(neutral());
  expect(j.race?.time).toBe(0);
  const circuitRoute = [
    { x: 0, z: 140 },
    { x: 22, z: 124 },
    { x: 22, z: 48 },
    { x: 1, z: 30 },
    circuit[1],
    { x: 0, z: 32 },
    { x: -23, z: 54 },
    { x: -23, z: 126 },
    { x: 0, z: 140 },
    circuit[3],
  ];
  for (const p of circuitRoute) {
    go(j, p);
    if (p === circuit[1]) expect(j.feet).toBeCloseTo(3.06);
  }
  expect(j.race).toBeUndefined();
  expect(j.best).toBeGreaterThan(31);
  expect(j.stamps.has("library")).toBe(true);
  j.start();
  expect(j.race?.index).toBe(0);
  j.ride();
  expect(j.race).toBeUndefined();
  expect(j.mode).toBe("bike");
});
test("colliders allow lateral escape and a covered passage", () => {
  const j = new Journey(nav);
  for (let i = 0; i < 1500; i++) j.tick(forward);
  expect(j.eye.z).toBeCloseTo(120.3, 0);
  expect(j.stamps.has("gate")).toBe(true);
  j.moveTo({ x: 43, z: 10 });
  go(j, { x: 43, z: -20 }, false);
  go(j, { x: 43, z: 11 }, false);
});
test("flight, gradual landing, local saves and malformed data", () => {
  const j = new Journey(nav);
  j.ride();
  j.fly();
  for (let i = 0; i < 200; i++) j.tick(neutral());
  expect(j.feet).toBeGreaterThan(15);
  expect(j.mode).toBe("fly");
  const restored = new Journey(nav);
  expect(restored.restore(j.serialize())).toBe(true);
  expect(restored.feet).toBe(0);
  expect(distance(restored.eye, origin)).toBe(0);
  j.fly();
  for (let i = 0; i < 300; i++) j.tick(neutral());
  expect(j.mode).toBe("walk");
  expect(j.feet).toBe(0);
  expect(j.restore("null")).toBe(false);
  expect(j.restore(JSON.stringify({ v: 1, x: 0, z: 88, y: 0, pitch: 0, yaw: 0 }))).toBe(false);
  expect(j.restore("{}")).toBe(false);
});

test("every arrival has a connected pedestrian exit", () => {
  for (const place of places) {
    const start = nav.nearest(place, 0)!;
    expect(start, place.name).toBeTruthy();
    const queue = [start];
    const seen = new Set<string>();
    let span = 0;
    for (let i = 0; i < queue.length && span < 17; i++) {
      const from = queue[i]!;
      for (const [dx, dz] of [
        [-1, 0],
        [1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const x = from.x + dx,
          z = from.z + dz;
        const id = Math.round(x * 10) + "," + Math.round(z * 10);
        if (seen.has(id)) continue;
        const half = nav.support(x - dx / 2, z - dz / 2, from.y);
        if (half === null) continue;
        const y = nav.support(x, z, half);
        if (y === null) continue;
        seen.add(id);
        queue.push({ x, y, z });
        span = Math.max(span, Math.hypot(place.x - x, place.z - z));
      }
    }
    expect(span, place.name).toBeGreaterThanOrEqual(17);
  }
});

test("arrival views keep nearby trunks out of the centre of the frame", () => {
  for (const seed of [517, 2931]) {
    const trees = plantings(land, seed).filter(
      (tree) => tree.height > 3 && tree.species !== "topiary",
    );
    for (const p of places) {
      const dx = Math.sin(p.yaw),
        dz = -Math.cos(p.yaw);
      for (const t of trees) {
        const x = t.x - p.x,
          z = t.z - p.z;
        if (Math.abs(x) > 18 || Math.abs(z) > 18) continue;
        const depth = x * dx + z * dz;
        if (depth < 0 || depth > 15) continue;
        expect(Math.abs(x * dz - z * dx), p.name + " faces " + t.species).toBeGreaterThan(
          0.5 + depth * 0.075,
        );
      }
    }
  }
});

test("flat terrain fans cover the complete grid and keep every sloped cell intact", () => {
  const index = terrainIndices(land.heights),
    stride = across + 1;
  expect(index.length).toBeLessThan(across * down * 6);
  let area = 0,
    flipped = 0,
    distorted = 0;
  for (let k = 0; k < index.length; k += 3) {
    const a = index[k]!,
      b = index[k + 1]!,
      c = index[k + 2]!;
    const ax = a % stride,
      az = Math.floor(a / stride);
    const bx = b % stride,
      bz = Math.floor(b / stride),
      cx = c % stride,
      cz = Math.floor(c / stride);
    const signed = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    if (signed <= 0) flipped++;
    if (signed !== 1 && (land.heights[a] || land.heights[b] || land.heights[c])) distorted++;
    area += signed;
  }
  expect(flipped).toBe(0);
  expect(distorted).toBe(0);
  expect(area).toBe(across * down * 2);
});

test("goals, nets and swimming lanes share the playfield coordinates", () => {
  expect(nav.support(774, -219)).toBe(0);
  expect(nav.support(776, -219)).toBeNull();
  expect(nav.support(774, -215.34)).toBeNull();
  expect(nav.canFly(774, -219, 2.2)).toBe(false);
  expect(nav.canFly(774, -219, 3.5)).toBe(true);
  expect(nav.support(750, -41)).toBeNull();
  expect(nav.support(735, -12)).toBeNull();
  expect(nav.support(401, -278.5)).toBeNull();
  expect(nav.support(401, -271)).toBe(0);
  expect(nav.support(384.35, -42.36)).toBeNull();
});

test("arrival lens, bike and stair constraints survive a return", () => {
  for (const p of places) {
    const player = new Journey(nav);
    expect(player.moveTo(p)).toBe(true);
    const saved = new Journey(nav);
    expect(saved.restore(player.serialize())).toBe(true);
    expect(saved.eye.fov, p.id).toBe(player.eye.fov);
    expect(saved.eye.y).toBe(player.eye.y);
    expect(saved.eye.pitch).toBe(player.eye.pitch);
    const mounted = new Journey(nav);
    expect(
      mounted.restore(JSON.stringify({ ...JSON.parse(player.serialize()), mode: "bike" })),
    ).toBe(true);
    if (p.id === "library") expect(mounted.mode).toBe("walk");
    else expect(mounted.eye.fov, p.id).toBe(65);
  }
});

test("flight clears the raised roof ridges and the trellises", () => {
  expect(nav.canFly(0, -10.05, 52.7)).toBe(false);
  expect(nav.canFly(0, -10.05, 53.1)).toBe(true);
  for (const side of [-1, 1]) {
    expect(nav.canFly(11.68 * side, 149, 14.7)).toBe(false);
    expect(nav.canFly(11.68 * side, 149, 15.1)).toBe(true);
  }
});

test("bicycle steering pivots, braking reverses wheel motion and rider saves keep their eye height", () => {
  const j = new Journey(nav);
  j.ride();
  const turn = { ...neutral(), right: 1 };
  for (let k = 0; k < 45; k++) j.tick(turn);
  expect(j.eye.yaw).toBeGreaterThan(0.85);
  expect(distance(j.eye, origin)).toBeCloseTo(0, 5);
  expect(j.wheelAngle).toBe(0);
  j.look(0, 0.21);
  const pitch = j.eye.pitch;
  j.tick(forward);
  expect(j.wheelAngle).toBeLessThan(0);
  expect(j.eye.pitch).toBe(pitch);
  for (let k = 0; k < 55; k++) j.tick(forward);
  expect(j.speed).toBeGreaterThan(10);
  const saved = new Journey(nav);
  expect(saved.restore(j.serialize())).toBe(true);
  expect(saved.mode).toBe("bike");
  expect(saved.eye.y).toBeCloseTo(j.eye.y, 3);
  const brake = { ...neutral(), forward: -1 };
  for (let k = 0; k < 65; k++) j.tick(brake);
  expect(j.speed).toBeLessThan(4.86);
  const x = j.eye.x;
  j.tick(brake);
  expect(j.eye.x).toBeLessThan(x);
});

test("idle rendering can sleep after walking, steering, coasting, takeoff and landing", () => {
  const j = new Journey(nav);
  const settle = () => {
    for (let i = 0; i < 360 && j.inMotion; i++) j.tick(neutral());
    expect(j.inMotion).toBe(false);
    const old = { ...j.eye };
    j.tick(neutral());
    for (const key of ["x", "y", "z", "pitch", "yaw", "fov"] as const)
      expect(Math.abs(j.eye[key] - old[key])).toBeLessThan(0.002);
  };
  expect(j.inMotion).toBe(false);
  for (let i = 0; i < 25; i++) j.tick({ ...forward, run: true });
  expect(j.inMotion).toBe(true);
  settle();
  j.ride();
  expect(j.inMotion).toBe(true);
  for (let i = 0; i < 46; i++) j.tick({ ...forward, right: 0.33 });
  settle();
  j.fly();
  expect(j.inMotion).toBe(true);
  settle();
  expect(j.mode).toBe("fly");
  expect(j.feet).toBeGreaterThan(10);
  j.fly();
  expect(j.inMotion).toBe(true);
  settle();
  expect(j.mode).toBe("walk");
});
