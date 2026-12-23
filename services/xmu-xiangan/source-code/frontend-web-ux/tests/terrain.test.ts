import { gradeCampus } from "../terrain";
import { elevation } from "../elevation";
import { collegeRoads } from "../terrain";
import { extendCampus } from "../extension";
import { MeshStandardMaterial } from "three";
import sites from "../sites.json";

import { expect, test } from "bun:test";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { surface } from "../play";
const data = await Bun.file(new URL("../../../models/campus.glb", import.meta.url)).arrayBuffer();
const { scene } = await new GLTFLoader().parseAsync(data, "");
gradeCampus(scene);
scene.updateMatrixWorld(true);
const sample = surface(scene);
const height = (x: number, y: number) => sample((x - 500) / 2, (y - 800) / 2);
test("continuous ground from the south gate to the school", () => {
  const path = [
    [400, 1500],
    [400, 1420],
    [369, 1120],
    [447, 1100],
    [450, 790],
    [600, 790],
    [600, 521],
    [625, 404],
    [270, 404],
    [270, 365],
  ];
  let last = height(400, 1500)!;
  for (let i = 1; i < path.length; i++) {
    const [x, y] = path[i - 1],
      [a, b] = path[i];
    const steps = Math.ceil(Math.hypot(a - x, b - y));
    for (let j = 0; j <= steps; j++) {
      const u = x + ((a - x) * j) / steps,
        v = y + ((b - y) * j) / steps;
      const h = height(u, v);
      if (h == null || Math.abs(h - last) > 1.1)
        throw Error("Blocked at " + [u, v, h, last].join(","));
      last = h;
    }
  }
});

