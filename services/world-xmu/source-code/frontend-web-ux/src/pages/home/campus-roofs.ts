import * as T from "three";
import type { Campus } from "./campus";
import survey from "../../../../../data/survey/xmu-map/roofs.json" with { type: "json" };

const profiles = new Map(
  Object.entries(survey).flatMap(([shape, ids]) => ids.map((id) => [id, shape] as const)),
);
const terra = ["#b96740", "#bc6844", "#ab4f2c", "#c7794f", "#be5934", "#be7048", "#9f5142"];
const trim = ["#d4c7ad", "#e2dbc7", "#bba996", "#e8d7bf"];
const paving = ["#999284", "#aaa393", "#8b8882", "#a0988a"];
// A shared hipped section with convex hips, a long ridge and a raised
// corner on the temple-inspired eaves. Keep the top cap wide enough to land.
function hip(end: number, curl: number) {
  const bands = [
    [0, 0.5, 0.5],
    [0.18, 0.46, 0.39],
    [0.58, (0.5 + end) / 2, 0.2],
    [0.975, end, 0.027],
    [1, end, 0.022],
  ] as const;
  const vertices: number[] = [],
    indices: number[] = [];
  for (const [j, [y, x, z]] of bands.entries()) {
    for (let i = 0; i < 4; i++) {
      const a = i === 1 || i === 2 ? 1 : -1,
        b = i >= 2 ? 1 : -1;
      for (let k = 0; k < 6; k++) {
        const t = k / 6;
        const u = i % 2 ? a : a * (1 - 2 * t);
        const v = i % 2 ? b * (1 - 2 * t) : b;
        vertices.push(u * x, y + curl * (1 - y) ** 3 * Math.pow(Math.abs(u * v), 4), v * z);
      }
    }
    if (!j) continue;
    for (let i = 0; i < 24; i++) {
      const a = 24 * j + i,
        b = 24 * j + ((i + 1) % 24);
      indices.push(a - 24, a, b - 24, b - 24, a, b);
    }
  }
  const endIndex = (bands.length - 1) * 24;
  indices.push(endIndex, endIndex + 12, endIndex + 6, endIndex, endIndex + 18, endIndex + 12);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
const longHip = hip(0.38, 0.055),
  eaves = hip(0.35, 0.21);

export function campusRoof(
  c: Campus,
  id: number,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
) {
  const profile = profiles.get(id);
  if (!profile || c.scene.userData.recordLot) return false;
  const { lot, rooftop } = c;
  c.lot = "";
  c.rooftop = true;
  const base = y - 0.3;
  const pale = trim[id % trim.length]!;
  const tile = profile === "slate" ? "#486358" : terra[id % terra.length]!;
  const stone = paving[id % paving.length]!;
  const swept = profile === "swept";
  const terrace = profile === "terrace";
  c.box(x, base + 0.14, z, w, 0.32, d, terrace ? stone : "#705348");
  c.box(x, base - 0.085, z, w - 0.18, 0.17, d - 0.18, pale);
  if (terrace) {
    // Parapets, access penthouses, weathered concrete and plant screens.
    for (const s of [-1, 1]) {
      c.box(x, y + 0.27, z + s * (d / 2 - 0.11), w, 0.54, 0.23, pale);
      c.box(x + s * (w / 2 - 0.11), y + 0.27, z, 0.23, 0.54, d - 0.22, pale);
      if (w > 18 && d > 7) {
        const px = x + s * w * 0.31;
        const top = s > 0 ? 1.88 : 1.23;
        c.box(px, y + top * 0.5, z, 3.35, top, 3.7, s > 0 ? pale : "#797d7b");
        c.box(px, y + top + 0.1, z, 3.74, 0.24, 4.08, s > 0 ? stone : pale);
        if (c.high)
          for (let i = -2; i <= 2; i++)
            c.box(px + i * 0.54, y + top * 0.52, z + 1.86, 0.33, top * 0.57, 0.06, "#424942");
      }
    }
    if (w > 18) {
      for (let i = 0; i < 3; i++) {
        const px = x + w * (i - 1) * 0.095;
        c.box(px, y + 0.12, z - d * 0.15, w * 0.086, 0.23, d * 0.33, pale);
        c.box(px, y + 0.247, z - d * 0.15, w * 0.08, 0.085, d * 0.29, "#597077");
      }
    }
  } else {
    const inset = profile === "inset";
    const length = inset ? w * 0.74 : w,
      height = h * (swept ? 1.11 : inset ? 0.7 : 0.91);
    const centre = x + (inset ? (id % 2 ? 1 : -1) * 0.089 * w : 0);
    const foot = inset ? d * 0.93 : d;
    c.add(swept ? eaves : longHip, centre, y, z, length, height, foot, tile);
    c.box(
      centre,
      y + height,
      z,
      length * (swept ? 0.74 : 0.777),
      0.28,
      0.53,
      swept ? pale : "#874630",
    );
    c.box(centre, y + height + 0.16, z, length * (swept ? 0.75 : 0.78), 0.13, 0.36, tile);
    for (const s of [-1, 1]) {
      if (swept) {
        for (let i = 0; i < 3; i++)
          c.box(
            centre + s * (length * 0.35 + i * 0.73),
            y + height + 0.2 + i * i * 0.17,
            z,
            1.04,
            0.31,
            0.5,
            pale,
            0,
            s * (0.18 + 0.26 * i),
          );
      }
      c.box(centre, y + 0.03, z + s * foot * 0.5, length, 0.22, 0.19, pale);
      if (c.high) {
        c.box(centre, y - 0.16, z + s * foot * 0.501, length, 0.095, 0.12, "#6b4631");
        // Raised seams follow the slope from the cornice to the ridge.
        for (let j = -2; j <= 2; j++) {
          const dist = foot * 0.485;
          c.box(
            centre + length * 0.156 * j,
            y + height * 0.505,
            z + s * foot * 0.256,
            0.15,
            0.17,
            Math.hypot(height, dist),
            swept ? pale : "#d78a58",
            0,
            0,
            s * Math.atan2(height, dist),
          );
        }
      }
    }
    if (inset) {
      const ax = x + (id % 2 ? -1 : 1) * w * 0.413;
      c.box(ax, y + 0.45, z, w * 0.153, 0.91, d * 0.91, stone);
      c.box(ax, y + 0.996, z, w * 0.165, 0.22, d * 0.95, pale);
      c.box(ax, y + 1.165, z, w * 0.11, 0.18, d * 0.7, "#6f7370");
      for (const s of [-1, 1])
        c.box(ax, y + 1.31, z + d * 0.21 * s, w * 0.08, 0.36, d * 0.22, "#999f9b");
    }
  }
  c.rooftop = rooftop;
  c.lot = lot;
  return true;
}
