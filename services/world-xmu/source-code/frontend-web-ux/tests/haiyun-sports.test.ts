import { expect, test } from "bun:test";
import { InstancedMesh, Mesh, MeshBasicMaterial, Scene } from "three";
import { Campus, cube } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { publicMap, searchPlaces, walkStart } from "../src/pages/home/campus-index";
import { inside } from "../src/pages/home/geography";
import { terrainHeight } from "../src/pages/home/relief";
import { wallRuns } from "../src/pages/home/perimeter";
import { roofMap } from "../src/pages/home/blender-buildings";
import { haiyunSports, fieldOutline } from "../src/pages/home/haiyun-sports";
import { sportsPoint } from "../src/pages/home/haiyun-sports-grade";
import { fieldVisits, fieldTour } from "../src/pages/home/field-trip";
import { walkFromScene } from "../src/pages/home/scene-guide";

test("Haiyun pitches share their own levels, not a bowl or one large slab", () => {
  const levels = [];
  for (const [u0, u1, v0, v1] of [
    [11, 72, 12, 81],
    [11.3, 72.65, 101.3, 129.3],
    [11.3, 42, 144, 172],
    [49, 72.6, 144, 173],
    [18, 66, 208, 290],
  ] as const) {
    const samples = [];
    for (let u = u0; u <= u1; u += 0.5)
      for (let v = v0; v <= v1; v += 1) samples.push(terrainHeight(...sportsPoint(u, v)));
    expect(Math.max(...samples) - Math.min(...samples)).toBeLessThan(0.035);
    levels.push(samples[0]!);
  }
  expect(levels[0]! - levels[1]!).toBeGreaterThan(1);
  expect(levels[2]! - levels[4]!).toBeGreaterThan(1);
  const through = [];
  for (const { x, z, yaw, length } of wallRuns()) {
    if (x + length / 2 < 1130 || z - length / 2 > -510) continue;
    for (let d = -length / 2; d <= length / 2; d += 0.4) {
      const a = x + Math.cos(yaw) * d,
        b = z - Math.sin(yaw) * d;
      if (inside(fieldOutline, a, b)) through.push([a, b]);
    }
  }
  expect(through).toEqual([]);
});

for (const high of [true, false]) {
  test(
    "all four Haiyun stops have geometry, a published source and clear exits, high=" + high,
    () => {
      const g = new Game(),
        c = new Campus(new Scene(), g, high);
      c.sign = () => {};
      c.place(2, 3, 4);
      c.lot = "last";
      c.base = 21;
      const seed = c.seed;
      haiyunSports(c);
      expect([c.ox, c.oz, c.axis, c.base, c.lot, c.rooftop, c.seed]).toEqual([
        2,
        3,
        4,
        21,
        "last",
        false,
        seed,
      ]);
      for (const [i, p] of fieldVisits.entries()) {
        expect(publicMap(p)).toBeUndefined();
        expect(p.origin.url).toMatch(/^https:\/\/(tyjxb\.xmu\.edu\.cn|www\.openstreetmap\.org)\//);
        expect(inside(fieldOutline, p.x, p.z)).toBe(true);
        const start = walkStart(p);
        expect(g.solid(start.x, start.z, 0.4)).toBe(false);
        expect(
          g.areas.find(
            (a) =>
              inside(a.outline, start.x, start.z) &&
              !a.holes?.some((h) => inside(h, start.x, start.z)),
          )?.name,
        ).toBe(p.name);
        const [camera] = walkFromScene(fieldTour, i);
        expect(camera).toEqual({ x: start.x, z: start.z });
        expect(p.view).toBe("?scene=haiyun-sports&angle=" + (i + 1));
        for (const name of [p.name, ...p.aliases])
          expect(searchPlaces(name, "运动")[0]?.key).toBe(p.key);
      }
      // The worn pitching circle, foul line, playing areas, track, and
      // centre strip must really reach the batched mesh on mobile too.
      const ground = c.scene.children.filter(
        (m): m is Mesh => m instanceof Mesh && !!m.userData.ground,
      );
      for (const [x, z] of [
        [23.45, 68.05],
        [10.5, 58],
        [18.8, 115.3],
        [60.7, 149.25],
        [42, 249],
        [16, 232],
      ] as const) {
        const [u, v] = sportsPoint(x, z),
          y = terrainHeight(u, v);
        const painted = ground.some((m) => {
          m.updateMatrixWorld();
          const p = m.geometry.getAttribute("position");
          for (let i = 0; i < p.count; i++) {
            const point = c.obj.position.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
            if (
              Math.hypot(point.x - u, point.z - v) < 3.3 &&
              point.y - y > 0.014 &&
              point.y - y < 0.08
            )
              return true;
          }
          return false;
        });
        expect(painted).toBe(true);
      }
      const mats = c.bins.get(cube)!.map((o) => o.matrix);
      expect(
        mats.filter(
          (m) => Math.abs(m.elements[5] - 1.11) < 0.001 && Math.abs(m.elements[13] - 19.17) < 0.02,
        ),
      ).toHaveLength(12);
      for (const v of [149.25, 167.75]) expect(g.solid(...sportsPoint(60.7, v), 0.4)).toBe(true);
      expect(g.solid(...sportsPoint(60.7, 158), 0.4)).toBe(false);
      const canopy = c.bins.get(cube)!.filter((obj) => obj.rooftop);
      const mesh = new InstancedMesh(cube, new MeshBasicMaterial(), canopy.length);
      canopy.forEach((o, i) => mesh.setMatrixAt(i, o.matrix));
      const roofs = roofMap();
      roofs.index(mesh);
      const [u, v] = sportsPoint(20, 94.85);
      expect(roofs.surfaces.height(u, v, true)).toBeGreaterThan(terrainHeight(u, v) + 3);
    },
  );
}
