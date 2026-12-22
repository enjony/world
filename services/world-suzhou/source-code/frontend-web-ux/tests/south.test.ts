import { expect, test } from "bun:test";
import * as T from "three";
import { Batch } from "../src/mesh";
import { south } from "../src/region/south";
import { links, Surface } from "../src/region/surface";
import { range, unpack } from "../src/region/survey";

const blocks = await Bun.file(
  new URL("../../../data/survey/region/blocks.suz", import.meta.url),
).arrayBuffer();
const distances = new Map([
  ["yan", 94],
  ["bay", 285],
  ["ciyun", 41],
  ["tongli", 18],
]);

for (const site of south) {
  const [x, z, yaw] = site.spawn;
  const dx = Math.sin(yaw),
    dz = -Math.cos(yaw);
  const reach = distances.get(site.id)!;
  test(site.name + " approach is clear in the packed city survey", () => {
    const cells = range(x, z, Math.max(site.radius, reach + 6)).map((id) => unpack(blocks, id));
    const floor = new Surface(cells, [site]);
    expect(floor.district(x, z)).toBe(site.id === "yan" ? "吴中区" : "吴江区");
    const margin = site.id === "bay" ? 3 : 0.45;
    for (let d = 0; d <= reach; d += 0.25) {
      for (const side of [-margin, 0, margin]) {
        const u = x + d * dx - side * dz,
          v = z + d * dz + side * dx;
        if (!floor.walkable(u, v)) throw Error(site.name + " blocked at " + [d, side, u, v]);
      }
    }
    if (site.id === "tongli") {
      expect(floor.sample(x + 22 * dx, z + 22 * dz).wet).toBe(true);
      let count = 0;
      for (const cell of cells)
        for (const way of cell.ways) {
          if (way.kind !== 20) continue;
          for (const { a, b, length } of links(way)) {
            const u = (b[0] - a[0]) / length,
              v = (b[1] - a[1]) / length;
            for (let t = 0; t < length; t += 0.25) {
              const px = a[0] + u * t,
                pz = a[1] + v * t;
              if (Math.abs(px - site.x) > 80 || Math.abs(pz - site.z) > 43) continue;
              for (const edge of [-1.34, 0, 1.34]) {
                if (floor.sample(px - v * edge, pz + u * edge).landmark)
                  throw Error("Tongli path blocked at " + [px, pz]);
              }
              count++;
            }
          }
        }
      expect(count).toBeGreaterThan(400);
    } else if (site.id !== "bay")
      expect(floor.sample(x + (reach + 1) * dx, z + (reach + 1) * dz).landmark).toBe(site);
  });

  for (const detail of [false, true]) {
    test(
      site.name +
        (detail ? " detailed" : " whitebox") +
        " has valid front faces, clearance and bounds",
      () => {
        const b = new Batch();
        b.surface = 9;
        site.draw(b, detail);
        expect(b.surface).toBe(9);
        expect(b.count).toBeLessThan(detail ? 25000 : 3200);
        const m = b.finish(site.id, new T.MeshBasicMaterial({ side: T.FrontSide }));
        const g = m.geometry,
          p = g.getAttribute("position"),
          idx = g.index!;
        const a = new T.Vector3(),
          u = new T.Vector3(),
          v = new T.Vector3();
        let min = Infinity,
          radius = 0;
        for (let i = 0; i < idx.count; i += 3) {
          a.fromBufferAttribute(p, idx.getX(i));
          u.fromBufferAttribute(p, idx.getX(i + 1)).sub(a);
          v.fromBufferAttribute(p, idx.getX(i + 2)).sub(a);
          min = Math.min(min, u.cross(v).lengthSq());
        }
        for (let i = 0; i < p.count; i++)
          radius = Math.max(radius, Math.hypot(p.getX(i) - site.x, p.getZ(i) - site.z));
        expect(min).toBeGreaterThan(1e-12);
        expect(radius).toBeLessThan(site.radius);
        const eye = new T.Raycaster(new T.Vector3(x, 1.64, z), new T.Vector3(dx, 0, dz), 0, reach);
        expect(eye.intersectObject(m, false)).toHaveLength(0);
        const sky = new T.Raycaster(new T.Vector3(site.x, 0.1, site.z), new T.Vector3(0, 1, 0));
        if (site.id === "bay") {
          const hits = sky.intersectObject(m, false);
          expect(hits).toHaveLength(2);
          expect(hits[0]!.point.y).toBeGreaterThan(6);
          expect(hits[1]!.point.y).toBeGreaterThan(32);
        } else if (site.id === "ciyun") {
          g.computeBoundingBox();
          expect(g.boundingBox!.max.y).toBeCloseTo(38.44, 3);
          expect(sky.intersectObject(m, false)).toHaveLength(4);
        } else if (site.id === "tongli") {
          sky.ray.origin.set(x + 5.4 * dx, 0.1, z + 5.4 * dz);
          expect(sky.intersectObject(m, false)[0]!.point.y).toBeCloseTo(3.6, 2);
          sky.ray.origin.set(8176.77, 0.1, 17191.46);
          expect(sky.intersectObject(m, false)[0]!.point.y).toBeCloseTo(3.62, 2);
        } else {
          sky.ray.origin.set(x + 14.6 * dx, 0.1, z + 14.6 * dz);
          expect(sky.intersectObject(m, false)[0]!.point.y).toBeCloseTo(3.285, 2);
        }
        g.dispose();
        m.material.dispose();
      },
    );
  }
}
