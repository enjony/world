import { Campus, post, round } from "./campus";
import { inscription, plinth } from "./college-kit";
import { GradedPaving } from "./graded-paving";
import { terrainHeight } from "./relief";
import { gardenRoof } from "./kindergarten-roofs";
import type { GuidedScene } from "./scene-guide";

import { floor, gate, site, steps } from "./kindergarten-steps";
import { kindergartenWall } from "./kindergarten-wall";

const storey = 3.58;
const stone = "#cfbca6";
const joint = "#a38d80";
const cream = "#f1e8db";
const wood = "#70372c";
const red = "#b7503e";
const rail = "#493330";
const dark = "#2b3940";
const front = -15.3;
const north = -8.7;
const south = 9.6;

export const kindergartenScene: GuidedScene = {
  id: "kindergarten",
  name: "厦大幼儿园",
  area: "白城",
  building: "厦门大学幼儿园 · 白城园区",
  note: "从海滨路的转弯处看，金字园名背后是两排逐级升高的红瓦屋檐。沿栏杆往海边望，环岛南路从挡墙下方经过。",
  views: [
    [-187.6, terrainHeight(-187.6, 176.7) + 1.72, 176.7, -166, floor + 4.9, 196.2, 47, 0],
    [-158.41, terrainHeight(-158.41, 178.4) + 1.7, 178.4, -154.43, floor + 2.05, 187.99, 49, 3],
    [-239, floor + 11.9, 219, -157.69, floor + 7.5, 204.8, 26, 1],
    [-211, floor + 35, 309, -143, floor + 1.6, 216, 42, 0],
  ],
};

function pier(c: Campus, x: number, y: number, z: number) {
  c.box(x, y + storey / 2, z, 0.56, storey, 0.57, stone);
  c.box(x, y + 0.22, z, 0.64, 0.44, 0.64, joint);
  c.box(x, y + storey - 0.55, z, 0.65, 0.16, 0.66, cream);
  if (c.high) {
    for (const h of [0.91, 1.57, 2.23, 2.89]) c.box(x, y + h, z, 0.571, 0.023, 0.581, joint);
  }
}

// A shadow gap between the continuous sill, the balustrade and the recessed
// glazing is especially visible along the seaward wing.
function bay(c: Campus, x: number, y: number, z: number, w: number, side: number) {
  const inset = z - side * 0.94;
  c.box(x, y + 1.77, inset, w - 0.15, 2.67, 0.15, dark);
  c.box(x, y + 2.98, inset + side * 0.1, w, 0.45, 0.12, red);
  c.box(x, y + 1.5, inset + side * 0.09, 0.13, 2.73, 0.18, wood);
  if (y === 0) c.support(x, 0.5, z, w, 0.64, 0.26, "#643e33");
  else c.box(x, y + 0.5, z, w, 0.64, 0.26, "#643e33");
  c.box(x, y + 1.07, z, w, 0.091, 0.19, rail);
  if (!c.high) return;
  for (const s of [-1, 1]) {
    c.box(x + s * w * 0.22, y + 1.59, inset + side * 0.11, 0.82, 2.3, 0.13, "#40505a");
    c.box(x + s * w * 0.31, y + 1.59, inset + side * 0.13, 0.085, 2.3, 0.16, wood);
  }
  for (const h of [0.36, 0.55, 0.74, 0.93])
    c.box(x, y + h, z + side * 0.16, w, 0.05, 0.095, "#94614a");
  for (const u of [-0.32, 0, 0.32]) c.box(x + u * w, y + 0.64, z, 0.065, 0.87, 0.18, rail);
}

