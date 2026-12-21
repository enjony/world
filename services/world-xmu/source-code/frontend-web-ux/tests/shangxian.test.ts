import { expect, test } from "bun:test";
import * as T from "three";
import { Campus } from "../src/pages/home/campus";
import { fieldLevel } from "../src/pages/home/heightmap";
import { terrainHeight } from "../src/pages/home/relief";
import { roofMap } from "../src/pages/home/blender-buildings";
import { Game } from "../src/pages/home/game";
import { southHall } from "../src/pages/home/jiannan";
import { hall, standPoint, standFrame, stand, porchSteps } from "../src/pages/home/shangxian";

// Sample the actual surfaces emitted to Blender, without a browser or an export.
function build() {
  const scene = new T.Scene();
  const game = new Game();
  const campus = new Campus(scene, game);
  const surfaces: T.Mesh[] = [];
  const material = new T.MeshBasicMaterial();
  scene.userData.recordLot = (
    _lot: string,
    _finish: string,
    geometry: T.BufferGeometry,
    obj: T.Object3D,
  ) => {
    const mesh = new T.Mesh(geometry, material);
    obj.updateMatrix();
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(obj.matrix);
    mesh.updateMatrixWorld(true);
    surfaces.push(mesh);
  };
  campus.lot = "OSM 560033573";
  campus.sign = () => {};
  southHall(campus);
  expect(campus.base).toBeUndefined();
  expect(campus.lot).toBe("OSM 560033573");
  campus.place(hall.x, hall.z, hall.yaw);
  const ray = new T.Raycaster();
  ray.ray.direction.set(0, -1, 0);
  function sample(across: number, along: number, expected: number) {
    const at = standPoint(across, along);
    Object.assign(game.player, at);
    expect(game.height - fieldLevel).toBeCloseTo(expected, 6);
    ray.ray.origin.set(at.x, fieldLevel + 9.4, at.z);
    const hit = ray.intersectObjects(surfaces, false)[0];
    expect(hit ? hit.point.y - fieldLevel : 0).toBeCloseTo(expected, 4);
    if (hit) expect(Math.abs(hit.point.y - game.height)).toBeLessThan(0.04);
    return game.solid(at.x, at.z, 0.34);
  }
  return { sample, surfaces };
}

test("both wing stairs and both centre routes rise by 50 modeled steps to Jiannan", () => {
  const { sample } = build();
  for (const x of [-117, -4, 4, 125]) {
    expect(sample(x, 28.85, 0)).toBe(false);
    let z = 27.85;
    for (let i = 1; i <= 50; i++) {
      const depth = i === 16 || i === 34 ? 1.2 : 0.4;
      for (const offset of [0.06, depth - 0.06]) {
        expect(sample(x, z - offset, i * 0.1584)).toBe(false);
      }
      z -= depth;
    }
    expect(z).toBeCloseTo(6.25, 6);
    expect(sample(x, 4.75, 7.92)).toBe(false);
  }
});

test("the 25 seating rows wrap the field, above the level track", () => {
  const { sample } = build();
  for (const x of [-144, -93, -15, 29, 108, 167]) {
    let z = 27.85;
    for (let i = 1; i <= 25; i++) {
      const depth = i === 8 || i === 17 ? 1.6 : 0.8;
      for (const offset of [0.06, depth - 0.06]) sample(x, z - offset, i * 0.3168);
      z -= depth;
    }
    expect(z).toBeCloseTo(6.25, 6);
  }
});

test("the concourse meets the upper street and both wings settle into the bank", () => {
  const g = new Game();
  for (let s = -188; s <= 207; s += 0.5) {
    const at = standPoint(s, 0.01);
    const rear = standPoint(s, -0.01);
    const frame = standFrame(at.x, at.z)!;
    expect(frame.station).toBeCloseTo(s, 5);
    expect(frame.depth).toBeCloseTo(0.01, 5);
    g.player.x = at.x;
    g.player.z = at.z;
    const ground = terrainHeight(rear.x, rear.z);
    if (Math.abs(s) > porchSteps[0]!.width / 2)
      expect(Math.abs(g.height - ground)).toBeLessThan(0.025);
    if (Math.abs(s) > 10 && s >= -150 && s <= 181)
      expect(ground).toBeCloseTo(fieldLevel + stand.top, 2);
  }
  for (const depth of [1, 4, 7, 13, 21, 27]) {
    for (const edge of [-188, 207]) {
      const a = standPoint(edge - 0.05, depth),
        b = standPoint(edge + 0.05, depth);
      Object.assign(g.player, a);
      const before = g.height;
      Object.assign(g.player, b);
      expect(Math.abs(before - g.height)).toBeLessThan(0.12);
    }
  }
});

test("the five outer and three inner risers reach Jiannan's entrance", () => {
  const { sample } = build();
  expect(porchSteps).toHaveLength(8);
  expect(sample(0, 4.55, 7.92)).toBe(false);
  for (const [i, depth] of [4.1, 3.75, 3.4, 3.05, 2.7, 1.42, 1.1, 0.8].entries()) {
    expect(sample(0, depth, 7.92 + 0.14 * (i + 1))).toBe(false);
  }
  sample(0, 2.1, 8.62);
});

test("the raised dais has a closed front, a level top and an open upper stair", () => {
  const { sample } = build();
  expect(sample(0, 28.35, 0)).toBe(true);
  expect(sample(0, 24, 2.5344)).toBe(false);
  expect(sample(0, 20.8, 2.5344)).toBe(false);
  expect(sample(0, 20.5, 2.6928)).toBe(false);
});

test("the raised entrance has wall foundations extending down to grade on both wings", () => {
  const { surfaces } = build();
  const walls = surfaces.filter(({ matrixWorld }) => {
    const size = new T.Vector3().setFromMatrixScale(matrixWorld);
    return size.z > 7 && size.y > 13;
  });
  expect(walls).toHaveLength(6);
  for (const wall of walls) {
    const bounds = new T.Box3().setFromObject(wall);
    expect(bounds.min.y).toBeCloseTo(fieldLevel, 6);
  }
});

test("the playable hall has a landable roof and no roof collision on the open terraces", () => {
  const scene = new T.Scene();
  const campus = new Campus(scene, new Game(), true);
  campus.sign = () => {};
  campus.lot = "OSM 560033573";
  campus.base = fieldLevel;
  southHall(campus);
  expect(campus.lot).toBe("OSM 560033573");
  expect(campus.base).toBe(fieldLevel);
  expect(campus.rooftop).toBe(false);
  // Index just the roof instances without constructing WebGL foliage materials.
  const roofs = roofMap();
  const material = new T.MeshBasicMaterial();
  for (const [geometry, batch] of campus.bins) {
    const pieces = batch.filter((piece) => piece.rooftop);
    if (!pieces.length) continue;
    const mesh = new T.InstancedMesh(geometry, material, pieces.length);
    pieces.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
    roofs.index(mesh);
  }
  campus.place(hall.x, hall.z, hall.yaw);
  const roof = (x: number, z: number) => {
    const point = campus.project(x, z);
    return roofs.surfaces.height(point.x, point.z);
  };
  expect(roof(0, -6.73)).toBeGreaterThan(fieldLevel + 30);
  expect(roof(0, -36.9)).toBeGreaterThan(fieldLevel + 23);
  for (const s of [-117, -4, 0, 4, 60, 125]) {
    const p = standPoint(s, 16);
    expect(roofs.surfaces.height(p.x, p.z)).toBeUndefined();
  }
});
