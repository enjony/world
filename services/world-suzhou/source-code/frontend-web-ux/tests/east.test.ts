import { expect, test } from "bun:test";
import * as T from "three";
import { inside, transform, type Point, type Vec } from "../src/geography";
import { Batch } from "../src/mesh";
import { east } from "../src/region/east";
import { hallHalf, westEntry } from "../src/region/gate-axis";
import {
  base,
  barrel,
  shaftCourses,
  localPlan,
  widthAt,
  setback,
  bank,
  portico,
  posts,
} from "../src/region/gate-plan";
import type { Landmark } from "../src/region/landmark";

const blocked = (site: Landmark, x: number, z: number) =>
  site.solid.some((ring) => inside(x, z, ring));
const centroids: Record<string, Point[]> = {
  orient: [
    [4258.9, -434.4],
    [4186.4, -433.8],
    [4221.2, -657.5],
    [4317.6, -200.8],
    [4163.4, -760.7],
    [4068.7, -681],
    [4300.1, -83],
    [4124.5, -143.6],
    [4207.4, -114.2],
    [4142.5, -700.3],
    [4221.1, -138.9],
    [4252, -171],
    [4151.4, -664.8],
    [4545.6, -342.5],
    [4677.0, -297.4],
    [4477.1, -263.3],
  ],
  ifs: [
    [7863.8, -1018],
    [7792.1, -1009.6],
  ],
  scac: [
    [6472.4, -944.5],
    [6425.3, -828.4],
  ],
  skywalk: [],
};

test("survey replacements match their OSM building centroids and leave the four approaches open", () => {
  expect(east.map((s) => s.id).sort()).toEqual(Object.keys(centroids).sort());
  for (const site of east) {
    for (const [id, points] of Object.entries(centroids)) {
      for (const [x, z] of points)
        expect(site.exclude.some((p) => inside(x, z, p))).toBe(id === site.id);
    }
    for (const ring of [...site.exclude, ...site.solid]) {
      expect(ring.length).toBeGreaterThanOrEqual(3);
      expect(Math.abs(T.ShapeUtils.area(ring.map((p) => new T.Vector2(...p))))).toBeGreaterThan(
        0.5,
      );
    }
    const [x, z, yaw] = site.spawn;
    expect(yaw).toBeCloseTo(Math.atan2(site.x - x, z - site.z), 4);
    for (let s = 0; s <= 40; s += 0.5) {
      const px = x + s * Math.sin(yaw),
        pz = z - s * Math.cos(yaw);
      expect(east.some((other) => blocked(other, px, pz))).toBeFalse();
    }
  }
});