function westernEnd(c: Campus, u: number, y: number, v: number, half: number, closed: boolean) {
  if (y === 0) c.support(u - 0.2, 1.65, v, 0.28, 3.12, 2 * half, closed ? stone : red);
  else c.box(u - 0.2, y + 1.65, v, 0.28, 3.12, 2 * half, closed ? stone : red);
  c.box(u - 0.46, y + 3.26, v, 0.94, 0.45, 2 * half + 0.72, cream);
  for (const s of [-1, 1]) {
    const z = v + s * half * 0.45;
    c.box(u - 0.41, y + 1.69, z, 0.17, 2.08, half * 0.61, closed ? joint : dark);
    const n = c.high ? 10 : 4;
    for (let i = 0; i < n; i++) {
      c.box(
        u - 0.52,
        y + 0.69 + ((i + 0.5) * 1.98) / n,
        z,
        0.18,
        0.85 / n,
        half * 0.6,
        closed ? cream : wood,
      );
    }
  }
  if (closed) {
    // Colored ceramic inserts on the two pale stone panels behind the name wall.
    // Simple original floral shapes stand in for the small marks in the photograph.
    const colors = ["#74a6a1", "#ea9952", "#b44437", "#8aaf5b", "#d58071"];
    for (const s of [-1, 1]) {
      for (let j = -1; j <= 1; j++) {
        const z = v + s * 2.76 + j * 1.34;
        const h = y + 2.34 + 0.11 * j * s;
        const color = colors[j + 2 + s]!;
        c.add(round, u - 0.89, h, z, 0.11, 0.22, 0.22, color);
        if (c.high) {
          for (let k = 0; k < 5; k++) {
            const a = k * ((2 * Math.PI) / 5);
            c.add(
              round,
              u - 0.87,
              h + 0.28 * Math.cos(a),
              z + 0.28 * Math.sin(a),
              0.075,
              0.15,
              0.15,
              color,
            );
          }
          c.add(round, u - 1, h, z, 0.055, 0.11, 0.11, "#f6db93");
        }
      }
    }
    for (const s of [-1, 1])
      if (y === 0) c.support(u - 0.6, 1.58, v + s * 2.76, 0.43, 3.24, 4.76, "#e7d6c5");
      else c.box(u - 0.6, y + 1.58, v + s * 2.76, 0.43, 3.24, 4.76, "#e7d6c5");
    if (c.high) {
      for (let j = -4; j <= 4; j++) {
        if (j) c.box(u - 0.825, y + 1.57, v + j * 1.12, 0.034, 3.21, 0.023, "#cbb69f");
      }
      for (const h of [0.56, 1.13, 1.7, 2.27, 2.84])
        for (const s of [-1, 1]) c.box(u - 0.83, y + h, v + s * 2.76, 0.035, 0.021, 4.76, joint);
    }
  }
}

function wing(c: Campus, shore: boolean) {
  const start = shore ? -33 : -49;
  const count = shore ? 9 : 12;
  const end = start + count * 6;
  const v = shore ? south : north;
  const d = shore ? 12.2 : 13.2;
  const w = end - start;
  const middle = (start + end) / 2;
  plinth(c, middle, v, w + 0.63, d + 0.6, 0.15, "#9b8e80");
  for (let i = 0; i < 4; i++) {
    const y = i * storey;
    const skip = Math.max(0, i - 1);
    const u = start + skip * 6;
    const span = end - u;
    const center = u + span / 2;
    c.box(center, y + storey / 2, v, span, storey, d - 2.28, "#845244");
    c.box(center, y + 0.08, v, span + 0.32, 0.19, d + 0.5, cream);
    westernEnd(c, u, y, v, d / 2, !i && !shore);
    for (const s of [-1, 1]) {
      const z = v + (s * d) / 2;
      c.box(center, y + storey - 0.21, z - s * 0.36, span + 0.65, 0.56, 1.57, cream);
      c.box(center, y + storey - 0.49, z - s * 0.39, span, 0.07, 1.38, joint);
      for (let j = skip; j <= count; j++) {
        const x = start + j * 6;
        pier(c, x, y, z);
        if (j === count || (!shore && s < 0 && !i && (j === 2 || j === 3))) continue;
        bay(c, x + 3, y, z, 6, s);
      }
    }
  }
  for (let j = 0; j < 3; j++) {
    const x0 = start + j * 6;
    const x1 = j === 2 ? end : x0 + 6;
    const level = (j + 2) * storey;
    gardenRoof(c, x0, x1, v, d, level, j === 2);
    c.solid((x0 + x1) / 2, v, x1 - x0 + 0.5, d + 0.6, level + 2);
  }
}