test("graded heights and foundation fit", () => {
  let lo = Infinity,
    hi = -Infinity,
    maxSlope = 0;
  for (let x = -1230; x <= 805; x += 5)
    for (let z = -1280; z <= 510; z += 5) {
      const h = elevation(x, z);
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
      maxSlope = Math.max(
        maxSlope,
        Math.abs(h - elevation(x + 5, z)) / 5,
        Math.abs(h - elevation(x, z + 5)) / 5,
      );
    }
  expect(maxSlope).toBeLessThan(0.55);
  const errors = [];
  for (const { kind, name, x, z, w, d } of sites) {
    if (!["academic", "hall"].includes(kind)) continue;
    let dev = 0;
    for (const i of [-1, 0, 1])
      for (const j of [-1, 0, 1])
        dev = Math.max(
          dev,
          Math.abs(elevation(x + (i * w) / 2, z + (j * d) / 2) - elevation(x, z)),
        );
    if (dev > 0.25) errors.push([name, dev.toFixed(2)]);
  }

  expect(elevation(-1100, -1150)).toBeCloseTo(40, -1);
  expect(elevation(-690, -1110)).toBeGreaterThan(elevation(-50, 350) + 30);
  expect(elevation(102, -581)).toBe(17);
  expect(elevation(-100, -95)).toBe(15);
  expect(errors).toHaveLength(0);
  expect(hi - lo).toBeGreaterThan(35);
  expect(sample(-100, -95)).toBeNull();
});
import { stadium } from "../stadium";
import { Raycaster, Vector3, Mesh } from "three";
import { courts } from "../courts";
import { linJican } from "../lin-jican";
import { bankTrees, eastBank, lakeside, shoreRoute } from "../lakeside";
test("XA13 west entry and continuous pitch at the relocated stadium", async () => {
  const { scene: copy } = await new GLTFLoader().parseAsync(data.slice(0), "");
  linJican(copy);
  eastBank(copy);
  const rim = (copy.getObjectByName("XA03_Lake001") as Mesh).geometry;
  const points = rim.attributes.position;
  expect(rim.index!.count).toBe(points.count * 3);
  for (let i = 0; i < points.count; i += 2) {
    const a = new Vector3().fromBufferAttribute(points, i);
    const b = new Vector3().fromBufferAttribute(points, i + 1);
    expect(a.distanceTo(b)).toBeGreaterThanOrEqual(2.999);
    expect(rim.attributes.normal.getY(i)).toBeGreaterThan(0.99);
    const previous = (i + points.count - 2) % points.count;
    const triangles = Array.from(rim.index!.array.slice(previous * 3, previous * 3 + 6));
    expect(triangles).toContain(i);
    expect(triangles).toContain(i + 1);
  }
  gradeCampus(copy);
  stadium(copy);
  courts(copy);
  lakeside(copy);
  const ground = surface(copy);
  expect(ground(300, -335)).toBeNull();
  const path = surface(copy.getObjectByName("LakesidePromenade"));
  const lake = copy.getObjectByName("XA03_Lake")!;
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  const dry = (x: number, z: number) => {
    ray.ray.origin.set(x, 140, z);
    expect(ray.intersectObject(lake)).toHaveLength(0);
  };
  const trees = bankTrees();
  expect(trees.length).toBeGreaterThan(50);
  for (const [x, z] of trees) {
    dry(x, z);
    expect(path(x, z)).toBeNull();
    expect(ground(x, z)).not.toBeNull();
  }
  const walk = (copy.getObjectByName("LakesidePromenade") as Mesh).geometry.attributes.position;
  for (let i = 0; i < walk.count; i += 2) {
    const x = (walk.getX(i) + walk.getX(i + 1)) / 2,
      z = (walk.getZ(i) + walk.getZ(i + 1)) / 2;
    dry(x, z);
    const h = ground(x, z);
    expect(h).not.toBeNull();
    expect(Math.abs(h! - elevation(x, z)), String([x, z])).toBeLessThan(1.1);
  }
  for (const [x, z] of shoreRoute) {
    expect(path(x, z)).not.toBeNull();
    expect(ground(x, z)).not.toBeNull();
  }
  const base = elevation(358, -311);
  expect(ground(358, -261)! - base).toBeCloseTo(0.38);
  expect(ground(352, -261)! - base).toBeGreaterThan(5);
  for (const x of [344, 372])
    for (const z of [-347, -311]) expect(ground(x, z)! - base).toBeGreaterThan(17);
  for (const name of ["XA05_East_roads", "XA05_East_roads001", "XA05_East_roads002"]) {
    const road = surface(copy.getObjectByName(name));
    for (let z = -360; z <= -263; z += 2)
      for (let x = 340; x <= 376; x += 3) expect(road(x, z)).toBeNull();
  }
  const paving = surface(copy.getObjectByName("XA13_WestWalk"));
  for (const z of [-296, -290, -284]) {
    let last = ground(415, z)!;
    for (let x = 415; x < 608; x += 0.5) {
      expect(paving(x, z)! - elevation(x, z)).toBeCloseTo(0.35, 1);
      const current = ground(x, z)!;
      expect(Math.abs(current - last)).toBeLessThan(1.1);
      last = current;
    }
  }
  for (const x of [479, 496.5, 514, 531.5, 549])
    for (let z = -301; z < -264; z += 0.5)
      expect(paving(x, z)! - elevation(x, z)).toBeCloseTo(0.35, 1);
  let previous = ground(590, -290)!;
  for (let x = 591; x < 705; x++) {
    const y = ground(x, -290);
    expect(y).not.toBeNull();
    expect(Math.abs(y! - previous)).toBeLessThan(1.1);
    previous = y!;
  }
  expect(ground(725, -290)!).toBeGreaterThan(elevation(725, -290) + 8);
}, 30000);