function inspect(site: Landmark, detail: boolean) {
  const b = new Batch();
  site.draw(b, detail);
  const mesh = b.finish(site.id);
  const ray = (origin: Vec, direction: Vec = [0, 1, 0]) =>
    new T.Raycaster(
      new T.Vector3(...origin),
      new T.Vector3(...direction).normalize(),
    ).intersectObject(mesh)[0]?.point;
  try {
    const geometry = mesh.geometry;
    const p = geometry.getAttribute("position"),
      idx = geometry.getIndex()!;
    const a = new T.Vector3(),
      c = new T.Vector3(),
      d = new T.Vector3();
    let maxRadius = 0;
    for (let i = 0; i < p.count; i++)
      maxRadius = Math.max(maxRadius, Math.hypot(p.getX(i) - site.x, p.getZ(i) - site.z));
    expect(maxRadius).toBeLessThan(site.radius);
    let minArea = Infinity;
    for (let i = 0; i < idx.count; i += 3) {
      a.fromBufferAttribute(p, idx.getX(i));
      c.fromBufferAttribute(p, idx.getX(i + 1));
      d.fromBufferAttribute(p, idx.getX(i + 2));
      minArea = Math.min(minArea, c.sub(a).cross(d.sub(a)).lengthSq());
    }
    expect(minArea).toBeGreaterThan(1e-9);
    const box = new T.Box3().setFromObject(mesh);
    expect(box.min.y).toBeCloseTo(0, 2);
    switch (site.id) {
      case "orient": {
        const at = (u: number, v: number) => transform(site.x, site.z, 1.378, u, v);
        const [x, z] = at(0, -75);
        const axis: Vec = [-Math.sin(1.378), 0, Math.cos(1.378)];
        // The ground ray clears both towers and Xingguang Street before
        // meeting the recessed glass wall of Suzhou Centre behind them.
        const east = ray([x, 1.6, z], axis)!;
        expect(Math.hypot(east.x - x, east.z - z)).toBeGreaterThan(166);
        expect(Math.hypot(east.x - x, east.z - z)).toBeLessThan(170);
        for (const y of [56, 130, 225]) expect(ray([x, y, z], axis)).toBeUndefined();
        // At the same storey the east terraces face Xingguang Street.
        // Across the building, the returns project into the west courtyard.
        for (const sign of [-1, 1]) {
          const [x0, z0] = at(sign * 35, 72);
          const streetDepth = (y: number) => {
            const hit = ray([x0, y, z0], axis)!;
            return Math.hypot(hit.x - x0, hit.z - z0);
          };
          const [x1, z1] = at(0, 184);
          const westDepth = (y: number) => {
            const hit = ray([x1, y, z1], [sign * Math.cos(1.378), 0, sign * Math.sin(1.378)])!;
            return Math.hypot(hit.x - x1, hit.z - z1);
          };
          for (const y of [23.34, 28.8, 34.26]) {
            // The far side of a ray must be the wall behind the terrace,
            // not another building visible through a missing return.
            const e = streetDepth(y + 2.8) - streetDepth(y);
            const w = westDepth(y + 2.8) - westDepth(y);
            expect(e).toBeGreaterThan(4.8);
            expect(e).toBeLessThan(11);
            expect(w).toBeGreaterThan(1.8);
            expect(w).toBeLessThan(5);
          }
        }
        // Separate cuts through the open-air terraces of Suzhou Centre.
        // The northern garden reaches farther east. Testing the rendered
        // roof here also catches a canopy extending across the cutaways.
        for (const [height, north, south] of [
          [18.5, [-152, -32], [191, -18]],
          [24.1, [-159, -15], [188, 11]],
          [29.7, [-165, 1], [185, 37]],
          [35.3, [-170, 15], [183, 59]],
          [37.1, [-186, 61], [172, 94]],
        ] as const) {
          for (const [u, v] of [north, south]) {
            const [px, pz] = at(u, v);
            const top = ray([px, 70, pz], [0, -1, 0])!.y;
            expect(top).toBeGreaterThanOrEqual(height);
            expect(top).toBeLessThan(height + 0.25);
          }
        }
        // The upper storey is recessed behind the west deck. Its
        // underside stays open over the middle of the axial passage.
        const fromAbove = (u: number, v: number) => {
          const [x, z] = at(u, v);
          return ray([x, 75, z], [0, -1, 0])?.y;
        };
        for (const sign of [-1, 1]) {
          expect(fromAbove(sign * 46, 47)).toBeCloseTo(33.5, 1);
          // Screen on the south wing only. The north deck is open here.
          expect(fromAbove(sign * 61, 47)).toBeCloseTo(detail && sign > 0 ? 35.64 : 33.5, 1);
          expect(fromAbove(sign * 56, 14)).toBeGreaterThan(50);
          const [x, z] = at(sign * 69, 65);
          const face = (height: number) => {
            const p = ray([x, height, z], [-axis[0], 0, -axis[2]])!;
            return Math.hypot(p.x - x, p.z - z);
          };
          const inset = face(37) - face(27);
          expect(inset).toBeGreaterThan(14);
          expect(inset).toBeLessThan(18);
        }
        // Surveyed quay buildings. Sample upper shops, the lower inner
        // deck, planted roof and its lantern separately, in both LODs.
        for (const [u, v, height] of [
          [114.17, -264.5, 14.1],
          [148.03, -274.65, 5.5],
          [198.28, -411.47, 15.4],
          [206.59, -390.24, 25.3],
          [206.8, -182.4, 10.8],
        ] as const) {
          const top = fromAbove(u, v)!;
          expect(Math.abs(top - height)).toBeLessThan(0.09);
          expect(blocked(site, ...at(u, v))).toBeTrue();
        }
        expect(fromAbove(171.46, -250.66)).toBeGreaterThan(12.7);
        expect(fromAbove(181.25, -336.26)).toBeUndefined();
        expect(fromAbove(0, 12)).toBeUndefined();
        expect(fromAbove(0, 32)).toBeGreaterThan(46);
        expect(fromAbove(0, 42)).toBeLessThan(41.5);
        const [mx, mz] = at(0, 38);
        expect(ray([mx, 1.6, mz])?.y).toBeCloseTo(24, 1);
        const [hx, hz] = at(0, 72);
        expect(ray([hx, 1.6, hz])).toBeUndefined();
        const upperLobby = ray([hx, 21.6, hz], axis)!;
        const recess = Math.hypot(upperLobby.x - east.x, upperLobby.z - east.z);
        expect(recess).toBeGreaterThan(16);
        expect(recess).toBeLessThan(19);
        const [ax, az] = at(0, 135);
        expect(ray([ax, 70, az], [0, -1, 0])?.y).toBeGreaterThan(48);
        expect(blocked(site, ...at(0, 106))).toBeTrue();
        expect(blocked(site, ...at(0, 158))).toBeTrue();
        expect(localPlan.plaza[2]![2]).toEqual([hallHalf, westEntry]);
        expect(blocked(site, ...at(0, westEntry - 1))).toBeTrue();
        expect(blocked(site, ...at(0, westEntry + 1))).toBeFalse();
        // The lobby separates the west square from Xingguang Street. Both
        // ground faces line up with the buildings' collision footprint.
        const [wx, wz] = at(0, 250);
        const west = ray([wx, 1.6, wz], [-axis[0], 0, -axis[2]])!;
        expect(Math.abs(250 - Math.hypot(west.x - wx, west.z - wz) - westEntry)).toBeLessThan(0.3);
        for (const u of posts) {
          expect(blocked(site, ...at(u, portico))).toBeTrue();
          const [jx, jz] = at(u, portico);
          expect(ray([jx, 8.45, jz], [0, -1, 0])?.y).toBeGreaterThan(7);
        }
        const [sx, sz] = at(0.5 * (bank.left + bank.right), 0.5 * (bank.foot + bank.top));
        expect(blocked(site, sx, sz)).toBeTrue();
        expect(ray([sx, 15, sz], [0, -1, 0])!.y).toBeCloseTo(6.23, 0);
        if (detail) {
          // A folded spandrel at each floor projects 0.72 m from the jamb.
          // Between courses, both the front reveal and its return are clear.
          const course = (barrel - base) / shaftCourses;
          for (const j of [4, 24, 37])
            for (const sign of [-1, 1]) {
              const h = base + j * course;
              for (const v of [setback, setback + 21.36, setback - 21.36]) {
                const [fx, fz] = at(0, v);
                const reach = (y: number) => {
                  const q = ray([fx, y, fz], [sign * Math.cos(1.378), 0, sign * Math.sin(1.378)])!;
                  return Math.hypot(q.x - fx, q.z - fz);
                };
                expect(reach(h + 0.43)).toBeCloseTo(widthAt(h + 0.43) - 0.72, 1);
                expect(reach(h + 2)).toBeGreaterThan(widthAt(h + 2) - 0.12);
              }
            }
        }
        expect(blocked(site, ...at(90, -42))).toBeTrue();
        expect(blocked(site, ...at(90, 35))).toBeFalse();
        for (const [y, half] of [
          [90, 32.4],
          [150, 27.1],
          [200, 17.0],
          [220, 10.6],
        ] as [number, number][]) {
          for (const sign of [-1, 1]) {
            const test = (dist: number) => {
              const [u, v] = at(sign * dist, -75);
              return ray([u, y, v], axis);
            };
            expect(test(half - 1.2)).toBeUndefined();
            expect(test(half + 1.2)).toBeDefined();
          }
        }
        expect(ray([x, 265, z], axis)).toBeDefined();
        for (let v = -65; v <= 65; v++) expect(blocked(site, ...at(0, v))).toBeFalse();
        const [cx, cz] = at(0, -24.2);
        expect(ray([cx, 1.6, cz])?.y).toBeCloseTo(229.2, 1);
        expect(box.max.y).toBeCloseTo(301.8, 2);
        for (const sign of [-1, 1]) {
          // A bounding box alone allowed the full width of the glass to
          // reach the tips. Check the actual exposed surfaces independently.
          const down = (u: number) => {
            const [x, z] = at(sign * u, setback);
            return ray([x, 320, z], [0, -1, 0])?.y;
          };
          expect(down(73)).toBeCloseTo(281.1, 1);
          expect(down(45)).toBeCloseTo(detail ? 284.61 : 281.1, 1);
          expect(down(77.95)).toBeCloseTo(301.8, 1);
          expect(down(0)).toBeCloseTo(279.25, 1);
          const [xx, zz] = at(sign * 51, -75);
          expect(ray([xx, 292, zz], axis)).toBeUndefined();
        }
        break;
      }
      case "ifs": {
        const west = (y: number) => ray([7730, y, -1016.5], [1, 0, 0])!.x;
        expect(west(430) - west(250)).toBeGreaterThan(30);
        const roof = (x: number) => ray([x, 460, -1009], [0, -1, 0])!.y;
        expect(roof(7826) - roof(7763)).toBeGreaterThan(30);
        expect(box.max.y).toBeCloseTo(450, 2);
        break;
      }
      case "scac": {
        expect(blocked(site, 6458.93, -912.2)).toBeFalse();
        expect(ray([6458.93, 1, -912.2])).toBeUndefined();
        for (const [x, z] of [
          [6425, -831],
          [6499, -984],
        ] as const) {
          expect(blocked(site, x, z)).toBeTrue();
          expect(ray([x, 1, z])?.y).toBeCloseTo(22.5, 1);
        }
        expect(blocked(site, 6574, -938)).toBeFalse();
        expect(ray([6574, 1, -938])?.y).toBeGreaterThan(4.5);
        break;
      }
      case "skywalk": {
        for (let z = -887; z <= -840; z++) expect(blocked(site, 7512, z)).toBeFalse();
        expect(ray([7512, 1, -862])?.y).toBeGreaterThan(19);
        expect(ray([7501, 1, -862])!.y).toBeGreaterThan(ray([7501, 1, -849])!.y + 0.5);
        expect(box.max.y).toBeCloseTo(21, 2);
        break;
      }
    }
    return b.count;
  } finally {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
}

for (const site of east)
  test(site.name + " keeps its openings and silhouette at both detail levels", () => {
    const coarse = inspect(site, false),
      detailed = inspect(site, true);
    expect(coarse).toBeLessThan(detailed / 4);
  });
