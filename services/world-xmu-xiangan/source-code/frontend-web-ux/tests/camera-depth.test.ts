import { expect, test } from "bun:test";
import { Box3, PerspectiveCamera, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { nearPlane, overviewScale, farPlane } from "../camera-depth";

const data = await Bun.file(new URL("../../../models/campus.glb", import.meta.url)).arrayBuffer();
const { scene } = await new GLTFLoader().parseAsync(data, "");
const bounds = new Box3().setFromObject(scene);

// Compare projected depths after rounding to a 24-bit fixed-point depth buffer.
function depth(camera: PerspectiveCamera, distance: number) {
  const z = new Vector3(0, 0, -distance).applyMatrix4(camera.projectionMatrix).z;
  expect(Math.abs(z)).toBeLessThan(1);
  return Math.round((z + 1) * 0.5 * (2 ** 24 - 1));
}

for (const aspect of [390 / 844, 360 / 900, 960 / 680]) {
  test("overview depth range at aspect " + aspect, () => {
    const offset = new Vector3(80, 950, 760).multiplyScalar(overviewScale(aspect));
    const camera = new PerspectiveCamera(44, aspect, nearPlane(offset.y), farPlane);
    const target = new Vector3(207.5, 0, 25);
    camera.position.copy(target).add(offset);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const box = bounds.clone().applyMatrix4(camera.matrixWorldInverse);
    depth(camera, -box.max.z);
    const farthest = -box.min.z;
    expect(depth(camera, farthest)).toBeGreaterThan(depth(camera, farthest - 0.02));
  });
}

test("street view resolves one centimetre of depth at 100 scene units", () => {
  const camera = new PerspectiveCamera(70, 390 / 844, nearPlane(1.7), farPlane);
  depth(camera, 0.5);
  expect(depth(camera, 100)).toBeGreaterThan(depth(camera, 99.99));
});

test("overview returns to desktop distance and stays within orbit limits", () => {
  expect(overviewScale(844 / 390)).toBe(1);
  expect(overviewScale(390 / 844)).toBeGreaterThan(2);
  expect(overviewScale(0.3) * new Vector3(80, 950, 760).length()).toBeLessThan(3400);
});
