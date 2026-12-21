import { footing } from "./graded-paving";
import { terrainHeight } from "./relief";
import { ExtrudeGeometry, Shape, Vector2 } from "three";
import type { Campus } from "./campus";
import { map, type Outline } from "./geography";

// East / south metres. The front elevations live in faculties.ts. These
// stepped returns follow the two OSM outlines behind those entrances.
// Heights and bay spacing are estimates, using the existing storey heights.
type Return = [
  east: number,
  south: number,
  width: number,
  depth: number,
  yaw: number,
  floors: number,
  exposed: string,
  onCut?: boolean,
];

const law: Return[] = [
  // Old teaching block to the west and its narrower seminar wing.
  [245.1, 298.95, 58.7, 26.04, 0.015, 5, "WE"],
  [250.54, 322.52, 63.2, 24.95, 0.008, 4, "WS"],
  // Where the lower west drive meets the end wing the grade falls below
  // the slab. Keep this footing inside the wing, behind the garage opening.
  [201.99, 320.68, 34.04, 15.71, 0.008, 3, "WSN", true],
  [278.04, 291.32, 8.65, 37.88, 0.016, 4, "E"],
  [284.04, 313.73, 5.16, 16.31, 0, 3, "N"],
  // The new red-brick block wraps the south edge of the old building.
  [267.91, 341.19, 42.22, 12.67, 0.037, 3, "WS"],
  [295.31, 332.54, 26.19, 25.14, 0.04, 5, "ES"],
  [299.98, 348.69, 18.99, 7.9, 0.04, 4, "ESW"],
];

const arts: Return[] = [
  // North studios, including the wing over the drive and the northwest return.
  [435.96, 344.71, 12.9, 31.19, 0.047, 3, "WN"],
  [432.81, 362.31, 31.74, 14.03, -0.965, 3, "SW"],
  [451.23, 351.74, 48.53, 10.55, 0.051, 4, "NS"],
  [461.66, 364.59, 23.2, 5.63, -1.012, 3, "NS"],
  // Return around the eastern courtyard, leaving the open court unfilled.
  [513.7, 335.09, 27.28, 13.8, 0.06, 4, "NSW"],
  [515.66, 343.36, 38.02, 10.76, 0.03, 4, "S"],
  [534.32, 359.79, 6.94, 41.73, 0.041, 4, "WE"],
  [510.27, 359.53, 18.8, 12.77, 0.052, 3, "NE"],
  [510.41, 374.23, 10.66, 19.16, 0.038, 3, "WE"],
  [493.1, 376.68, 47.12, 9.43, 0.036, 4, "S"],
  [521.29, 384.85, 33.87, 8.42, 0.049, 3, "SE"],
];

const plaster = "#e6ded2",
  trim = "#eee9e0",
  tile = "#ad6250";
const sides = ["S", "E", "N", "W"];

// The long staggered wing on the north side of the extension forecourt.
// OSM gives the plan only. Use the adjacent four-storey rhythm and recess
// the ground floor beside the entrance, keeping a clear view of the sign.
function lawCourtyard(c: Campus) {
  const ring = map.buildings.find(([id]) => id === 1486350759)![2];
  const first = ring.findIndex(([x, z]) => x === 282.2 && z === 288.6);
  const last = ring.findIndex(([x, z]) => x === 301.6 && z === 271.7);
  if (first < 0 || last - first !== 16) throw new Error("Check law faculty outline");
  // Clip the west end just inside the existing stair core.
  const upper: Outline = [...ring.slice(first, last + 1), [282, 272.26]];
  const lower: Outline = [...upper.slice(0, 4), [305.78, 274.5], [327.2, 274.1], ...upper.slice(8)];
  function profile(outline: Outline) {
    const shape = new Shape(outline.map(([x, z]) => new Vector2(x - 312, 276 - z)));
    return new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2);
  }
  c.place(312, 276);
  const floors = profile(upper);
  c.add(profile(lower), 0, 0, 0, 1, 4, 1, "#d3bfb1");
  c.add(floors, 0, 4, 0, 1, 12, 1, "#e0cdc2");
  c.add(floors, 0, 16, 0, 1, 0.18, 1, "#bbbab1");
  // Columns flank the main approach. The blind return joins the old core.
  for (const [x, z] of [
    [306.9, 279],
    [311.25, 279],
    [321.1, 276.8],
    [326.3, 276.7],
  ] as const) {
    c.box(x - 312, 2, z - 276, 0.53, 4, 0.53, trim);
    c.box(x - 312, 0.32, z - 276, 0.68, 0.64, 0.68, "#a69988");
  }
  for (const [path, bottom, top] of [
    [lower, 0, 1],
    [upper, 1, 4],
  ] as const) {
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1]!,
        [u, v] = path[i]!;
      const length = Math.hypot(u - x, v - z);
      c.place((x + u) / 2, (z + v) / 2, Math.atan2(z - v, u - x));
      if (bottom === 1) {
        c.box(0, 16.46, 0, length + 0.12, 0.65, 0.22, plaster);
        c.box(0, 16.12, 0, length + 0.22, 0.24, 0.52, trim);
        c.box(0, 4.12, 0, length, 0.24, 0.4, trim);
      } else c.box(0, 0.38, 0, length, 0.76, 0.16, "#a69988");
      if (length < 3) continue;
      const count = Math.max(1, Math.round(length / 4.4)),
        bay = length / count;
      for (let j = bottom; j < top; j++) {
        const y = j * 4 + 2.06;
        for (let k = 0; k < count; k++) {
          const mid = (k + 0.5) * bay - length / 2,
            w = bay * 0.7;
          c.box(mid, y, 0.05, w, 2.04, 0.13, "#425e66");
          c.box(mid, y + 0.49, 0.13, w, 0.083, 0.07, trim);
          for (const sign of [-1, 1]) c.box(mid + (sign * w) / 6, y, 0.14, 0.082, 2.07, 0.08, trim);
          c.box(mid, y - 1.07, 0.14, w + 0.24, 0.15, 0.35, trim);
          c.box(mid, y + 1.1, 0.19, w + 0.39, 0.17, 0.54, trim);
        }
      }
    }
  }
}

