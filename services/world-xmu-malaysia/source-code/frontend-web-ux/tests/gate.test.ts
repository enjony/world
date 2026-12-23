import { expect, test } from "bun:test";
import * as T from "three";
import { canFollow } from "../src/footpath";
import { gatehouses } from "../src/gatehouses";
import { Model, readComponents } from "../src/kit";
import { navigation } from "../src/navigation";
import { apron, crossing, kerbReturns, medianEnds, nose } from "../src/perimeter";
import { plantSchedule } from "../src/planting";
import { checkpoint, gate, local, nameStone, rise, type Point } from "../src/survey";

const plan = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();
const nav = navigation(plantSchedule(plan).obstacles);
const parts = await readComponents(
  await Bun.file(new URL("../src/assets/architecture.glb", import.meta.url)).arrayBuffer(),
);
const model = new Model();
gatehouses(model);
const { root } = model.build(parts, new T.MeshBasicMaterial({ side: T.FrontSide }));

function across(x: number, z: number, h: number, length: number) {
  const origin = new T.Vector3(x, h - rise, z);
  return new T.Raycaster(
    origin,
    new T.Vector3(0, 0, Math.sign(length)),
    0,
    Math.abs(length),
  ).intersectObject(root, true)[0];
}

test("the pavilion roofs rest on four pillars per face, above an open transom", () => {
  for (const s of [-1, 1]) {
    const x = s * checkpoint.house;
    for (const sign of [-1, 1]) {
      const from = gate.z + 4 * sign;
      for (const dx of [-4.08, -1.36, 1.36, 4.08]) {
        for (const h of [0.31, 2.2, 3.87]) expect(across(x + dx, from, h, -2 * sign)).toBeDefined();
      }
      expect(across(x, from, 3.55, -8 * sign)).toBeUndefined();
      expect(across(x, from, 2.34, -4 * sign)).toBeDefined();
      expect(across(x, from, 4.06, -4 * sign)).toBeDefined();
    }
    expect(nav.air(x, gate.z, 4.5 - rise)).toBe(false);
    expect(nav.air(x, gate.z, 4.8 - rise)).toBe(true);
    expect(nav.landing(x, gate.z, 12)).toBe(false);
  }
});

test("the inspection slot is open at eye height but its base still blocks a landing", () => {
  for (const s of [-1, 1]) {
    const x = s * checkpoint.port + 0.25;
    expect(across(x, gate.z - 2, 1.69, 4)).toBeUndefined();
    expect(across(x, gate.z - 2, 0.64, 4)).toBeDefined();
    expect(nav.landing(x, gate.z, 8)).toBe(false);
  }
});

function curb({ x, z }: Point) {
  const ray = new T.Raycaster(new T.Vector3(x, 0.31 - rise, z), new T.Vector3(0, -1, 0), 0, 0.31);
  return ray.intersectObject(root, true)[0]?.point.y;
}

test("the raised kerbs follow both splayed returns and the rounded median caps", () => {
  for (const line of [nose, ...kerbReturns, ...medianEnds.map((end) => end.line)]) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1]!,
        b = line[i]!;
      const h = curb({ x: (a.x + b.x) * 0.5, z: (a.z + b.z) * 0.5 });
      expect(h).toBeDefined();
      expect(h! + rise).toBeGreaterThan(0.02);
      expect(h! + rise).toBeLessThan(0.14);
    }
  }
  // Across the full zebra no kerb projects through the stripes or the landing.
  for (const x of [6, 7.54, 9.08])
    for (let z = -14.2; z < 11; z += 0.2) {
      expect(curb(local(crossing, x, z))).toBeUndefined();
    }
});

test("walkers and cyclists can pass each side of the stone and reach the open gate", () => {
  for (const s of [-1, 1]) {
    const line = [
      local(crossing, s * 7.54, -4.6),
      { x: s * 6.65, z: apron.end },
      { x: s * 6.65, z: nameStone.z },
      { x: s * 5.08, z: 127.1 },
      { x: s * 4.31, z: 125.95 },
      { x: s * 4.31, z: gate.z - 5 },
    ];
    for (const margin of [0.34, 0.46])
      for (let i = 1; i < line.length; i++) {
        expect(canFollow(nav, line[i - 1]!, line[i]!, margin)).toBe(true);
        expect(canFollow(nav, line[i]!, line[i - 1]!, margin)).toBe(true);
      }
  }
});

test("the steel door return stands proud of the adjacent stone on every corner", () => {
  // A flush jamb used to occupy the exact same plane as the room wall,
  // alternating between pale stone and dark steel during a slow turn.
  for (const s of [-1, 1])
    for (const face of [-1, 1]) {
      const from = new T.Vector3(s * (checkpoint.house - 2), 0.36 - rise, gate.z + face * 1.785);
      const ray = new T.Raycaster(from, new T.Vector3(s, 0, 0), 0, 0.7);
      const hits = ray.intersectObject(root, true);
      expect(hits.length).toBeGreaterThanOrEqual(2);
      expect(hits[1]!.distance - hits[0]!.distance).toBeGreaterThan(0.02);
    }
});
