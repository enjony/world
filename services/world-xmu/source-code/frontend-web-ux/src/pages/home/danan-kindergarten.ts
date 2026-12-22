import { PlaneGeometry } from "three";
import { type Campus, round } from "./campus";
import { doors, pave, plinth } from "./college-kit";
import type { Outline } from "./geography";
import { terrainHeight } from "./relief";
import type { GuidedScene } from "./scene-guide";

// Campus map 389862 is inside OSM 560033648 (building=school). Keep the
// existing extruded shell, foundation, terrain and collision footprint. Its
// inferred 17 m height is a game constraint, not a measured elevation.
export const dananSite = [-534.35, -673.45, -Math.atan2(10.7, 22.8)] as const;
const [east, south, yaw] = dananSite;
const cos = Math.cos(yaw),
  sin = Math.sin(yaw);
function local(u: number, v: number) {
  return { x: east + u * cos + v * sin, z: south - u * sin + v * cos };
}
const base = terrainHeight(east, south);
const ground = (u: number, v: number) => {
  const p = local(u, v);
  return terrainHeight(p.x, p.z) - base;
};
const orange = "#bf583c",
  coral = "#db7850",
  brick = "#8a382b",
  cream = "#f5e8cb",
  stone = "#cdbfac",
  frame = "#d2d8c6",
  glass = "#315562",
  teal = "#277e6d",
  brass = "#ecb758";

function view(
  u: number,
  h: number,
  v: number,
  a: number,
  y: number,
  b: number,
  fov: number,
  light = 0,
): GuidedScene["views"][number] {
  const eye = local(u, v),
    aim = local(a, b);
  return [eye.x, base + ground(u, v) + h, eye.z, aim.x, base + y, aim.z, fov, light];
}

export const dananScene: GuidedScene = {
  id: "danan-kindergarten",
  name: "厦大幼儿园（大南）",
  aliases: ["大南幼儿园", "厦门大学幼儿园大南园区", "厦大幼儿园大南分园", "大南园区"],
  fitPortrait: true,
  area: "大南 · 国光楼旁",
  building: "厦门大学幼儿园大南园区",
  note: "从国光楼旁望向坡地，青绿色的平屋顶下是砖红色窗柱。厦大幼儿园在思明校区另有白城园区。外观参照校图绘制。",
  views: [
    view(16, 1.7, 38, 0, 8.4, 2.4, 44),
    view(-1.6, 1.7, 17.1, 0, 2.29, 6.2, 48, 3),
    view(27, 47, 36, 0, 7, 5, 46, 1),
  ],
};

// Dark clerestories sit behind deep reveals and a continuous sill. The
// retrofitted skin remains close to the original wall on all four sides.
function elevation(c: Campus, width: number, bays: number, front = false) {
  const pitch = width / bays;
  c.box(0, 8.11, 0, width, 17.66, 0.19, orange);
  c.box(0, 0.01, 0.08, width, 1.54, 0.16, stone);
  for (let i = 0; i <= bays; i++) c.box(i * pitch - width / 2, 8.64, 0.1, 0.36, 16.64, 0.29, coral);
  for (const [j, y] of [0, 5.43, 10.86].entries()) {
    c.box(0, y + 5.15, 0.1, width + 0.14, 0.15, 0.34, cream);
    for (let i = 0; i < bays; i++) {
      const x = (i + 0.5) * pitch - width / 2;
      if (front && j === 0 && i === Math.floor(bays / 2)) continue;
      const w = pitch - 0.55;
      c.box(x, y + 2.63, 0.085, w, 3.04, 0.118, (i + j) % 3 ? glass : "#426370");
      c.box(x, y + 1.07, 0.16, w + 0.16, 0.154, 0.28, cream);
      c.box(x, y + 4.21, 0.19, w + 0.3, 0.16, 0.32, brick);
      c.box(x, y + 3.4, 0.17, w, 0.089, 0.088, frame);
      c.box(x, y + 2.65, 0.185, 0.096, 3.04, 0.071, frame);
      if (c.high) {
        for (const side of [-1, 1])
          c.box(x + side * 0.27 * w, y + 2.3, 0.17, 0.059, 2.34, 0.069, frame);
        c.box(x, y + 4.32, 0.225, w + 0.4, 0.072, 0.34, cream);
      }
    }
  }
}

