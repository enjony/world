import { nanguangRooms } from "./nanguang-dining";
import * as T from "three";
import { Campus, post } from "./campus";
import recreation from "../../../../../data/osm/recreation.json" with { type: "json" };
import { canteen, groveName } from "./nanguang-plan";
import { GradedPaving } from "./graded-paving";
import { map, distanceToSegment, type Outline } from "./geography";
import { standFrame, standPoint } from "./shangxian";
import { surfaceRoads } from "./paving";

const glass = "#45606a",
  steel = "#b4b1a7",
  lime = "#eeeade",
  brick = "#ac6445";
const fanlight = new T.CircleGeometry(1, 16, 0, Math.PI);

// The XMU Catering photo shows four paired windows over a red letter sign,
// a stepped entry and a short side ramp. Dimensions follow the east gable.
function diningEntrance(c: Campus) {
  const { x, z, yaw, width, base, rise, half, bottom, landing, rampBase, rampStart } = canteen;
  c.place(x, z, yaw);
  c.base = base;
  const p = new GradedPaving(c);
  p.box(0, -0.023, 5.5, width + 1.7, 0.084, 11.35, "#aaa89e");
  p.finish();
  const doorway = 2.1;
  c.box(0, 7.96, 0.096, width, 7.76, 0.35, lime);
  for (const s of [-1, 1]) {
    const w = width / 2 - doorway;
    const u = s * (doorway + w / 2);
    c.support(u, 2.04, 0.096, w, 4.08, 0.35, lime);
    c.solid(u, 0.14, w, 0.52, 11.8);
    c.support(u, 0.68, 0.273, w, 1.36, 0.132, brick);
  }
  c.box(0, 11.57, 0.243, width + 0.25, 0.55, 0.26, brick);
  c.box(0, 11.27, 0.227, width + 0.52, 0.22, 0.58, "#e8dac0");
  c.box(0, 5.46, 0.247, width + 0.04, 0.61, 0.142, "#bb6a41");

  c.sign("南 光 餐 厅", 0, 6.36, 0.305, 5.76, 1.16, "transparent", "#b01d17");
  function sash(u: number, y: number, w: number, h: number) {
    c.box(u, y, 0.31, w + 0.24, h + 0.23, 0.11, "#b7b3a4");
    c.box(u, y, 0.394, w, h, 0.105, glass);
    c.box(u, y - h / 2 - 0.09, 0.391, w + 0.36, 0.12, 0.37, "#e3d9bd");
    c.box(u, y, 0.46, 0.065, h, 0.044, steel);
    c.box(u, y + h * 0.208, 0.463, w, 0.072, 0.05, steel);
    if (c.high)
      for (const side of [-1, 1])
        c.box(u + side * w * 0.483, y - 0.14, 0.46, 0.062, h - 0.32, 0.058, "#d1c9b9");
  }
  for (const u of [-5.25, -1.75, 1.75, 5.25]) {
    sash(u, 8.48, 1.93, 2.49);
    c.add(fanlight, u, 10.17, 0.311, 1.15, 1, 1, "#b4a893");
    c.add(fanlight, u, 10.17, 0.328, 1.01, 0.88, 1, glass);
    c.box(u, 10.6, 0.343, 0.06, 0.85, 0.06, steel);
    c.box(u, 10.14, 0.346, 2.25, 0.105, 0.17, steel);
  }
  for (const s of [-1, 1]) {
    sash(s * 5.04, 2.97, 1.98, 2.91);
    if (c.high)
      for (let i = -3; i <= 3; i++)
        c.box(s * 5.04 + i * 0.232, 2.97, 0.54, 0.025, 2.9, 0.025, steel);
    c.box(s * 2.23, 2.07, 0.34, 0.26, 3.85, 0.4, lime);
    c.box(s * 1.98, 1.66, -0.42, 0.128, 2.82, 1.58, "#36545d");
    c.box(s * 1.88, 1.52, -0.88, 0.067, 0.72, 0.083, steel);
    c.solid(s * 2.02, -0.4, 0.24, 1.72, 3.14);
  }
  nanguangRooms(c, doorway);
  c.box(0, 4.2, 0.37, 4.79, 0.28, 0.62, lime);
  c.box(0, 3.52, 0.423, 4.21, 0.9, 0.12, "#344044");
  c.sign("入 口", 0, 3.52, 0.514, 1.93, 0.84, "#b13323", "#ffdc80");
  const terra = "#b47858";
  for (const [d, h] of [
    [bottom, rise],
    [landing, 2 * rise],
  ] as const)
    c.support(0, h - 0.19, d / 2, half * 2, 0.38, d, terra);
  const length = -half - rampStart;
  const high = 2 * rise,
    low = rampBase - base;
  const mid = (rampStart - half) / 2,
    angle = Math.atan2(high - low, length);
  const slope = Math.hypot(high - low, length);
  c.box(mid, (high + low) / 2 - 0.105, landing / 2, slope, 0.21, landing, "#a89381", 0, angle);
  for (let i = 0; i <= 4; i++) {
    const h = low + ((high - low) * i) / 4;
    c.add(
      post,
      rampStart + (i * length) / 4,
      h + 0.41,
      landing + 0.015,
      0.035,
      0.88,
      0.035,
      "#858884",
    );
  }
  for (const y of [0.23, 0.55, 0.85])
    c.box(mid, (high + low) / 2 + y, landing + 0.015, slope, 0.047, 0.051, steel, 0, angle);
  c.solid(mid, landing + 0.015, length, 0.09, 1.1);
  c.base = undefined;
  c.place();
}

