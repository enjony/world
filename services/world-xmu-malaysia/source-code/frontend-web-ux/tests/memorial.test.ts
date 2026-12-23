import { expect, test } from "bun:test";
import * as T from "three";
import { entrance } from "../src/entry";
import { Model, readComponents } from "../src/kit";
import type { Light } from "../src/light";
import { coralShrub } from "../src/memorial";
import { plinth, rise, statue } from "../src/survey";
import * as shade from "../src/shade-trees";
import { garden } from "../src/trees";

test("the bronze rests on stone and the approach meets the circular apron without gaps", async () => {
  const model = new Model();
  entrance(model);
  const parts = await readComponents(
    await Bun.file(new URL("../src/assets/architecture.glb", import.meta.url)).arrayBuffer(),
  );
  const { root } = model.build(parts, new T.MeshBasicMaterial({ side: T.FrontSide }));
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 12);
  function surface(x: number, z: number) {
    ray.ray.origin.set(x, 5, z);
    const hit = ray.intersectObject(root, true)[0];
    if (!hit) throw Error("Missing surface at " + x + ", " + z);
    return hit.point.y + rise;
  }
  expect(surface(0, statue.z)).toBeCloseTo(plinth.stone + plinth.base, 4);
  for (const sign of [-1, 1]) {
    expect(surface(sign * (plinth.width / 2 - 0.04), statue.z)).toBeCloseTo(plinth.stone, 4);
    for (const z of [99.62, 100.61, 103.82, 106.83]) {
      expect(surface(0, z)).toBeCloseTo(0.009, 4);
      expect(surface(sign * 2.12, z)).toBeCloseTo(0.009, 4);
      expect(surface(sign * 2.1365, z)).toBeCloseTo(0.006, 4);
    }
    for (const x of [0.21, 0.62, 1.05, 1.44, 1.83]) {
      const rim = statue.z + Math.sqrt(plinth.apron ** 2 - x * x);
      for (const offset of [-0.02, -0.002, 0.02])
        expect(surface(sign * x, rim + offset)).toBeCloseTo(0.009, 4);
    }
  }
});

for (const small of [false, true])
  test("flowers resolve individually on " + (small ? "touch" : "desktop"), async () => {
    const plan = await Bun.file(
      new URL("../src/assets/planting.bin", import.meta.url),
    ).arrayBuffer();
    const plants = garden({ uniforms: {} } as Light, plan, small);
    const flowers = coralShrub();
    const eye = new T.Vector3();
    const beds = plants.root.children.filter(
      (m): m is T.InstancedMesh => m instanceof T.InstancedMesh && m.name.startsWith("flower/"),
    );
    expect(beds.reduce((total, bed) => total + bed.count, 0)).toBe(107);
    // The memorial module and the walking trees can arrive in either order.
    if (small) plants.dressBed(flowers);
    plants.prepare(shade);
    if (!small) plants.dressBed(flowers);
    function instances(mesh: T.InstancedMesh) {
      const matrix = new T.Matrix4();
      const color = new T.Color();
      return Array.from({ length: mesh.count }, (_, i) => {
        mesh.getMatrixAt(i, matrix);
        mesh.getColorAt(i, color);
        return [matrix.elements, color.toArray()].join(",");
      });
    }
    for (const bed of beds) {
      plants.update(eye, true);
      const map = bed.geometry;
      const bounds = bed.boundingSphere!.clone();
      const placements = instances(bed).sort();
      const plinth = bed.name === "flower/plinth";
      const close = plinth ? flowers.close : map;
      if (plinth) expect(bed.count).toBe(67);
      const matches = (m: T.Object3D): m is T.InstancedMesh =>
        m instanceof T.InstancedMesh &&
        m.visible &&
        (m === bed || m.name.startsWith(bed.name + "/tier"));
      const move = (distance: number) => {
        eye.copy(bounds.center);
        eye.y = (eye.z > 0 ? -rise : 0) + 1.69;
        // Approach the long borders sideways, from the paved terrace.
        if (eye.z > 0) eye.z += distance;
        else eye.x += distance;
        plants.update(eye, false);
      };
      move(70);
      expect(bed.visible).toBe(true);
      const far = bed.geometry;
      move(23);
      const middle = bed.geometry;
      expect(bed.visible).toBe(true);
      expect(middle.index!.count).toBeGreaterThan(far.index!.count);
      expect(middle.index!.count).toBeLessThan(close.index!.count / 4);
      let previous = 0;
      for (let step = 0; step <= 72; step++) {
        move(23 - step * 0.25);
        const active = plants.root.children.filter(matches);
        const count = active.reduce((n, m) => n + (m.geometry === close ? m.count : 0), 0);
        expect(count).toBeGreaterThanOrEqual(previous);
        // One short step must not replace a whole ring, or lose or double a bush.
        if (bed.count >= 8) expect(count - previous).toBeLessThan(Math.ceil(bed.count * 0.7));
        if (step === 0 || count !== previous)
          expect(active.flatMap(instances).sort()).toEqual(placements);
        previous = count;
      }
      expect(previous).toBe(bed.count);
      move(small ? 14 : 18.5);
      plants.update(eye, true);
      expect(plants.root.children.filter(matches)).toEqual([bed]);
      expect(bed.geometry).toBe(map);
      expect(bed.boundingSphere!.equals(bounds)).toBe(true);
      move(70);
      expect(bed.geometry).toBe(far);
      move(5);
      expect(bed.geometry).toBe(close);
    }
  });
