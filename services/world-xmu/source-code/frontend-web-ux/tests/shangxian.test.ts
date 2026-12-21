import { expect, test } from "bun:test";
import * as T from "three";
import { Campus } from "../src/pages/home/campus";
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
  campus.place(hall.x, hall.z, hall.yaw);
  const ray = new T.Raycaster();
  ray.ray.direction.set(0, -1, 0);
  function sample(across: number, along: number, expected: number) {
    const at = campus.project(across, along + bend(Math.min(111, Math.max(-95, across))));
    Object.assign(game.player, at);
    expect(game.height).toBeCloseTo(expected, 6);
    ray.ray.origin.set(at.x, 9.4, at.z);
    const hit = ray.intersectObjects(surfaces, false)[0];
    expect(hit?.point.y ?? 0).toBeCloseTo(expected, 4);
    return game.solid(at.x, at.z, 0.34);
  }
  return { sample, surfaces };
}

test("both wing stairs and both centre routes rise by 48 distinct steps to Jiannan", () => {
  const { sample } = build();
  for (const x of [-70.5, -4, 4, 86.5]) {
    expect(sample(x, 28.85, 0)).toBe(false);
    for (let i = 1; i <= 48; i++) {
      const mid = 27.85 - (i - 0.5) * 0.45;
      for (const offset of [-0.14, 0.14]) {
        expect(sample(x, mid + offset, i * 0.165)).toBe(false);
      }
    }
    expect(sample(x, 4.75, 7.92)).toBe(false);
  }
});

test("the 24 seating rows wrap the field, with both ends and the rear ramp meeting grade", () => {
  const { sample } = build();
  for (const x of [-93, -15, 29, 108]) {
    for (let i = 1; i <= 24; i++) sample(x, 27.85 - (i - 0.5) * 0.9, i * 0.33);
  }
  for (const x of [-98, 114]) {
    sample(x, 4.5, 3.96);
    sample(x, 27.4, 0.165);
    sample(x, -4, 1.98);
  }
  for (const x of [-101.01, 117.01]) sample(x, 5, 0);
  sample(30, -4, 3.96);
  sample(30, -8.01, 0);
});

test("the raised dais has a closed front, a level top and an open upper stair", () => {
  const { sample } = build();
  expect(sample(0, 28.35, 0)).toBe(true);
  expect(sample(0, 24, 2.64)).toBe(false);
  expect(sample(0, 20.8, 2.64)).toBe(false);
  expect(sample(0, 20.5, 2.805)).toBe(false);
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
    expect(bounds.min.y).toBeCloseTo(0, 6);
  }
});