function entrance(c: Campus) {
  const start = ground(0, 6.1) - 0.12;
  doors(c, 0, start, 5.96, 3.01, 3.56 - start);
  for (const s of [-1, 1]) {
    const x = 3.38 * s,
      y = ground(x, 8.19) - 0.16;
    c.box(x, (3.85 + y) / 2, 8.19, 0.48, 3.85 - y, 0.48, orange);
    c.box(x, y + 0.42, 8.19, 0.63, 0.85, 0.63, stone);
    c.solid(x, 8.19, 0.63, 0.63, 4.48);
  }
  c.box(0, 3.69, 7.18, 7.56, 0.28, 2.95, cream);
  c.box(0, 3.72, 8.76, 6.44, 0.82, 0.14, "#235c4f");
  c.rooftop = true;
  c.box(0, 4.03, 7.2, 7.72, 0.41, 3.05, teal);
  c.rooftop = false;
  if (typeof document !== "undefined")
    c.sign("厦门大学幼儿园 · 大南", 0, 3.72, 8.846, 5.91, 0.65, "transparent", "#ffe5af");
}

function terraces(c: Campus) {
  // Adjacent decks share one landing level. Only the actual hard surfaces
  // enter the game's triangle index. The lower GLB cap remains in place.
  c.box(0, 16.86, 0, 25.76, 0.27, 12.26, brick);
  c.rooftop = true;
  c.box(0, 17.055, 0, 26.02, 0.21, 12.53, cream);
  for (const s of [-1, 1]) {
    c.box(s * 6.39, 17.21, 0, 12.54, 0.13, 11.92, s < 0 ? "#348875" : "#339079");
    for (const side of [-1, 1]) {
      c.box(s * 6.4, 17.28, side * 6.09, 12.84, 0.27, 0.19, cream);
      c.box(s * 12.81, 17.28, side * 3, 0.2, 0.27, 12.06 / 2, cream);
    }
    const u = s * 6.83,
      v = s * 2.65;
    c.box(u, 17.72, v, 1.78, 0.9, 2.35, orange);
    c.box(u, 18.22, v, 2, 0.13, 2.56, cream);
    c.box(u, 18.31, v, 1.72, 0.085, 2.28, "#396959");
  }
  c.box(0, 17.25, 0, 0.27, 0.2, 11.96, cream);
  c.rooftop = false;
  if (c.high) {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++)
        c.box(s * 6.83, 17.51 + k * 0.134, s * 2.65 + 1.2, 1.22, 0.072, 0.1, "#534844");
      for (let i = 1; i < 6; i++)
        c.box(s * (i * 2.06 + 0.16), 17.277, 0, 0.04, 0.012, 11.85, "#2d7461");
    }
  }
}

