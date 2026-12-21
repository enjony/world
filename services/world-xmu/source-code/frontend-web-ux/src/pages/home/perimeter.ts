import { distantShapes } from "./detail-shapes";
import { retainingEdge } from "./kindergarten-bank";
import { BoxGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Campus } from "./campus";
import { gates } from "./gates";
import { perimeterLines, perimeterAccess } from "./perimeter-lines";
import { terrainHeight } from "./relief";

// One reusable iron panel in the Blender schedule. The origin is the centre
// of the course, +x runs along it. Feet and posts are independent masonry.
const rails = mergeGeometries([
  ...Array.from({ length: 15 }, (_, i) =>
    new BoxGeometry(0.011, 1.37, 0.048).translate((i - 7) / 15, 0, 0),
  ),
  ...[-0.53, 0.37, 0.56].map((y) => new BoxGeometry(1, 0.06, 0.079).translate(0, y, 0)),
]);
// The two horizontal courses keep the boundary readable after the thin
// vertical balusters subtend a fraction of a pixel.
distantShapes.set(
  rails,
  mergeGeometries([-0.53, 0.53].map((y) => new BoxGeometry(1, 0.115, 0.079).translate(0, y, 0))),
);
type Interval = [number, number];
// Distances from the gate centre to the outside faces of the built jambs,
// booths or wing walls, in the gate's local -u and +u directions. The map's
// nominal frontage includes aprons and cannot be used as a clear opening.
const edges: Record<string, [number, number]> = {
  danan: [27, 27],
  qunxian: [13.52, 13.52],
  south: [21.26, 21.26],
  daxue: [5.77, 3.77],
  baicheng: [16.23, 16.23],
  haibin: [12.62, 12.62],
  dongqu: [8.385, 6.62],
  apartments: [19.5, 19.5],
  "apartments-west": [8.9, 8.9],
  north: [12.21, 12.21],
  hill: [6.02, 6.02],
};
// Haiyun already supplies two long walls whose endpoints are in perimeterLines.
const openings = [
  ...gates
    .filter((g) => g.id !== "haiyun")
    .map((g) => {
      const [left, right] = edges[g.id]!;
      return { ...g, left, right };
    }),
  ...perimeterAccess.map((g) => ({ ...g, left: g.width / 2 - 0.17, right: g.width / 2 - 0.17 })),
];
// Only cut the actual frontage. A radius cut would also remove the return
// walls near the apartment gates, opening unintended gaps around the bends.
function spans(x: number, z: number, dx: number, dz: number, L: number) {
  let segments: Interval[] = [[0, L]];
  for (const g of openings) {
    const u = (g.x - x) * dx + (g.z - z) * dz,
      v = (g.z - z) * dx - (g.x - x) * dz;
    const alignment = dx * Math.cos(g.yaw) - dz * Math.sin(g.yaw);
    if (Math.abs(v) > 0.02 || Math.abs(alignment) < 0.999) continue;
    const start = u - (alignment > 0 ? g.left : g.right) + 0.045,
      end = u + (alignment > 0 ? g.right : g.left) - 0.045;
    if (end < 0 || start > L) continue;
    const next: Interval[] = [];
    for (const [a, b] of segments) {
      if (start > a + 0.09) next.push([a, Math.min(b, start)]);
      if (end < b - 0.09) next.push([Math.max(a, end), b]);
    }
    segments = next;
  }
  return segments;
}
export interface WallRun {
  name: string;
  x: number;
  z: number;
  length: number;
  yaw: number;
}
export function wallRuns(web = true) {
  const result: WallRun[] = [];
  for (const line of perimeterLines) {
    const { name } = line;
    const seam =
      web && name === "思明西南段"
        ? line.points.findIndex(([x, z]) => x === -192 && z === 185)
        : -1;
    const points = seam < 0 ? line.points : [...line.points.slice(0, seam + 1), ...retainingEdge];
    for (let k = 1; k < points.length; k++) {
      const [x, z] = points[k - 1]!,
        [u, v] = points[k]!,
        L = Math.hypot(u - x, v - z);
      if (L < 0.09) continue;
      const dx = (u - x) / L,
        dz = (v - z) / L;
      for (const [a, b] of spans(x, z, dx, dz, L)) {
        result.push({
          name,
          x: x + (dx * (a + b)) / 2,
          z: z + (dz * (a + b)) / 2,
          length: b - a,
          yaw: Math.atan2(-dz, dx),
        });
      }
    }
  }
  return result;
}
export function perimeter(c: Campus) {
  const base = c.base,
    finish = c.finishKey;
  c.finishKey = "perimeter";
  const web = !c.scene.userData.recordLot;
  for (const { x, z, length, yaw, name } of wallRuns(web)) {
    // The web scene builds a single continuous wall and rail along this edge.
    if (web && name === "思明西南段" && z > 211.9) continue;
    c.lot = c.scene.userData.recordLot ? "外围墙 · " + name : "";
    c.place(x, z, yaw);
    const at = (u: number) => terrainHeight(x + u * Math.cos(yaw), z - u * Math.sin(yaw));
    const red = /海韵|公寓/.test(name);
    const stone = red ? "#ae6551" : "#baac96",
      coping = red ? "#f1e8da" : "#ded4c2";
    // Place individual stepped panels on the same terrain triangles as the player.
    function panel(a: number, b: number, first: boolean) {
      const p = at(a),
        q = at(b),
        mid = (a + b) * 0.5,
        r = at(mid);
      const low = Math.min(p, q, r),
        high = Math.max(p, q, r),
        width = b - a;
      if (high - low > 0.54 && width > 1.15) {
        panel(a, mid, first);
        panel(mid, b, false);
        return;
      }
      c.base = high;
      c.solid(mid, 0, width + 0.045, 0.43, 2.34);
      const foot = low - high - 0.32;
      c.support(mid, (foot + 0.66) * 0.5, 0, width + 0.028, 0.66 - foot, 0.38, stone);
      c.box(mid, 0.69, 0, width + 0.036, 0.114, 0.46, coping);
      c.add(rails, mid, 1.41, 0, width, 1, 1, "#344343");
      for (const u of first ? [a, b] : [b]) {
        c.support(u, (foot + 2.17) * 0.5, 0, 0.425, 2.17 - foot, 0.46, stone);
        c.box(u, 2.23, 0, 0.524, 0.15, 0.565, coping);
        c.box(u, 2.34, 0, 0.41, 0.083, 0.445, coping);
      }
    }
    const count = Math.ceil(length / 4.35);
    for (let j = 0; j < count; j++)
      panel((j / count - 0.5) * length, ((j + 1) / count - 0.5) * length, !j);
  }
  c.lot = c.scene.userData.recordLot ? "外围墙 · 支路门禁" : "";
  for (const g of perimeterAccess) {
    c.place(g.x, g.z, g.yaw);
    for (const s of [-1, 1]) {
      const u = s * (g.width / 2 - 0.39);
      const p = c.project(u, 0);
      c.base = terrainHeight(p.x, p.z);
      c.support(u, 0.64, 0, 0.39, 1.28, 0.52, "#374649");
      c.box(u, 1.09, 0, 0.41, 0.125, 0.53, "#e7c365");
      c.solid(u, 0, 0.45, 0.54, 1.34);
      if (g.width >= 7)
        for (let j = 0; j < 9; j++)
          c.box(
            u - s * 0.049 * j,
            1.35 + j * 0.311,
            -0.27,
            0.102,
            0.32,
            0.104,
            j % 2 ? "#d04c3f" : "#faf6ea",
            0,
            s * 0.155,
          );
    }
  }
  c.lot = "";
  c.finishKey = finish;
  c.base = base;
  c.place();
}