function connections(c: Campus) {
  // Only the exterior is modeled. Keep the inner court out of the walking route.
  c.solid(-2, 0.8, 54, 6, 2.5);
  for (const u of [-18, 23.8]) {
    const east = u > 0;
    const d = east ? 22.4 : 7;
    const w = east ? 8.7 : 5.1;
    const h = 3 * storey;
    c.solid(u, 0.6, w, d, h);
    c.box(u, h / 2 - 0.28, 0.6, w - 0.31, h + 0.56, d, "#ab6d53");
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        c.box(u - (s * w) / 2, i * storey + 1.64, 0.6, 0.16, 2.24, d - 0.4, dark);
        c.box(u, i * storey + 3.34, 0.6, w + 0.42, 0.5, d + 0.28, cream);
        if (east) bay(c, u, i * storey, 0.6 + (s * d) / 2, w, s);
      }
    }
    c.rooftop = true;
    c.box(u, h + 0.07, 0.6, w, 0.16, d, "#bc7357");
    c.rooftop = false;
  }
  const at = c.project(37.54, 0);
  c.place(at.x, at.z, site[2] + Math.PI / 2);
  c.solid(0, 0, 30.6, 18.5, 16.5);
  plinth(c, 0, 0, 30.6, 18.5, 0.23, joint);
  c.box(0, 7.15, 0, 30, 14.3, 16.84, "#be937a");
  for (let i = 0; i < 4; i++) {
    const y = i * storey;
    westernEnd(c, -14.92, y, 0, 8.8, i === 0);
    for (const s of [-1, 1]) {
      const z = s * 9.14;
      c.box(0, y + 3.31, z, 30.5, 0.53, 1.96, cream);
      for (let j = -15; j <= 15; j += 6) {
        pier(c, j, y, z);
        if (j !== 15) bay(c, j + 3, y, z, 6, s);
      }
    }
  }
  gardenRoof(c, -15, 15, 0, 18.54, 4 * storey, true);
  c.place(...site);
}

function entrance(c: Campus) {
  const p = new GradedPaving(c);
  // The short spur runs along the north façade. Each stripe and paving slab
  // is clipped to the ground triangles, including the bend at its west end.
  p.box(-13, 0, -22.6, 96, 0.055, 6.7, "#96918a");
  p.box(-17, 0.013, -17.6, 70, 0.055, 4.76, "#c5b8a4");
  p.box(-55, 0.007, -17.9, 10, 0.05, 7.1, "#aaa498");
  for (let i = -4; i <= 4; i++) p.box(-55.7, 0.041, -22.6 + i * 0.67, 3.68, 0.024, 0.34, "#f4eddb");
  p.finish();
  const { toe, run, count, width } = steps;
  for (let i = 0; i < count; i++) {
    const level = steps.level(i) - floor;
    const z = toe + (i + 0.5) * run;
    plinth(c, gate, z, width, run + 0.01, level, "#cdc0ad");
    c.box(gate, level, z - run / 2, width + 0.02, 0.039, 0.061, "#f2ebdd");
  }
  plinth(c, gate, -16.01, width - 0.04, 2, steps.top - floor, stone);
  for (const side of [-1, 1]) {
    const u = gate + side * (width / 2 + 0.085);
    plinth(c, u, -17.42, 0.17, 4.67, steps.top - floor + 0.09, stone);
    c.solid(u, -17.42, 0.17, 4.67, 0.93);
  }
  for (const s of [-1, 1]) {
    const x = gate + s * 3;
    c.box(x, 1.65, front, 5.6, 3.06, 0.15, wood);
    for (const j of [-1.5, -0.5, 0.5, 1.5]) {
      const u = x + j * 1.33;
      c.box(u, 1.35, front - 0.09, 1.23, 2.1, 0.088, "#364b52");
      c.box(u, 2.84, front - 0.09, 1.23, 0.61, 0.088, "#54717b");
      c.box(u - Math.sign(j) * 0.48, 1.38, front - 0.24, 0.056, 1.3, 0.065, "#e9b34f");
    }
    for (const j of [0, 1]) {
      const u = gate + s * (4.6 + 0.72 * j);
      c.add(post, u, 0.44, -16.14, 0.27, 0.49, 0.27, "#976044");
      c.add(round, u, 0.72, -16.14, 0.38, 0.25, 0.34, "#68804a");
      if (c.high)
        for (const a of [-0.17, 0, 0.17])
          c.add(round, u + a, 0.88, -16.04, 0.11, 0.11, 0.11, "#ce4638");
    }
  }
  const signX = gate - 6;
  c.box(signX, 1.8, front - 0.315, 0.56, 2.73, 0.084, "#e9d6b9");
  const pillar = c.project(signX, front - 0.365);
  c.place(pillar.x, pillar.z, site[2] + Math.PI);
  inscription(c, "厦大幼儿园", 0, 1.81, 0, 0.471, "#a92f20");
  c.place(...site);
  // Frosted canopy panes, pale metal frame and fine diagonal tension rods.
  c.box(gate, 3.42, -16.56, 13.03, 0.07, 2.56, "#96afb2");
  for (let j = -3; j <= 3; j++) {
    c.box(gate + j * 2.14, 3.36, -16.56, 0.095, 0.14, 2.78, "#e2dfd7");
    if (j % 2 === 0)
      c.box(gate + j * 2.14, 3.84, -16.53, 0.04, 0.041, 2.52, "#737578", 0, 0, -0.35);
  }
  c.box(gate, 3.42, -17.91, 13.18, 0.16, 0.087, cream);
}

