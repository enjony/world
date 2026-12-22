import { BufferGeometry, Float32BufferAttribute } from "three";
import { type Campus, post, round } from "./campus";
import { buildLot, climbYard, gradedWalk, siteView as view } from "./mapped-lots";
import { shadeTree, hedge } from "./postcard-garden";
import { terrainHeight } from "./relief";
import type { GuidedScene } from "./scene-guide";

// The sports department distinguishes this tower from the old Mingpei wall.
// The campus aerial puts it across Lingyun Road from the water works. The
// height profile, holds and roof supports are estimates for the game.
export const wallRoofs = [[-260, -766, 1.3]] as const;
const [x, z, yaw] = wallRoofs[0];
const at = (u: number, v: number): [number, number] => [
  x + Math.cos(yaw) * u + Math.sin(yaw) * v,
  z - Math.sin(yaw) * u + Math.cos(yaw) * v,
];
export const climbingScene: GuidedScene = {
  id: "climbing",
  name: "攀岩基地",
  aliases: ["思源谷攀岩场", "攀岩墙", "攀岩中心", "攀岩场", "厦大攀岩基地"],
  area: "思源谷北 · 凌云路",
  building: "攀岩墙 · 山道闸门南侧",
  note: "过了通往高尔夫练习场的岔路，抬头看路西侧的红白岩壁。体育教学部资料里，明培馆旁的是旧址。这里的岩点和线路为游戏示意。",
  fitPortrait: true,
  views: [
    view(...at(-12, 24), 4.1, x, z, 6.64, 55),
    view(...at(5.1, 11.3), 1.86, ...at(1.1, 3.4), 6.37, 68, 3),
    view(-186, -703, 45, -249, -761, 3.7, 48, 1),
  ],
};
const grey = "#414b50",
  white = "#eae7dc",
  pink = "#b43055",
  blue = "#26839d",
  ivory = "#f8f0de";
const levels = [0.08, 2.72, 5.69, 8.21, 10.22, 12.5, 14.24];
const faces = [
  [2.82, 2.32, 2.31, 3.15, 3.15, 4.33, 4.4],
  [2.64, 2.24, 2.64, 3.57, 3.27, 3.27, 4.54],
  [2.47, 2.51, 2.64, 2.68, 3.22, 3.41, 3.76],
  [2.36, 2.51, 2.44, 2.58, 2.72, 2.9, 3.26],
  [2.44, 2.49, 2.39, 2.97, 3.68, 3.69, 4.21],
  [2.71, 2.23, 2.28, 2.61, 3.48, 3.52, 4.27],
];
const holds = ["#215f93", "#d89a29", "#704054", "#586650", "#af4239", "#615b81"];
const rear = -3.46,
  w = 2.48;

// Fold a closed cheek into each adjoining lane. Both the overhangs and
// handholds follow the same depth profile so none hover over the surface.
function panels(c: Campus) {
  const parts = new Map<string, number[]>();
  type P = [number, number, number];
  const quad = (paint: string, a: P, b: P, d: P, e: P) => {
    let p = parts.get(paint);
    if (!p) parts.set(paint, (p = []));
    p.push(...a, ...b, ...d, ...a, ...d, ...e);
  };
  for (const [i, depth] of faces.entries()) {
    const u = (i - 2.5) * w,
      a = u - w / 2,
      b = u + w / 2;
    const side = i === 0 || i === 5;
    const base = side ? pink : i === 2 ? blue : i === 4 ? pink : ivory;
    for (let j = 1; j < levels.length; j++) {
      const lo = levels[j - 1]!,
        hi = levels[j]!,
        s = depth[j - 1]!,
        t = depth[j]!;
      const cut = (k: number) => a + w * (0.3 + 0.19 * Math.cos(i + k * 1.12));
      const l = cut(j - 1),
        r = cut(j);
      const fill = (i === 0 && j === 4) || (i === 5 && j < 3) ? pink : white;
      quad(base, [a, lo, s], [l, lo, s], [r, hi, t], [a, hi, t]);
      quad(fill, [l, lo, s], [b, lo, s], [b, hi, t], [r, hi, t]);
      if (i === 0) quad("#97344a", [a, lo, rear], [a, lo, s], [a, hi, t], [a, hi, rear]);
      if (i === faces.length - 1) quad(pink, [b, lo, s], [b, lo, rear], [b, hi, rear], [b, hi, t]);
      else {
        const next = faces[i + 1]!;
        const p: P = [b, lo, s],
          q: P = [b, lo, next[j - 1]!],
          r: P = [b, hi, next[j]!],
          v: P = [b, hi, t];
        quad(grey, p, q, r, v);
        quad(grey, q, p, v, r);
      }
      const tilt = Math.atan2(t - s, hi - lo);
      const length = Math.hypot(hi - lo, t - s);
      c.box(a, (lo + hi) / 2, (s + t) / 2 + 0.008, 0.034, length, 0.023, "#82796e", 0, 0, tilt);
      c.box(u, hi, t + 0.012, w, 0.024, 0.023, "#928b81");
      for (let n = 0; n < (c.high ? 8 : 4); n++) {
        const k = 1.7283 * n + j * 6.8 + i * 5.413,
          alpha = (n + 0.45) / (c.high ? 8 : 4);
        const pu = u + 0.944 * Math.cos(k),
          pv = s + (t - s) * alpha;
        const size = 0.095 + 0.038 * Math.sin(k * 4.185);
        const clr = holds[(n + i * 2 + j) % holds.length]!;
        c.add(
          round,
          pu,
          lo + (hi - lo) * alpha,
          pv + 0.058,
          size * 1.36,
          size,
          0.13,
          clr,
          k * 0.15,
          k,
          tilt,
        );
      }
    }
    const top = levels.at(-1)!,
      v = depth.at(-1)!;
    quad(grey, [a, top, v], [b, top, v], [b, top, rear], [a, top, rear]);
    quad(
      i % 2 ? white : "#c6baaf",
      [b, 0.08, rear],
      [a, 0.08, rear],
      [a, top, rear],
      [b, top, rear],
    );
    c.box(u, top + 0.13, 0, 0.13, 0.35, 7.39, grey);
    if (c.high) c.add(post, u, 7.09, v + 0.303, 0.017, 14, 0.017, "#eed8b1");
  }
  for (const [color, vertices] of parts) {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    geo.computeVertexNormals();
    c.add(geo, 0, 0, 0, 1, 1, 1, color);
  }
  c.solid(0, -0.36, w * faces.length, 6.19, 14.55);
}

