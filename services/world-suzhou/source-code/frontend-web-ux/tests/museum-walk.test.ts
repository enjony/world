import { afterAll, beforeAll, expect, test } from "bun:test";
import * as T from "three";
import { needsMuseum, onApproach } from "../src/districts";
import { avenueWalk } from "../src/dongbei-plan";
import {
  dongbei,
  entryWay,
  findPlace,
  local,
  localName,
  museumGate,
  poseOf,
  type Point,
} from "../src/geography";
import { museum } from "../src/museum";
import {
  courtLights,
  gardenPines,
  museumPoint as at,
  streetLights,
  streetPots,
} from "../src/museum-plan";
import { paths } from "../src/park";
import { clear, floor } from "../src/park-plan";
import { land } from "../src/terrain";
import {
  aim,
  grade,
  move,
  radius,
  registerAvenue,
  registerGarden,
  registerMuseum,
  walkable,
} from "../src/walking";

const start = findPlace("museum")!;
const material = new T.MeshBasicMaterial({ side: T.DoubleSide });
let building: T.Group;
let terrain: ReturnType<typeof land>;
beforeAll(() => {
  registerAvenue(avenueWalk);
  const exhibit = museum(material, material);
  building = exhibit.root;
  terrain = land(exhibit.survey, material);
  registerGarden({ clear, floor });
});
afterAll(() => {
  registerMuseum(() => undefined);
  building.traverse((o) => {
    if (o instanceof T.Mesh) o.geometry.dispose();
  });
  terrain.landMesh.geometry.dispose();
  terrain.waterMesh.geometry.dispose();
  if (!Array.isArray(terrain.waterMesh.material)) terrain.waterMesh.material.dispose();
  material.dispose();
});

function trip(line: Point[]) {
  const [x, z] = line[0]!,
    p = { x, z, yaw: 0, pitch: 0 };
  expect(walkable(x, z)).toBe(true);
  for (const target of [...line.slice(1), ...line.slice(0, -1).reverse()]) {
    p.yaw = aim(p, target);
    move(p, 1, 0, Math.hypot(target[0] - p.x, target[1] - p.z));
    if (Math.hypot(target[0] - p.x, target[1] - p.z) > 0.00001)
      throw Error("Blocked toward " + target + " at " + [p.x, p.z]);
  }
}

test("the museum landing leads straight through the gate to the hall canopy and back", () => {
  const p = poseOf(start);
  expect(onApproach(p) && needsMuseum(p) && walkable(p.x, p.z)).toBe(true);
  for (const dir of [1, -1]) {
    for (let i = 0; i < 480; i++) move(p, dir, 0, 0.08);
    const distance = dir === 1 ? 38.4 : 0;
    expect(p.x).toBeCloseTo(start.x + Math.sin(start.yaw) * distance, 5);
    expect(p.z).toBeCloseTo(start.z - Math.cos(start.yaw) * distance, 5);
    if (dir === 1) expect(local(p.x, p.z, museumGate, museumGate.angle)[1]).toBeLessThan(-20);
  }
  expect(walkable(...at(0, -23))).toBe(false);
});

test("both street approaches, the museum frontage and the neighboring garden connect on foot", () => {
  const turn = at(0, 13.06);
  const middle = dongbei.filter(([x]) => x > turn[0] && x < entryWay[0]![0]);
  const garden = paths.find(([id]) => id === 508112916)![2];
  trip([...dongbei.filter(([x]) => x < turn[0]), turn, at(0, -21)]);
  trip([at(0, -21), turn, ...middle, ...entryWay, garden[0]!]);
  trip([at(-54, 6.85), at(50.4, 6.85)]);
  for (const s of [-1, 1]) {
    trip([at(3.5 * s, 17), at(3.5 * s, -15)]);
    const [x, z] = at(13.7 * s, -27.6);
    trip([at(0, -11), at(13.7 * s, -11), [x, z]]);
    expect(localName({ x, z, yaw: 0, pitch: 0 }).name).toBe(start.name);
  }
});

test("walking height matches the actual landing, both thresholds and courtyard paving", () => {
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 1);
  const path: Point[] = [
    [start.x, start.z],
    ...[7, 5.01, 4.326, 0, -4.326, -6, -10, -16.5, -21].map((v) => at(0, v)),
  ];
  for (const [x, z] of path) {
    ray.ray.origin.set(x, 0.66, z);
    const hit = ray.intersectObjects([terrain.landMesh, building], true)[0]!;
    expect(grade(x, z)).toBeCloseTo(hit.point.y, 3);
  }
});

test("street lamp bases block the full walker radius even where Dongbei overlaps the pavement", () => {
  const toward = new T.Vector3(Math.sin(museumGate.angle), 0, -Math.cos(museumGate.angle));
  const ray = new T.Raycaster(new T.Vector3(), toward, 0, 1.6);
  for (const u of streetLights) {
    const [x, z] = at(u, 7.4);
    // The octagonal foot projects farther than the thin lamp shaft.
    ray.ray.origin.set(x, 0.09, z);
    const foot = ray.intersectObject(building, true)[0]!;
    ray.ray.origin.set(x, 1.4, z);
    const shaft = ray.intersectObject(building, true)[0]!;
    expect(foot.distance).toBeLessThan(shaft.distance);
    expect(walkable(foot.point.x, foot.point.z)).toBe(false);
    // The outside 1 cm of the easternmost clearance circle lies on the
    // otherwise open road. Probe just inside and just beyond that circle.
    expect(walkable(...at(u, 6.19 + radius + 0.14))).toBe(false);
    expect(walkable(...at(u, 6.19 + radius + 0.16))).toBe(true);
  }
  const east = streetLights.at(-1)!;
  trip([at(east - 1.4, 6.62), at(east + 1.4, 6.62)]);
  const [x, z] = at(east, 6.62);
  const down = new T.Raycaster(new T.Vector3(x, 0.45, z), new T.Vector3(0, -1, 0), 0, 1);
  const road = down.intersectObject(terrain.landMesh, false)[0]!;
  expect(grade(x, z)).toBeCloseTo(road.point.y, 3);
});

test("the physical gate, light plinth corners and rear plinth stop the full player radius", () => {
  // Cast at ankle height to catch projecting stone bases and the gate trim.
  function clearance([x, z]: Point, [u, v]: Point) {
    const direction = new T.Vector3(u - x, 0, v - z).normalize();
    const ray = new T.Raycaster(new T.Vector3(x, 0.26, z), direction, 0, Math.hypot(u - x, v - z));
    const { point } = ray.intersectObject(building, true)[0]!;
    const open = (d: number) => walkable(point.x - d * direction.x, point.z - d * direction.z);
    expect(open(radius - 0.02)).toBe(false);
    expect(open(radius + 0.06)).toBe(true);
  }
  for (const s of [-1, 1]) {
    clearance(at(0, 0), at(s * 4.3, 0));
    clearance(at(s * 13.7, -26), at(s * 13.7, -28.4));
  }
  for (const [u, v] of courtLights) clearance(at(u - 0.75, v - 0.75), at(u, v));
  for (const u of streetPots) expect(walkable(...at(u, 5.46))).toBe(false);
  for (const q of gardenPines) expect(walkable(...at(...q))).toBe(false);
});