// Keep clear lanes into both residences and along the lower dining path.
// Canopy extent is inferred from imagery, not surveyed individual trees.
function hillside(c: Campus) {
  const seed = c.seed;
  c.seed = 751;
  const roads = surfaceRoads.filter(
    ([, , b, line]) => !b && line.some(([x, z]) => x > -950 && x < -335 && z > -150 && z < 196),
  );
  const clear = (x: number, z: number) => {
    if (standFrame(x, z) || c.game.solid(x, z, 2.7)) return false;
    if (
      roads.some(([, w, , line]) =>
        line.some((pt, i) => i > 0 && distanceToSegment(x, z, line[i - 1]!, pt) < w / 2 + 2.1),
      )
    )
      return false;
    return true;
  };
  for (const [x, z, w, d, n] of [
    [-586, -55, 86, 41, 71],
    [-674, -65, 66, 31, 33],
    [-463, -64, 57, 38, 20],
    [-784, -66, 28, 57, 13],
    [-628, 5, 23, 25, 8],
    [-863, 2, 78, 32, 12],
    [-600, 59, 39, 30, 12],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const a = x + c.rnd() * w,
        b = z + c.rnd() * d;
      if (clear(a, b)) c.tree(a, b, false, 0.96 + c.rnd() * 0.66);
    }
  }
  for (const [id, w, , path] of map.roads) {
    if (![301007738, 301007740, 301007743, 301007744, 151338236, 425104201].includes(id)) continue;
    for (let k = 1; k < path.length; k++) {
      const [x, z] = path[k - 1]!,
        [u, v] = path[k]!;
      const dist = Math.hypot(u - x, v - z);
      for (const side of [-1, 1])
        for (let s = 4 + c.rnd() * 4; s < dist - 2; s += 8 + c.rnd() * 4) {
          const offset = side * (w / 2 + 2.9 + c.rnd() * 1.65);
          const a = x + ((u - x) * s - (v - z) * offset) / dist,
            b = z + ((v - z) * s + (u - x) * offset) / dist;
          if (clear(a, b)) c.tree(a, b, false, 0.97 + c.rnd() * 0.45);
        }
    }
  }
  for (let s = 134; s < 181; s += 5.6) {
    const { x, z } = standPoint(s, -7.3);
    if (clear(x, z)) c.tree(x, z, true, 1.19);
  }
  c.seed = seed;
}

export function nanguang(c: Campus) {
  const { base, lot, axis, ox, oz } = c;
  c.lot = "";
  diningEntrance(c);
  hillside(c);
  // A descriptive name for the wooded slope on either side of the steps.
  c.game.areas.push({
    name: groveName,
    en: "Nanguang Grove",
    outline: recreation.park.w301007741.outer[0] as Outline,
    rebuilt: true,
  });
  c.place(ox, oz, axis);
  c.lot = lot;
  c.base = base;
}
