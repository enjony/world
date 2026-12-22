import { expect, test } from "bun:test";
import * as T from "three";
import { Campus, cube } from "../src/pages/home/campus";
import { fineLeaf, leaf } from "../src/pages/home/plants";
import { Game } from "../src/pages/home/game";

test("world batches preserve cell order, colors, roof indices and bounds across growth", () => {
  const scene = new T.Scene();
  const world = Campus.forWorld(scene, new Game(), true);
  const source = new Campus(new T.Scene(), new Game(), true);
  for (const c of [world, source]) {
    c.base = 0;
    for (let i = 0; i < 70; i++) {
      // Adjacent cells whose x positions round to the same GPU coordinate.
      const x = i % 2 ? 190 : 190 - 1e-6;
      c.rooftop = i % 7 === 0;
      c.box(
        x,
        i * 0.11,
        -i - 1,
        i + 1,
        0.37,
        2,
        i % 3 ? "#83da16" : "#751fe4",
        i,
        i * 0.03,
        i * 0.12,
      );
    }
  }
  world.flush();
  expect(world.bins.size).toBe(0);
  const meshes = scene.children as T.InstancedMesh[];
  expect(meshes.length).toBe(2);
  for (const [cell, mesh] of meshes.entries()) {
    const items = source.bins.get(cube)!.filter((_, i) => i % 2 === cell);
    expect(mesh.count).toBe(items.length);
    expect(mesh.instanceMatrix.array).toEqual(
      new Float32Array(items.flatMap((i) => i.matrix.elements)),
    );
    expect(mesh.instanceColor!.array).toEqual(
      new Float32Array(items.flatMap((i) => i.color.toArray())),
    );
    expect(mesh.userData.roofs).toEqual(items.flatMap((item, i) => (item.rooftop ? [i] : [])));
    const bounds = new T.Box3();
    for (let i = 0; i < mesh.count; i++) {
      const matrix = new T.Matrix4();
      mesh.getMatrixAt(i, matrix);
      bounds.union(cube.boundingBox!.clone().applyMatrix4(matrix));
    }
    expect(mesh.boundingBox).toEqual(bounds);
    expect(mesh.boundingSphere).toEqual(bounds.getBoundingSphere(new T.Sphere()));
  }
  world.flush();
  expect(meshes.length).toBe(2);
});

test("moving staged palms into the world preserves both extremes of wind motion", () => {
  for (const shape of [leaf, fineLeaf]) {
    const staged = new T.Scene();
    const campus = Campus.forWorld(staged, new Game(), shape === fineLeaf);
    campus.add(shape, -734, 9, 78, 1.1, 2.3, 0.75, "#73984b", 0.9, 0.21, -0.6);
    campus.flush();
    const mesh = staged.children[0] as T.InstancedMesh;
    const scene = new T.Scene();
    scene.add(mesh);
    scene.updateMatrixWorld();
    expect(mesh.matrixWorld.equals(new T.Matrix4())).toBe(true);
    const matrix = new T.Matrix4();
    mesh.getMatrixAt(0, matrix);
    const position = shape.getAttribute("position");
    const point = new T.Vector3();
    for (let i = 0; i < position.count; i++) {
      for (const sign of [-1, 1]) {
        point.fromBufferAttribute(position, i);
        point.y += sign * 0.009 * point.z ** 2;
        expect(mesh.boundingBox!.containsPoint(point.applyMatrix4(matrix))).toBe(true);
      }
    }
  }
});

test("offscreen signs in the temporary gate need no canvas before their first draw", () => {
  const scene = new T.Scene();
  const gate = Campus.forWorld(scene, new Game(), false);
  gate.base = 0;
  gate.sign("大南校门", 0, 3, 1, 4, 1, "#901010", "#ffffff");
  const sign = scene.children[0] as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  expect(sign.material.map).toBeInstanceOf(T.Texture);
  expect(sign.material.map!.image).toBeNull();
});
