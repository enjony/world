import { GradedPaving } from "./graded-paving";
import type { Campus } from "./campus";
import { westPortico } from "./science-portico";
import type { Outline } from "./geography";
import { terrainHeight } from "./relief";
import { science, southStair, westSquare, southSquare } from "./science-plan";
import { westStone } from "./science-stone";
import { walks } from "./walk-surfaces";

// Clip the original solid footprint to the recessed west doors and the east
// wall. Retain the irregular southern annex. Neither projected stair apron
// should act like a wall now that the hall faces the plaza.
export function scienceWalls(outline: Outline): Outline {
  const { x, z, yaw, door } = science;
  function clip(ring: Outline, limit: number, sign: number) {
    const depth = ([a, b]: number[]) =>
      ((a! - x) * Math.sin(yaw) + (b! - z) * Math.cos(yaw) - limit) * sign;
    const result: Outline = [];
    let a = ring.at(-1)!;
    for (const b of ring) {
      const from = depth(a),
        to = depth(b);
      if (from > 0 !== to > 0) {
        const t = from / (from - to);
        result.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
      if (to <= 0) result.push(b);
      a = b;
    }
    return result;
  }
  return clip(clip(outline, door, 1), -48.47, -1);
}

// OSM 1486350759 includes the flat apron under the law extension's lanterns.
// Open just the space between the two planters as far as the closed doors.
// The remainder of this irregular courtyard and both wings stay solid.
export function lawPortico(outline: Outline): Outline {
  const left = 311.9,
    right = 320.1,
    door = 294 - 1.04;
  return outline.flatMap(([x, z], i): Outline => {
    const [end, back] = outline[(i + 1) % outline.length]!;
    if (x < right || end > left || z < 287 || z > 289) return [[x, z]];
    const edge = (u: number) => z + ((back - z) * (u - x)) / (end - x);
    return [
      [x, z],
      [right, edge(right)],
      [right, door],
      [left, door],
      [left, edge(left)],
    ];
  });
}

export function gradeAt(c: Campus, u: number, v: number) {
  const { x, z } = c.project(u, v);
  return terrainHeight(x, z);
}

// Resolve a landing against the actual low edge. Sample across the tread,
// not at the building centre. A shallow crossfall can bury the first riser.
export function approach(
  c: Campus,
  u: number,
  lip: number,
  front: number,
  width: number,
  top: number,
  minCount: number,
  stone: string,
  rail?: (v: number, h: number, run: number, t: number) => void,
) {
  const base = c.base!;
  // On a steep crossfall a fixed apron can leave less than the length
  // of a shoe per tread. Extend down the slope and resample the new toe.
  // Limit the search in case a future survey is steeper than the stairs.
  let low = Infinity,
    count = minCount;
  for (let pass = 0; ; pass++) {
    low = Infinity;
    for (let k = 0; k <= 16; k++)
      low = Math.min(low, gradeAt(c, u + width * (k / 16 - 0.5), front));
    count = Math.max(minCount, Math.ceil((top - low) / 0.18));
    const end = lip + 0.25 * count;
    if (end <= front + 1e-6 || pass === 9) break;
    front = end;
  }
  const run = (front - lip) / count,
    rise = (top - low) / count;
  walks(c).flight(c, u, front, width, run, count, top, rise);
  for (let j = 0; j < count; j++) {
    const h = top - base - j * rise,
      v = lip + run * (j + 0.5);
    const bottom = low - base - 0.36;
    c.box(u, (h + bottom) / 2, v, width, h - bottom, run + 0.001, stone);
    c.box(u, h - 0.017, v + run * 0.5 - 0.023, width - 0.04, 0.037, 0.054, "#e1dcd1");
    rail?.(v, h, run, (j + 0.5) / count);
  }
  return { low, front };
}

// In the source survey the high gable faced east. The terrain pass turns
// the main hall, keeping the round southern wing on the Furong Road side.
export function scienceStairs(c: Campus) {
  const { x, z, yaw, door, lip, front } = science;
  c.place(x, z, yaw);
  const lot = c.lot;
  c.lot = "";
  entranceArea(c, "科学艺术中心", "Science and Art Center", 0, 57, 45, 34);
  const plaza = new GradedPaving(c);
  plaza.quad(westSquare, 0.0105, 0.043, "#ba9880");
  if (c.high) (c.scene.userData.pavedAreas ??= []).push(westSquare, southSquare);
  for (const side of [-1, 1]) {
    for (const u of [...science.bands, 15.7])
      plaza.box(side * u, 0.012, 67, 0.25, 0.006, 11.94, "#827567");
    for (let i = 0; i < 5; i++)
      plaza.box(side * (2.66 + i * 3.14), 0.013, 67, 0.025, 0.006, 11.94, "#a07f68");
  }
  for (let j = 0; j < 7; j++)
    plaza.box(0, 0.016, front + 0.09 + j * 1.64, 37.57, 0.006, 0.033, "#927765");
  plaza.finish();
  const top = science.apron + science.risers * science.rise;
  // The shifted north edge of the hall is just outside the coarse OSM
  // outline. Leave the recessed portico, including every bay, walkable.
  c.solid(0, (door - 47.75) / 2, 43.1, door + 47.75, 15.14);
  walks(c).landing(c, 0, (door + lip) / 2, 44.12, lip - door, top);
  westStone(c, top);
  westPortico(c, top);
  // Fill the joint between the translated hall and the unchanged south wing.
  c.support(23.48, 5.53, 9.36, 4.04, 11.06, 72.13, "#99624b");
  c.box(23.48, 11.18, 9.36, 4.04, 0.26, 72.69, "#ccc8bd");
  c.solid(23.48, 9.36, 4.04, 72.13, 11.3);
  southEntrance(c, top);
  c.place(x, z, yaw);
  c.lot = lot;
}

// A different stair is visible on the university's hand-drawn map. It
// leads north from Furong Road, not along the west facade to the AED pin.
// The dimensions are fitted between two windows of the original annex.
function southEntrance(c: Campus, top: number) {
  const { x, z, yaw, u, door, lip, front } = southStair;
  c.place(x, z, yaw);
  const y = top - c.base!;
  const half = 3.8;
  entranceArea(c, "科艺中心侧梯", "Science and Art Center · South Stairs", u, 39, 13, 20);
  const paving = new GradedPaving(c);
  paving.quad(southSquare, 0.013, 0.058, "#b59c88");
  for (const s of [-1, 1]) {
    const edge = 45.33 - s * 1.1;
    paving.box(u + s * 3.4, 0.015, (edge + 42.2) / 2, 0.13, 0.009, edge - 42.2, "#8a735d");
  }
  paving.finish();
  const length = lip - door;
  c.support(u, y - 0.2, door + length / 2, 8.73, 0.4, length, "#ad9f89");
  walks(c).landing(c, u, door + length / 2, 8.73, length, top);
  c.solid(u, door - 0.27, 8.7, 0.58, 9);
  c.box(u, y + 1.79, door - 0.19, 8.76, 3.59, 0.36, "#a05840");
  c.box(u, y + 3.64, door + 0.81, 9.02, 0.28, 2.86, "#ddd6c2");
  c.box(u, y + 3.22, door + 0.01, 5.19, 0.65, 0.07, "#684839");
  c.sign("科学艺术中心 · 南门", u, y + 3.22, door + 0.05, 5, 0.54, "#684839", "#f3ebd7");
  for (const s of [-1, 1]) {
    c.box(u + s * 1.07, y + 1.41, door + 0.018, 2.1, 2.82, 0.091, "#374953");
    c.box(u + s * 0.16, y + 1.22, door + 0.105, 0.057, 0.69, 0.07, "#d2b174");
    c.box(u + s * 2.23, y + 1.7, door + 0.13, 0.27, 3.48, 0.34, "#dddad0");
    c.solid(u + s * (half + 0.23), (front + door) / 2, 0.52, front - door, 4.4);
    c.support(
      u + s * (half + 0.23),
      y / 2 + 0.41,
      door + length / 2,
      0.55,
      y + 0.82,
      length,
      "#bab4a6",
    );
    c.box(u + s * (half + 0.23), y + 0.86, door + length / 2, 0.62, 0.12, length, "#e0dacd");
  }
  const { low } = approach(c, u, lip, front, 2 * half, top, 30, "#afa797", (v, h, run) => {
    for (const s of [-1, 1])
      c.box(u + s * (half + 0.23), (h + 0.82 - 1.6) / 2, v, 0.55, h + 2.42, run + 0.002, "#bab4a6");
  });
  const tilt = Math.atan2(top - low, front - lip);
  for (const s of [-1, 1])
    c.box(
      u + s * (half + 0.23),
      y - (top - low) / 2 + 0.91,
      (lip + front) / 2,
      0.62,
      0.18,
      Math.hypot(front - lip, top - low),
      "#e0dacd",
      0,
      0,
      tilt,
    );
}

export function entranceArea(
  c: Campus,
  name: string,
  en: string,
  u: number,
  v: number,
  w: number,
  d: number,
) {
  const outline: Outline = [];
  for (const [s, t] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    const p = c.project(u + (s * w) / 2, v + (t * d) / 2);
    outline.push([p.x, p.z]);
  }
  c.game.areas.push({ name, en, outline, rebuilt: true });
}