function build(
  c: Campus,
  [x, z, w, d, a, levels, exposed, onCut]: Return,
  studio: boolean,
  brick: boolean,
) {
  const floor = studio ? 3.84 : 4;
  const h = floor * levels;
  const wall = brick ? tile : studio ? "#ded8cd" : "#e0cdc2";
  c.place(x, z, a);
  if (onCut) footing(c, w, d, c.base!);
  if (studio) c.solid(0, 0, w, d, h);
  c.box(0, h / 2, 0, w, h, d, wall);
  c.box(0, h + 0.08, 0, w + 0.46, 0.28, d + 0.46, trim);
  // Parapet returns and the recessed stair head remain visible in flight.
  if (Math.min(w, d) > 10) {
    c.box(0, h + 0.92, 0, w * 0.32, 1.63, 4.91, wall);
    c.box(0, h + 1.78, 0, w * 0.32 + 0.32, 0.19, 5.31, trim);
  }
  for (const [i, side] of sides.entries()) {
    if (!exposed.includes(side)) continue;
    const yaw = a + (i * Math.PI) / 2;
    const length = i % 2 ? d : w;
    const offset = (i % 2 ? w : d) / 2;
    c.place(x + Math.sin(yaw) * offset, z + Math.cos(yaw) * offset, yaw);
    const n = Math.max(1, Math.round(length / (studio ? 5.51 : 4.76)));
    const bay = length / n;
    c.box(0, h + 0.41, 0, length, 0.65, 0.24, plaster);
    c.box(0, 0.49, 0.02, length, 0.98, 0.28, "#aea291");
    for (let j = 0; j < levels; j++) {
      const y = (j + 0.51) * floor;
      if (studio || brick) c.box(0, y - floor * 0.33, 0.16, length, 0.22, 0.61, trim);
      for (let k = 0; k < n; k++) {
        const u = bay * (k + 0.5) - length / 2;
        const width = bay * (studio ? 0.82 : brick ? 0.76 : 0.61);
        c.box(u, y, 0.029, width, 2.12, 0.17, studio ? "#46636a" : "#3f5360");
        c.box(u, y, 0.152, 0.109, 2.17, 0.104, trim);
        if (!studio && !brick) c.box(u, y - 1.1, 0.121, width + 0.31, 0.167, 0.392, trim);
      }
    }
    if (brick || studio)
      for (let j = 0; j <= n; j++) c.box(bay * j - length / 2, h / 2, 0.19, 0.29, h, 0.69, plaster);
  }
}

export function facultyAnnexes(c: Campus) {
  const base = c.base;
  c.base = terrainHeight(266, 294);
  c.lot = "法学院 · 1486350759";
  law.forEach((block, i) => build(c, block, false, i >= 5));
  lawCourtyard(c);
  c.base = terrainHeight(479, 389);
  c.lot = "艺术学院 · 1486350758";
  arts.forEach((block) => build(c, block, true, false));
  c.place();
  c.base = base;
  c.lot = "";
}