import { trails } from "../hill";
import { library } from "../library";
import { Raycaster, Scene, Vector3 } from "three";
test("south plaza rises in two flights and reaches the library entrance", async () => {
  const { scene: campus } = await new GLTFLoader().parseAsync(data.slice(0), "");
  gradeCampus(campus);
  const bay = await Bun.file(
    new URL("../../../models/library-bay.glb", import.meta.url),
  ).arrayBuffer();
  await library(campus, new Scene(), Buffer.from(bay).toString("base64"));
  extendCampus(campus, () => new MeshStandardMaterial());
  const walk = surface(campus);
  const lane = surface(campus.getObjectByName("CollegeRoads001")!);
  const crossings = campus.getObjectByName("CollegeCrossings")!;
  expect(crossings.userData.visualProxy).toBe(true);
  const footways = surface(campus.getObjectByName("CollegeFootways")!);
  for (const [x, z, angle, distance] of [
    [-67, 147, 0, 11],
    [-174.69, 181.58, 0.36, 17.2],
    [-262.51, 231.67, 0.43, 11.38],
    [27.23, 77.6, -Math.PI / 2 - 0.105, 26.8],
    [132.25, 86.28, -Math.PI / 2 - 0.105, 10.5],
    [62.29, 145.65, -0.105, 16.6],
    [170.29, 154.65, -0.105, 15.6],
  ]) {
    const dx = Math.sin(angle),
      dz = Math.cos(angle);
    for (let i = -5; i <= 5; i++) {
      const a = x + distance * dx + i * 0.84 * dx;
      const b = z + distance * dz + i * 0.84 * dz;
      expect(lane(a, b), [a, b].join(",")).not.toBeNull();
    }
    const ray = new Raycaster(
      new Vector3(x + distance * dx, 100, z + distance * dz),
      new Vector3(0, -1, 0),
    );
    expect(ray.intersectObject(crossings).length).toBeGreaterThan(0);
    let previous: number | undefined;
    for (let t = 0.5; t < distance + 6; t += 0.25) {
      const a = x + t * dx,
        b = z + t * dz;
      if (t < distance - 5.2) expect(footways(a, b)).not.toBeNull();
      const height = walk(a, b)!;
      expect(height).not.toBeNull();
      if (previous !== undefined)
        expect(Math.abs(height - previous), [a, b, height, previous].join(",")).toBeLessThan(0.45);
      previous = height;
    }
  }
  // Follow the west approach past building 5 and turn onto the existing avenue.
  const west = surface(campus.getObjectByName("Ground737978")!);
  for (const side of [-3, 0, 3]) {
    expect(west(-394, 278 + side)).not.toBeNull();
    let last = walk(-395, 278 + side)!;
    for (let x = -394.75; x <= -340; x += 0.25) {
      const h = walk(x, 278 + side + Math.min(4, ((x + 394) * 4) / 49))!;
      expect(h, String(x)).not.toBeNull();
      expect(Math.abs(h - last), [x, side, last, h].join(",")).toBeLessThan(0.32);
      last = h;
    }
  }
  for (const path of collegeRoads)
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1],
        [u, v] = path[i],
        length = Math.hypot(u - x, v - z);
      for (let j = 0; j <= length; j += 0.5)
        for (const offset of [-4, 0, 4]) {
          const a = x + ((u - x) * j - (v - z) * offset) / length;
          const b = z + ((v - z) * j + (u - x) * offset) / length;
          expect(lane(a, b)).not.toBeNull();
          expect(walk(a, b)! - elevation(a, b), [a, b].join(",")).toBeLessThan(1.1);
        }
    }
  expect(elevation(-67, 89) - elevation(-50, 310)).toBeCloseTo(3.2);
  for (const x of [-80, -67, -54]) {
    for (const start of [195, 180]) {
      let last = walk(x, start + 0.5)!;
      for (let i = 0; i < 10; i++) {
        const current = walk(x, start - i - 0.5)!;
        expect(current - last).toBeGreaterThan(0.12);
        expect(current - last).toBeLessThan(0.23);
        last = current;
      }
    }
  }
  let last = walk(-50, 300)!;
  for (let z = 300; z >= 140; z -= 0.25) {
    const x = z >= 195 ? -67 + ((z - 195) * 17) / 105 : -67;
    const h = walk(x, z);
    expect(h).not.toBeNull();
    expect(Math.abs(h! - last), String([x, z, h, last])).toBeLessThan(0.65);
    last = h!;
  }
  expect(last).toBeCloseTo(16.24);
}, 30000);

test("southwest ridge rises above both flanks with continuous trail surfaces", () => {
  const hill = surface(scene.getObjectByName("SouthwestTrails")!);
  for (const z of [65, 155, 200]) {
    const crest = elevation(-920, z);
    expect(crest).toBeGreaterThan(elevation(-1095, z) + 12);
    expect(crest).toBeGreaterThan(elevation(-790, z) + 12);
  }
  for (const path of trails)
    for (const p of path.slice(1, -1)) {
      const h = hill(p.x, p.z);
      expect(h).not.toBeNull();
      expect(h! - elevation(p.x, p.z)).toBeCloseTo(0.19, 1);
    }
});
