import { expect, test } from "bun:test";
import * as T from "three";
import { Campus } from "../src/pages/home/campus";
import { fieldLevel } from "../src/pages/home/heightmap";
import { terrainHeight } from "../src/pages/home/relief";
import { roofMap } from "../src/pages/home/blender-buildings";
import { Game } from "../src/pages/home/game";
import { southHall } from "../src/pages/home/jiannan";
import { bend, hall } from "../src/pages/home/shangxian";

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
    const at = campus.project(across, along + bend(Math.min(111, Math.max(-95, across))));
    Object.assign(game.player, at);
    expect(game.height - terrainHeight(at.x, at.z)).toBeCloseTo(expected, 6);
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
  for (const x of [-70.5, -4, 4, 86.5]) {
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

test("the 25 seating rows wrap the field, with both ends and the rear ramp meeting grade", () => {
  const { sample } = build();
  for (const x of [-93, -15, 29, 108]) {
    let z = 27.85;
    for (let i = 1; i <= 25; i++) {
      const depth = i === 8 || i === 17 ? 1.6 : 0.8;
      for (const offset of [0.06, depth - 0.06]) sample(x, z - offset, i * 0.3168);
      z -= depth;
    }
    expect(z).toBeCloseTo(6.25, 6);
  }
  for (const x of [-98, 114]) {
    sample(x, 4.5, 3.96);
    sample(x, 27.4, 0.1584);
    sample(x, -4, 1.98);
  }
  for (const x of [-101.01, 117.01]) sample(x, 5, 0);
  sample(30, -4, 3.96);
  sample(30, -8.01, 0);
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
  for (const x of [-70.5, -4, 0, 4, 60, 86.5]) expect(roof(x, 16 + bend(x))).toBeUndefined();
});