function nameWall(c: Campus) {
  const center = c.project(-54.1, -9.7);
  c.place(center.x, center.z, site[2] - 2.55);
  c.base = terrainHeight(center.x, center.z);
  plinth(c, 0, 0, 8.3, 0.67, 1.87, "#623f34");
  c.solid(0, 0, 8.4, 0.74, 1.93);
  c.box(0, 1.919, 0, 8.47, 0.11, 0.8, "#875747");
  c.support(0, 0.21, 0.21, 8.58, 0.3, 0.62, joint);
  c.sign("厦 大 幼 儿 园", 0, 1.316, 0.35, 7.49, 0.995, "#00000000", "#f3cd7f");
  c.sign("Kindergarten of Xiamen University", 0, 0.66, 0.351, 7.48, 0.39, "#00000000", "#ebc483");
  c.base = undefined;
  for (let i = -7; i <= 7; i++) {
    c.add(round, i * 0.615, 0.31, 0.77, 0.52, 0.34, 0.43, i % 2 ? "#5e803e" : "#69884b");
    if (c.high) c.add(round, i * 0.615, 0.57, 0.82, 0.126, 0.082, 0.1, "#bd5c59");
  }
  c.place(...site);
  // A planted inside corner leaves the actual seven-metre road unobstructed.
  for (let j = 0; j < 21; j++) {
    const t = j / 20;
    c.add(
      round,
      -53 + 16.2 * t * t,
      0.96,
      -5.51 + 17 * t,
      1.52,
      1.54 + Math.sin(t * 19) * 0.18,
      1.3,
      j % 3 ? "#4d783d" : "#527f46",
    );
  }
  c.tree(-49.7, 6.68, false, 0.85);
  c.tree(-39.9, 12.07, false, 0.77);
  c.tree(-45, -30.3, false, 1.35);
  c.tree(-25, -29.8, false, 1.48);
  c.tree(14, -29.6, false, 1.35);
}

export function kindergarten(c: Campus) {
  const { ox, oz, axis, base, lot, finishKey, rooftop, seed } = c;
  c.lot = c.finishKey = "";
  c.seed = 1952;
  c.rooftop = false;
  c.place(...site);
  c.base = floor;
  wing(c, false);
  wing(c, true);
  connections(c);
  entrance(c);
  nameWall(c);
  kindergartenWall(c);
  Object.assign(c, { ox, oz, axis, base, lot, finishKey, rooftop, seed });
}
