import { expect, test } from "bun:test";
import * as T from "three";
import { Campus, cube } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { canopy, flowers } from "../src/pages/home/plants";
import { lakeLevel } from "../src/pages/home/relief";
import { trimLakeCanopy } from "../src/pages/home/reservoir-garden";
import { damWalk, raised } from "../src/pages/home/reservoir-loop";

test("district batches clear low foliage without dropping masonry or later plantings", () => {
  const scene = new T.Scene();
  const world = Campus.forWorld(scene, new Game(), false);
  const [x, z] = damWalk[1]!;
  world.base = lakeLevel;
  const place = (shape: T.BufferGeometry) => world.add(shape, x, 1, z, 1, 1, 1, "#426436");
  // The opening and the kindergarten are outside the district trim pass.
  place(canopy);
  world.prepareCanopy = trimLakeCanopy;
  place(canopy);
  place(flowers);
  place(cube);
  world.add(flowers, x, 2.3500001, z, 1, 1, 1, "#789654");
  world.prepareCanopy = undefined;
  place(canopy);
  expect(world.bins.size).toBe(0);

  // Only placeholder leaf textures need a 2D canvas. Inspect the actual
  // packed instance arrays without creating a WebGL context.
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  const ctx = { beginPath() {}, ellipse() {}, fill() {} };
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => ({ getContext: () => ctx }) },
    configurable: true,
  });
  try {
    world.flush();
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  const meshes = scene.children as T.InstancedMesh[];
  const mesh = (shape: T.BufferGeometry) => meshes.find((item) => item.geometry === shape)!;
  const original = new T.Matrix4().makeTranslation(x, lakeLevel + 1, z).elements;
  expect(mesh(cube).instanceMatrix.array).toEqual(new Float32Array(original));
  expect(mesh(canopy).instanceMatrix.array).toEqual(new Float32Array([...original, ...original]));
  // The top clears the 27 cm minimum by 0.1 micrometres. Rounding the
  // centre to Float32 before clipping would incorrectly discard it.
  const bottom = lakeLevel + 2.58;
  const top = lakeLevel + 2.3500001 + 0.5;
  const trimmed = new T.Matrix4()
    .makeScale(1, top - bottom, 1)
    .setPosition(x, (top + bottom) / 2, z);
  expect(mesh(flowers).instanceMatrix.array).toEqual(new Float32Array(trimmed.elements));
  expect(mesh(flowers).instanceColor!.array).toEqual(
    new Float32Array(new T.Color("#789654").toArray()),
  );
});

test("tilted crowns keep their original tops above the dam and raised boathouse walk", () => {
  for (const [[x, z], clearance] of [
    [damWalk[1]!, 2.58],
    [raised[0]!, 4.82],
  ] as const) {
    const matrix = new T.Matrix4().makeRotationZ(0.37).setPosition(x, lakeLevel + clearance, z);
    const before = matrix.elements.slice();
    const top = before[13]! + (Math.abs(before[1]!) + Math.abs(before[5]!)) / 2;
    expect(trimLakeCanopy(matrix)).toBe(true);
    const e = matrix.elements;
    const half = (Math.abs(e[1]) + Math.abs(e[5])) / 2;
    expect(e[13] - half).toBeCloseTo(lakeLevel + clearance, 10);
    expect(e[13] + half).toBeCloseTo(top, 10);
    expect(e[1] / e[5]).toBeCloseTo(before[1]! / before[5]!, 10);
    for (let i = 0; i < 16; i++) if (![1, 5, 13].includes(i)) expect(e[i]).toBe(before[i]);
  }
});
