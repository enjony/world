import { test, expect } from "bun:test";
import * as T from "three";
import { road, terrainHeight } from "../src/pages/home/relief";
import { baichengPortals } from "../src/pages/home/baicheng-portals";
import { inside, type Outline } from "../src/pages/home/geography";
test("twin Baicheng bores remain open below the campus road without holes in the grass", () => {
  const scene = new T.Scene();
  const g = new T.PlaneGeometry(64, 64, 16, 16).rotateX(-Math.PI / 2).translate(-208, 0, 164);
  const points = g.getAttribute("position");
  for (let i = 0; i < points.count; i++)
    points.setY(i, terrainHeight(points.getX(i), points.getZ(i)) - 0.034);
  g.computeVertexNormals();
  const tile = new T.Mesh(g, new T.MeshLambertMaterial());
  tile.userData.ground = true;
  tile.material.userData.surface = "grass";
  scene.add(tile);
  const portal = baichengPortals(scene)!;
  const cutouts: Outline[] = scene.userData.pavedAreas;
  expect(cutouts.length).toBe(2);
  for (const id of [152446094, 152446096]) {
    const path = id === 152446094 ? road(id) : road(id).slice().reverse();
    const [x, z] = path[0]!,
      [u, v] = path[1]!;
    const forward = new T.Vector3(x - u, 0, z - v).normalize();
    const normal = new T.Vector3(-forward.z, 0, forward.x);
    for (const lane of [-4, -2, 0, 2, 4])
      for (const h of [0.24, 1.5, 2.5, 4.4]) {
        const start = new T.Vector3(x, 14.886 + h, z)
          .addScaledVector(normal, lane)
          .addScaledVector(forward, -18);
        const hit = new T.Raycaster(start, forward, 0, 32).intersectObjects<T.Mesh>(
          [tile, portal],
          false,
        )[0]!;
        expect(hit.object === portal).toBe(true);
        expect(hit.distance).toBeGreaterThan(19.9);
        expect(hit.distance).toBeLessThan(21.9);
      }
  }
  for (let x = -227.36; x < -191; x += 1.9)
    for (let z = 149.24; z < 179.9; z += 1.7) {
      const hit = new T.Raycaster(
        new T.Vector3(x, 40, z),
        new T.Vector3(0, -1, 0),
        0,
        60,
      ).intersectObject(tile, false)[0];
      expect(hit).toBeDefined();
      if (!cutouts.some((poly) => inside(poly, x, z)))
        expect(hit!.point.y).toBeCloseTo(terrainHeight(x, z) - 0.034, 4);
    }
});
