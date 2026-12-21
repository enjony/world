import * as T from "three";
import { round, type Campus } from "./campus";
import { retainingEdge, edgeOffset, edgeZ } from "./kindergarten-bank";
import { canopy } from "./plants";
import { terrainHeight } from "./relief";

const west = retainingEdge[0]![0],
  east = retainingEdge.at(-1)![0];
const ledge = (x: number) => terrainHeight(x, edgeZ(x) - edgeOffset);
const foot = (x: number) => terrainHeight(x, edgeZ(x) + edgeOffset);

// The two road surfaces share an edge in plan only. The sloped ends
// close the last triangles where the wall meets the vegetated banks.
export function wallGeometry() {
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const paint = new T.Color();
  function vertex(x: number, y: number, z: number, color: string) {
    vertices.push(x, y, z);
    colors.push(...paint.set(color).toArray());
  }
  // The pale blue paint and the white waves are visible from the footbridge.
  const bands = [
    "#949596",
    "#c3ced3",
    "#aecede",
    "#f5f6ed",
    "#d3e4e8",
    "#bad6e3",
    "#f8f7ef",
    "#c9e1eb",
    "#91b5ca",
    "#768f9c",
  ];
  for (let x = west - 1; x <= east + 1; x++) {
    const low = foot(x) - 0.08,
      high = ledge(x) - 0.022;
    const wave = 0.037 * Math.sin(x * 0.19) + 0.029 * Math.sin(0.43 * x);
    const levels = [
      0,
      0.052,
      0.22 + wave,
      0.245 + wave,
      0.29 + wave,
      0.625 + wave,
      0.66 + wave,
      0.79 + wave,
      0.96,
      1,
    ];
    const base = vertices.length / 3;
    for (let i = 0; i < levels.length; i++) {
      vertex(x, low + (high - low) * levels[i]!, edgeZ(x), bands[i]!);
      if (x > west - 1 && i) {
        const right = base + i,
          left = right - levels.length;
        indices.push(left - 1, right - 1, left, left, right - 1, right);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function panels(c: Campus, x0: number, x1: number) {
  const z0 = edgeZ(x0),
    z1 = edgeZ(x1),
    dx = x1 - x0,
    dz = z1 - z0;
  const d = Math.hypot(dx, dz);
  const units = Math.ceil(d / 2.45);
  c.place(x0, z0, Math.atan2(-dz, dx));
  c.base = 0;
  // One continuous physical barrier catches feet, bikes and vehicles on
  // either side. A flyer follows the actual ground change at the cut.
  c.solid(d / 2, 0.13, d + 0.06, 0.79, 1.33);
  for (let n = 0; n < units; n++) {
    const width = d / units,
      u = width * (n + 0.5);
    const a = x0 + (dx * n) / units,
      b = x0 + (dx * (n + 1)) / units;
    function bar(
      top: boolean,
      z: number,
      h: number,
      thickness: number,
      depth: number,
      paint: string,
    ) {
      const sample = top ? ledge : foot;
      const y0 = sample(a),
        y1 = sample(b);
      c.box(
        u,
        (y0 + y1) / 2 + h,
        z,
        Math.hypot(width, y1 - y0) + 0.025,
        thickness,
        depth,
        paint,
        0,
        Math.atan2(y1 - y0, width),
      );
    }
    // Light concrete cap, upper pedestrian rail and dark curbside guard.
    bar(true, -0.15, -0.147, 0.37, 0.59, "#b3aea1");
    bar(true, -0.12, 0.061, 0.089, 0.64, "#e3dfd3");
    bar(true, -0.84, -0.035, 0.096, 1.55, "#cec2a8");
    bar(false, 0.24, -0.051, 0.17, 0.68, "#96938a");
    for (const upper of [true, false]) {
      const z = upper ? -0.09 : 0.46;
      const light = upper ? "#d4d7cf" : "#526263";
      const dark = upper ? "#a0acaa" : "#394a50";
      for (const y of [0.21, 0.92, 1.13]) bar(upper, z, y, 0.055, 0.068, light);
      const count = Math.ceil(width / (c.high ? 0.148 : 0.235));
      for (let j = 0; j < count; j++) {
        const t = j / count;
        const y = (upper ? ledge : foot)(a + t * (b - a));
        c.box(
          u + width * (t - 0.5),
          y + 0.62,
          z,
          j ? 0.033 : 0.082,
          j ? 0.9 : 1.23,
          j ? 0.042 : 0.087,
          j ? dark : light,
        );
      }
    }
    // Relief plaques are staggered. Do not reproduce the original artwork.
    const i = Math.round(-a),
      low = foot((a + b) * 0.5);
    for (let r = 0; r < 5; r++) {
      if ((i * 7 + r * 11) % 5 >= 3) continue;
      c.box(
        u + 0.26 * Math.sin(i * 2 + r),
        low + 1.35 + r * 1.54 + 0.22 * Math.cos(i + r),
        0.06,
        Math.min(width * 0.57, 1.22),
        1.21,
        0.15,
        (i + r) % 2 ? "#b2a99e" : "#c9bcb0",
      );
    }
  }
}

export function kindergartenWall(c: Campus) {
  const wall = new T.Mesh(wallGeometry(), new T.MeshLambertMaterial({ vertexColors: true }));
  wall.receiveShadow = true;
  c.scene.add(wall);
  for (let i = 1; i < retainingEdge.length; i++)
    panels(c, retainingEdge[i - 1]![0], retainingEdge[i]![0]);
  // The visible western return is planted from the crest to the foot.
  // Keep the lower road and the blue stretch of the mural clear.
  c.place();
  for (let x = west - 19; x < west; x += 1.4) {
    for (const band of [-0.7, 0, 0.72]) {
      const z = edgeZ(x) + (band + 0.23 * (c.rnd() - 0.5)) * (west - x) * 0.58;
      const y = terrainHeight(x, z) + c.rnd();
      const r = 1.28 + 0.72 * c.rnd();
      const angle = c.rnd() * 2 * Math.PI;
      const tint = band < 0 ? "#55753e" : band > 0 ? "#6b8c49" : "#48673e";
      c.add(round, x, y, z, r, r * 1.19, r, tint, x);
      for (let j = 0; j < (c.high ? 3 : 2); j++) {
        c.add(canopy, x, y + 0.2, z + 0.5, 3.4 * r, 3.1 * r, 1, tint, angle + 1.17 * j, x, 0.26);
      }
    }
  }
  // Short tails on the two shoulders, where the paint gives way to planting.
  for (const x of [west, east]) {
    c.place(x, edgeZ(x));
    const y = ledge(x);
    for (let j = 0; j < 12; j++) {
      c.add(
        round,
        Math.sin(j * 4) * 0.91,
        y - 0.25 - 0.12 * (j % 4),
        0.12,
        0.49,
        0.74,
        0.44,
        j % 2 ? "#61803c" : "#79924d",
      );
    }
  }
}
