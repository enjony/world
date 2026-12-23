import { test, expect } from "bun:test";
import { Frustum, Matrix4, PerspectiveCamera, Sphere } from "three";
import { elevation, lawnPatches, scatter } from "../src/plots";
import { upper, lower, stairFloor, stairZ } from "../src/survey";
import { relief } from "../src/relief";
import { shadeTree } from "../src/shade-trees";

for (const small of [true, false])
  test("grass roots follow every terrain face on " + (small ? "touch" : "desktop"), () => {
    const { vertices, faces } = relief(small);
    const data = new Float32Array(vertices);
    const sample = elevation(data, faces);
    let err = 0;
    for (let i = 0; i < faces.length; i += 3) {
      const at = (j: number) =>
        data[3 * faces[i]! + j]! * 0.43 +
        data[3 * faces[i + 1]! + j]! * 0.26 +
        data[3 * faces[i + 2]! + j]! * 0.31;
      err = Math.max(err, Math.abs(sample(at(0), at(2)) - at(1)));
    }
    expect(err).toBeLessThan(0.000001);
    const a = new Float32Array(64 * 4),
      b = new Float32Array(64 * 4);
    scatter(a, 8, 0.125, -1, 51, sample);
    scatter(b, 8, 0.125, -1 + 0.125, 51, sample);
    for (let i = 0; i < 8; i++)
      expect(a.slice(32 * i + 4, 32 * i + 32)).toEqual(b.slice(i * 32, i * 32 + 28));
  });

test("patch culling keeps all visible blades across turns, banks and origin changes", () => {
  const camera = new PerspectiveCamera(65, 16 / 9, 0.085, 2500);
  const frustum = new Frustum(),
    matrix = new Matrix4(),
    blade = new Sphere();
  blade.radius = 0.102;
  const ground = (x: number, z: number) => (z > 0 ? -3.15 : Math.sin(x * 0.7) * 1.9);
  for (const [count, spacing, reach] of [
    [108, 0.064, 2.82],
    [100, 0.162, 6.8],
    [64, 0.109, 2.74],
    [60, 0.205, 5],
  ] as const) {
    const select = lawnPatches(count, spacing, reach, ground);
    const reference = new Float32Array(count * count * 4);
    const packed = new Float32Array(reference.length);
    let n = 0,
      visible = 0;
    for (let i = 0; i < 13; i++) {
      const eye = camera.position.set(32.21 + i * 0.191, 0.3, i > 6 ? 18 : -5.4);
      eye.y = ground(eye.x, eye.z) + 1.69;
      camera.rotation.set(-0.2 - i * 0.083, i * 1.07, 0, "YXZ");
      camera.aspect = i % 2 === 0 ? 16 / 9 : 390 / 844;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(
        matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      );
      n = select(eye, frustum, packed) ?? n;
      expect(select(eye, frustum, packed)).toBeUndefined();
      const submitted = new Map<number, number>();
      const cell = (x: number, z: number) =>
        Math.floor(x / spacing) + 10000 * Math.floor(z / spacing);
      for (let j = 0; j < 4 * n; j += 4) submitted.set(cell(packed[j]!, packed[j + 2]!), j);
      scatter(reference, count, spacing, eye.x, eye.z, ground);
      let missing = 0;
      for (let j = 0; j < reference.length; j += 4) {
        const root = blade.center.fromArray(reference, j);
        if (root.z < 0 && root.y < -1.09) continue;
        if (
          (root.x - eye.x) ** 2 + (root.z - eye.z) ** 2 >= reach * reach ||
          !frustum.intersectsSphere(blade)
        )
          continue;
        visible++;
        const offset = submitted.get(cell(root.x, root.z));
        if (
          offset === undefined ||
          packed[offset] !== root.x ||
          packed[offset + 1] !== root.y ||
          packed[offset + 2] !== root.z ||
          packed[offset + 3] !== reference[j + 3]
        )
          missing++;
      }
      expect(missing).toBe(0);
    }
    expect(visible).toBeGreaterThan(2000);
  }
});

test("the lawn reaches both edges of the curved steps without growing through the stone", () => {
  const camera = new PerspectiveCamera(65, 16 / 9, 0.085, 2500),
    frustum = new Frustum();
  for (const [count, spacing, reach] of [
    [108, 0.064, 2.82],
    [64, 0.109, 2.74],
  ] as const) {
    const select = lawnPatches(count, spacing, reach, () => 0);
    const roots = new Float32Array(4 * count * count);
    for (const x of [-116, -15.72, 45, 119]) {
      for (const station of [upper, lower]) {
        const sign = station === upper ? -1 : 1;
        const z = stairZ(x, station + sign * 0.91);
        camera.position.set(x, 1.69, z - sign);
        camera.lookAt(x, 0, z);
        camera.updateMatrixWorld();
        frustum.setFromProjectionMatrix(
          new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
        );
        const n = select(camera.position, frustum, roots)!;
        let onStone = 0,
          nearLawn = 0;
        for (let i = 0; i < n * 4; i += 4) {
          const a = roots[i]!,
            b = roots[i + 2]!;
          if (stairFloor(a, b) !== undefined) onStone++;
          else if (Math.hypot(a - x, b - z) < 0.55) nearLawn++;
        }
        expect(onStone).toBe(0);
        expect(nearLawn).toBeGreaterThan(10);
      }
    }
  }
});

test("rain tree tiers share their leader and stay finite on exposed approaches", () => {
  for (const seed of [6821, 377510, 1699, 42, 1]) {
    const detailed = shadeTree(seed, 2),
      street = shadeTree(seed, 1),
      distant = shadeTree(seed, 0);
    for (const tree of [detailed, street, distant]) {
      tree.computeBoundingBox();
      expect(tree.boundingBox!.min.y).toBeLessThan(0);
      expect(tree.boundingBox!.max.y).toBeGreaterThan(0.8);
      expect(tree.boundingBox!.max.y).toBeLessThan(1.4);
      expect(tree.index!.count / 3).toBeLessThan(4400);
      for (const a of Object.values(tree.attributes))
        expect(a.array.every(Number.isFinite)).toBe(true);
      const tags = tree.getAttribute("botany"),
        uv = tree.getAttribute("uv");
      let rootWind = 0;
      for (let i = 0; i < tags.count; i++)
        if (tags.getX(i) === 0 || uv.getY(i) === 0)
          rootWind = Math.max(rootWind, Math.abs(tags.getZ(i)));
      expect(rootWind).toBe(0);
    }
    for (let j = 0; j <= 7; j++) {
      const centre = (tree: typeof detailed, n: number) => {
        const p = tree.getAttribute("position");
        let y = 0;
        for (let k = 0; k < n; k++) y += p.getY(j * (n + 1) + k);
        return y / n;
      };
      expect(centre(detailed, 11)).toBeCloseTo(centre(street, 6), 4);
      expect(centre(detailed, 11)).toBeCloseTo(centre(distant, 3), 4);
    }
    const heights = [detailed, street, distant].map((tree) => tree.boundingBox!.max.y);
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.15);
    expect(street.index!.count).toBeLessThan(detailed.index!.count * 0.54);
    expect(distant.index!.count / 3).toBeLessThan(210);
  }
});