// The activity surface follows the hill down toward the street, including
// its rounded eastern end. No level slab or vertical step across the path.
export const dananYard: Outline = [
  [-13.4, 5.9],
  [11.9, 5.9],
  [18, 8],
  [18, 16],
  [11.9, 18.1],
  [2.6, 18.1],
  [2.6, 21.2],
  [-2.6, 21.2],
  [-2.6, 18.1],
  [-13.4, 18.1],
].map(([u, v]) => {
  const p = local(u!, v!);
  return [p.x, p.z];
});
function yard(c: Campus) {
  (c.scene.userData.pavedAreas ??= []).push(dananYard);
  const geo = new PlaneGeometry(1, 1, 34, 18).rotateX(-Math.PI / 2);
  const pos = geo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const v = 12 + pos.getZ(i) * 12.2;
    const end = 11.9 + Math.sqrt(Math.max(0, 6.1 ** 2 - (v - 12) ** 2));
    const u = -13.4 + (pos.getX(i) + 0.5) * (end + 13.4);
    pos.setXYZ(i, u, ground(u, v) + 0.051, v);
  }
  geo.computeVertexNormals();
  // Keep the play surface below the masonry shader's glass threshold.
  c.add(geo, 0, 0, 0, 1, 1, 1, "#a4bdc5");

  // Each section has a low curb and a sunlit cap. Keep a generous opening
  // on axis with the door and leave the driveway clear at both ends.
  const curb = (x: number, z: number, u: number, v: number) => {
    const p = local((x + u) / 2, (z + v) / 2);
    const width = Math.hypot(u - x, v - z);
    const a = ground(x, z),
      b = ground(u, v);
    const top = (a + b) / 2 + 0.68;
    const slope = Math.atan2(b - a, width);
    const length = Math.hypot(width, b - a);
    c.place(p.x, p.z, yaw - Math.atan2(v - z, u - x));
    c.box(0, top - 0.48, 0, length + 0.04, 0.96, 0.32, stone, 0, slope);
    c.box(0, top, 0, length + 0.07, 0.13, 0.42, cream, 0, slope);
    c.solid(0, 0, width, 0.42, 0.76);
  };
  for (const [a, b] of [
    [-13.4, -2.6],
    [2.6, 11.9],
  ] as const)
    for (let i = 0; i < 4; i++)
      curb(a + (i * (b - a)) / 4, 18.1, a + ((i + 1) * (b - a)) / 4, 18.1);
  for (let i = 0; i < 9; i++) {
    const a = (Math.PI * i) / 10,
      b = (Math.PI * (i + 1)) / 10;
    curb(
      11.9 + 6.1 * Math.sin(a),
      12 + 6.1 * Math.cos(a),
      11.9 + 6.1 * Math.sin(b),
      12 + 6.1 * Math.cos(b),
    );
  }
  c.place(...dananSite);
  for (const side of [-1, 1]) {
    const x = side * 2.67,
      y = ground(x, 18.1);
    c.box(x, y + 0.47, 18.1, 0.7, 1.26, 0.7, orange);
    c.box(x, y + 1.13, 18.1, 0.81, 0.13, 0.81, cream);
    c.solid(x, 18.1, 0.81, 0.81, 1.2);
  }

  pave(c, 0, 19.6, 4.54, 3.0, "#d3c4ab");
  for (const s of [-1, 1]) {
    const x = s * 8.52;
    const top = ground(x, 7.13) + 0.44;
    plinth(c, x, 7.13, 6.21, 1.16, top, stone);
    c.solid(x, 7.13, 6.21, 1.16, 1.24);
    c.box(x, top, 7.13, 5.88, 0.055, 0.89, "#674b37");
    for (let j = 0; j < 9; j++) {
      const px = x + (j - 4) * 0.64;
      c.add(
        round,
        px,
        top + 0.26,
        7.13,
        0.55,
        0.47 + 0.08 * Math.sin(5 * j),
        0.49,
        ["#63925a", "#82a664", "#597f4d"][j % 3]!,
        j * 1.72,
      );
      if (c.high && j % 3 !== 1)
        c.add(round, px, top + 0.57, 7.38, 0.114, 0.12, 0.113, j % 2 ? brass : "#ef9983");
    }
  }

  // Alternating inlaid stepping squares, fitted to the slope, are decorative.
  for (let k = 0; k < 8; k++) {
    const u = -8.8 + k * 0.7;
    const count = (k % 2) + 1;
    for (let j = 0; j < count; j++) {
      const v = 13.3 + (j - (count - 1) / 2) * 0.7;
      const pitch = Math.atan2(ground(u, v - 0.32) - ground(u, v + 0.32), 0.64);
      c.box(u, ground(u, v) + 0.066, v, 0.57, 0.012, 0.57, k % 3 ? cream : brass, 0, 0, pitch);
    }
  }
}

export function dananKindergarten(c: Campus) {
  const { ox, oz, axis, lot, finishKey, rooftop, base: previous } = c;
  c.lot = c.finishKey = "";
  c.base = base;
  c.rooftop = false;
  for (const s of [-1, 1]) {
    const long = local(0, s > 0 ? 5.75 : -5.82),
      end = local(s * 12.58, 0);
    c.place(long.x, long.z, yaw + (s < 0 ? Math.PI : 0));
    elevation(c, 25.14, 7, s > 0);
    c.place(end.x, end.z, yaw + (s * Math.PI) / 2);
    elevation(c, 11.61, 3);
  }
  c.place(...dananSite);
  entrance(c);
  terraces(c);
  yard(c);
  Object.assign(c, { ox, oz, axis, lot, finishKey, rooftop, base: previous });
}