function canopy(c: Campus) {
  for (const sign of [-1, 1]) {
    for (let j = -3; j <= 3; j++) {
      c.add(post, 2.42 * j, 14.92, sign * 3, 0.064, 1.5, 0.064, grey);
      c.box(2.42 * j, 15.22, sign * 1.6, 0.11, 0.115, 4.56, grey, 0, 0, sign * 0.27);
    }
    c.box(0, 14.47, sign * 3, 15.97, 0.12, 0.12, grey);
    c.box(0, 15.45, sign * 3, 16.91, 0.14, 0.21, grey);
    c.rooftop = true;
    c.box(0, 15.98, sign * 2.695 + 0.19, 17.76, 0.19, 5.57, "#536267", 0, 0, sign * 0.17);
    c.rooftop = false;
    for (let j = -6; j <= 6; j++)
      c.box(j * 1.4, 16.086, sign * 2.695 + 0.19, 0.063, 0.062, 5.55, "#758283", 0, 0, sign * 0.17);
  }
  c.box(0, 16.52, 0.19, 18, 0.137, 0.24, grey);
}

export function climbingWall(c: Campus) {
  buildLot(c, () => {
    c.game.areas.push({
      name: climbingScene.name,
      en: "Climbing",
      outline: climbYard,
      rebuilt: true,
    });
    c.place(x, z, yaw);
    c.base = terrainHeight(x, z);
    c.support(0, -0.054, 0, 15.6, 0.282, 7.1, "#aca18c");
    c.box(0, 0.037, 6.42, 18.6, 0.105, 8.33, "#429aaf");
    for (let j = -5; j <= 5; j++) c.box(j * 1.72, 0.095, 6.5, 0.043, 0.013, 8.11, "#336f80");
    panels(c);
    canopy(c);
    const atGate = at(-10, 9.55);
    c.place(...atGate, yaw + 0.32);
    c.base = terrainHeight(...atGate);
    c.support(0, 0.68, 0, 3.15, 1.52, 0.42, "#797869");
    c.box(0, 0.95, 0.22, 2.98, 0.84, 0.12, grey);
    if (typeof document !== "undefined")
      c.sign("攀岩基地", 0, 0.96, 0.288, 2.56, 0.57, "transparent", "#fff9e6");
    c.solid(0, 0, 3.21, 0.55, 1.53);
    c.place();
    c.base = undefined;
    gradedWalk(c, [[-228, -752], [-238, -756], at(0, 11.55), at(0, 10.38)], 2.6, "#b5aa93");
    shadeTree(c, -246, -779, 1.23);
    shadeTree(c, -237, -738, 1.38);
    shadeTree(c, -264, -747, 1.22);
    hedge(c, -263, -749, 10, 2, 0.83);
    hedge(c, -249, -778, 7, 1, 1.05);
  });
}
