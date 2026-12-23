import { terrainHeight } from "./relief";
import type { Campus } from "./campus";
import { approach } from "./campus-approaches";
import { classroom } from "./classroom";
import { GradedPaving } from "./graded-paving";
import { Finishes, fitOut, lettering } from "./interior-finish";
import { along, apartments, haiyun, schools, type School } from "./public-places";
import { partition, rail, slab, stairFlight } from "./stairwell";
import { walks } from "./walk-surfaces";

const front = -3.34,
  start = -3.64,
  end = -9.72,
  well = 1.74;
const ivory = "#e8e2d3",
  skirting = "#928e7e",
  metal = "#3c5357",
  stone = "#a6a090";
export const schoolLots = new Map(schools.map((s) => [s.lot, s]));

// On either side of the void a door from the stair landing and one from
// the gallery open into each teaching room. Preserve a continuous aisle
// straight ahead from the threshold. Keep the sides of the flight solid.
function rooms(c: Campus, skin: Finishes, s: School, level: 1 | 2, back: number) {
  const { rise: h, width } = s,
    half = width / 2,
    y = h * (level - 1),
    cap = y + h;
  const count = width >= 43 ? 2 : 1;
  const span = (half - 0.22 - 2) / count;
  const floor = walks(c);
  const stairRooms = 200 + count + "、" + (201 + count);
  floor.room(
    c,
    -half,
    half,
    front,
    0.28,
    y,
    level === 1 ? "中间上楼 · 两侧教室" : "从 " + stairRooms + " 教室通往楼梯",
  );
  if (level === 2) floor.room(c, -2, 2, back, end, y, "两侧进教室 · 楼梯通一楼");
  for (const side of [-1, 1]) {
    for (let k = 0; k < count; k++) {
      const a = 2 + k * span,
        b = a + span;
      const num = side < 0 ? count - k : count + k + 1;
      const code = String(level * 100 + num);
      const l = side < 0 ? -b : a,
        r = side < 0 ? -a : b;
      classroom(c, skin, side, l, r, front, back, y, h, code, s.course);
      const x = side * a;
      // A transverse passage at the head of the stair gives direct access
      // from the 2F landing. The 1F enclosure protects the underside.
      const open = level === 2 && k === 0;
      const rear = open ? end : back;
      const exit =
        level === 1
          ? "沿中间过道回连廊"
          : open
            ? "黑板旁通楼梯"
            : "经连廊去 " + (side < 0 ? 200 + count : 201 + count) + " 下楼";
      floor.room(c, l, r, back, front, y, s.course + " · " + exit, { code });
      partition(c, [x - 0.112, x + 0.112, rear, front], y, cap, ivory);
      c.box(x, y + 0.116, (rear + front) / 2, 0.255, 0.231, front - rear, skirting);
      if (open) {
        partition(c, [x - 0.1, x + 0.1, back, end], y + 2.61, cap, ivory);
        lettering(
          c,
          code + "  教室",
          x - side * 0.114,
          y + 2.847,
          (end + back) / 2,
          1.32,
          0.349,
          "#255d57",
          "#fffcea",
          (-side * Math.PI) / 2,
        );
      }
    }
    const x = side * (half - 0.112);
    partition(c, [x - 0.112, x + 0.112, -s.depth, front], y, cap, ivory);
    if (level === 1) {
      c.box(side * 1.93, 1.41, front + 0.08, 0.26, 2.82, 0.29, metal);
      c.box(side * 2.72, 1.66, front + 0.136, 0.91, 1.04, 0.076, "#b28763");
      c.box(side * 2.72, 1.64, front + 0.182, 0.792, 0.896, 0.03, ivory);
      lettering(c, "课 程 表", side * 2.72, 1.952, front + 0.201, 0.61, 0.167, ivory, metal);
      for (let i = 0; i < 5; i++)
        c.box(side * 2.72, 1.788 - i * 0.117, front + 0.201, 0.63, 0.042, 0.012, "#9c9586");
    }
    for (let i = 0; i < count; i++) {
      const x = side * (2 + (i + 0.5) * span);
      c.box(x, cap - 0.273, -1.68, 2.44, 0.131, 0.344, skirting);
      c.box(x, cap - 0.343, -1.68, 2.37, 0.04, 0.27, "#fff5d1");
    }
  }
  partition(c, [-2, 2, back - 0.1, back + 0.1], y, y + 0.86, ivory);
  skin.window(c, -2, 2, back, y + 0.86, cap - 0.38);
  partition(c, [-2, 2, back - 0.1, back + 0.1], cap - 0.38, cap, ivory);
  if (back > -s.depth + 0.55) {
    // The deeper Jiageng block has a daylit rear bay. Light reaches the
    // lecture rooms through two layers of glass, with actual parallax.
    const z = 0.1 - s.depth;
    partition(c, [-half, half, z - 0.1, z + 0.1], y, y + 0.93, ivory);
    skin.window(c, -half, half, z, y + 0.93, cap - 0.55, 2.1);
    partition(c, [-half, half, z - 0.1, z + 0.1], cap - 0.55, cap, ivory);
    skin.floor(c, -half, half, z, back, y, "#cdc9bd", 1);
    for (let i = -3; i <= 3; i++) c.box(i * 7.2, y + h / 2, z + 0.42, 0.52, h, 0.58, ivory);
  }
}

function classroomStairs(c: Campus, skin: Finishes, s: School) {
  const { depth, rise: h, width } = s,
    half = width / 2;
  const back = -Math.min(12.88, depth - 0.13);
  slab(c, 1, 0, [-half, half, -depth, 0.44], stone, s.footing ?? 1.68);
  skin.floor(c, -half, half, front, 0.44, 0, "#bcb3a2", 0);
  skin.floor(c, -2, 2, back, front, 0, "#d2cec4", 1);
  for (const side of [-1, 1]) {
    const l = side < 0 ? -half : well,
      r = side < 0 ? -well : half;
    slab(c, 2, h, [l, r, end, start], ivory);
  }
  slab(c, 2, h, [-half, half, start, 0.28], ivory);
  slab(c, 2, h, [-half, half, -depth, end], ivory);
  skin.floor(c, -half, half, front, 0.28, h, "#cec9bd", 1);
  skin.floor(c, -2, 2, back, end, h, "#d2cabb", 1);
  skin.floor(c, -2, 2, start, front, h, "#d2cabb", 1);
  // The landing at the top has an unobstructed strip wide enough for a
  // walker to turn sideways. Do not add wall geometry across the top riser.
  stairFlight(c, 1, 0, start, end, well * 2, 0, h, Math.ceil(h / 0.18));
  partition(c, [-2, 2, end - 0.18, end], 0, h - 0.19, ivory);
  rail(c, h, 0, start + 0.086, 3.75, true);
  for (const side of [-1, 1]) {
    const x = side * 1.856;
    rail(c, h, x, (start + end) / 2, start - end);
    c.box(x, 1.4 * h, (start + end) / 2, 0.061, 0.064, start - end, metal);
  }
  rooms(c, skin, s, 1, back);
  rooms(c, skin, s, 2, back);
  // Suspended directions on the approach, and on the back of the beam
  // when descending. The landing remains open to daylight.
  c.box(0, 2.962, front, 3.88, 0.502, 0.184, metal);
  lettering(c, "↑  二 楼    ·    教 室  ↔", 0, 2.962, front + 0.099, 3.66, 0.421, metal);
  lettering(
    c,
    "一 楼   ·   出 口  ↓",
    0,
    2.962,
    front - 0.099,
    3.66,
    0.421,
    metal,
    "#eaf7d6",
    Math.PI,
  );
  c.box(0, h + 2.57, back + 0.121, 3.56, 0.52, 0.12, metal);
  lettering(c, "←  教 室    2F    教 室  →", 0, h + 2.57, back + 0.19, 3.49, 0.46, metal);
  lettering(
    c,
    "↓  一 楼 出 口",
    0,
    h + 0.735,
    start - 0.044,
    1.92,
    0.345,
    "#246651",
    "#eeffdf",
    Math.PI,
  );
  // A weather rail and a real upper gallery with a continuous view out.
  partition(c, [-half, half, -0.17, 0.08], h, h + 0.377, stone);
  skin.window(c, -half, half, -0.062, h + 0.377, 2 * h - 0.44, 1.77);
  partition(c, [-half, half, -0.17, 0.08], 2 * h - 0.44, 2 * h, ivory);
  c.box(0, h + 1.034, 0.036, width, 0.11, 0.117, metal);
  for (const side of [-1, 1]) {
    const x = side * (half - 0.124);
    partition(c, [x - 0.12, x + 0.12, front, 0.28], h, 2 * h, ivory);
  }
  c.box(0, 2 * h - 0.068, -depth / 2, width, 0.132, depth + 0.44, ivory);
}

function portico(c: Campus, s: School) {
  const { width: w, rise: h, color } = s,
    half = w / 2;
  const inherited = s === apartments;
  const bays = Math.round(w / 5.19) | 1;
  if (!inherited)
    for (let i = 0; i <= bays; i++) {
      const x = (w - 0.762) * (i / bays - 0.5);
      c.box(x, h - 0.27, 0.01, 0.85, 0.4, 0.98, ivory);
      c.box(x, h / 2, -0.116, 0.56, h, 0.63, color);
      c.box(x, 0.365, -0.116, 0.724, 0.73, 0.81, stone);
      c.box(x, 0.767, -0.116, 0.787, 0.091, 0.86, ivory);
      c.box(x, h - 0.556, -0.116, 0.737, 0.18, 0.81, ivory);
      for (let k = 0; k < 6; k++) c.box(x, 0.91 + k * 0.315, 0.21, 0.59, 0.027, 0.045, ivory);
      walks(c).wall(c, x, -0.116, 0.74, 0.837, s.floor, s.floor + h);
    }
  c.box(0, h - 0.252, 0.068, w + 0.36, 0.498, 0.77, ivory);
  c.box(0, h + 0.068, 0.117, w + 0.51, 0.18, 0.898, stone);
  if (!inherited && s !== haiyun) {
    c.box(0, h - 0.468, 0.571, 7.27, 0.925, 0.447, "#744433");
    lettering(c, s.title + "   ·   " + s.short, 0, h - 0.461, 0.809, 6.99, 0.74, "#744433");
  }
  const outer = inherited ? 12.99 : ((w - 0.762) / bays) * Math.floor(bays * 0.337);
  const run = new GradedPaving(c);
  let last = -half;
  for (const u of [-outer, 0, outer]) {
    const width = inherited && u ? 2.66 : 4.16;
    const left = u - width / 2;
    rail(c, 0, (last + left) / 2, 0.391, left - last, true);
    last = u + width / 2;
    const toe = approach(c, u, 0.44, 2.41, width, s.floor, 3, "#9a978c");
    if (s.floor - toe.low > 0.65) {
      const span = toe.front - 0.44,
        rise = s.floor - toe.low;
      const slope = Math.atan2(rise, span);
      const posts = Math.max(2, Math.ceil(span / 0.9));
      for (const sign of [-1, 1]) {
        const x = u + sign * (width / 2 - 0.074);
        walks(c).wall(c, x, 0.44 + span / 2, 0.133, span, toe.low, s.floor + 1.05);
        for (let k = 0; k <= posts; k++) {
          const t = (k + 0.15) / (posts + 0.3);
          c.box(x, 0.51 - rise * t, 0.44 + span * t, 0.066, 1.017, 0.066, metal);
        }
        for (const h of [0.48, 1.01])
          c.box(
            x,
            h - rise / 2,
            0.44 + span / 2,
            0.081,
            0.081,
            Math.hypot(span, rise),
            metal,
            0,
            0,
            slope,
          );
      }
    }
    if (!inherited)
      run.box(
        u,
        0.016,
        (s.approach + toe.front) / 2,
        width + 0.16,
        0.048,
        s.approach - toe.front + 0.34,
        "#b6b0a2",
        true,
      );
  }
  rail(c, 0, (last + half) / 2, 0.391, half - last, true);
  run.finish();
}

export function teachingHall(c: Campus, s: School, roofBase: number, height: number) {
  const { width: w, depth: d, rise: h, floor, color } = s;
  const top = roofBase + height - floor;
  c.place(s.x, s.z, s.yaw);
  c.base = floor;
  // The Blender export retains the upper windows, cornices and roof.
  // Only replace the mass below them, including the original stepped ends.
  const roof = c.rooftop;
  c.rooftop = true;
  c.box(0, (top + 2 * h) / 2, -d / 2, w, top - 2 * h, d, color);
  c.rooftop = roof;
  walks(c).wall(c, 0, -d / 2, w, d, floor + 2 * h - 0.13, roofBase + height);
  for (const [l, r, b, f] of s.returns ?? []) {
    c.rooftop = true;
    c.support((l + r) / 2, top / 2, (b + f) / 2, r - l, top, f - b, color);
    c.rooftop = roof;
    c.solid((l + r) / 2, (b + f) / 2, r - l, f - b, height);
    const n = Math.floor((r - l) / 4);
    for (let j = 0; j < n; j++)
      for (const y of [1.85, h + 1.85]) {
        const u = l + ((j + 0.5) * (r - l)) / n;
        c.box(u, y, f + 0.06, 2.16, 2, 0.16, "#4a6064");
        c.box(u, y, f + 0.151, 0.069, 2, 0.042, ivory);
        c.box(u, y - 1.04, f + 0.14, 2.34, 0.126, 0.44, ivory);
      }
  }
  // These two south entrances open onto broad forecourts. Keep the
  // walker on the local label when backing away to see the façade.
  // This strip is outside the footprint used to restore legacy saves.
  const near = s.approach + 0.8;
  c.game.areas.unshift({
    name: s.title + "前",
    en: "Forecourt",
    outline: [
      along(s, -w / 2, near),
      along(s, w / 2, near),
      along(s, w / 2 - 4, 21),
      along(s, -w / 2 + 4, 21),
    ],
  });
  openWing(c, s);
}

// The east precinct has a different roof and courtyard. Keep its own
// guide, exterior piers, collision and roof landings outside this wing.
export function openWing(c: Campus, s: School) {
  c.place(s.x, s.z, s.yaw);
  c.base = s.floor;
  const { width: w, depth: d } = s;
  const skin = new Finishes();
  fitOut(c, () => classroomStairs(c, skin, s));
  portico(c, s);
  skin.finish(c, s.title);
  if (s === apartments) return;
  c.game.areas.unshift({
    name: s.title,
    en: "Teaching building",
    rebuilt: true,
    outline: [
      along(s, -w / 2, -d),
      along(s, w / 2, -d),
      along(s, w / 2, s.approach + 0.8),
      along(s, -w / 2, s.approach + 0.8),
    ],
  });
}

// The central south strip climbs more than four metres across its length.
// Keep the Blender roof on its original datum and found the returns below
// the low edge. The internal light well ends at the solid rear core.
export function haiyunRooms(c: Campus, centre: number) {
  const saved = { ox: c.ox, oz: c.oz, axis: c.axis, lot: c.lot, base: c.base, rooftop: c.rooftop };
  const s = haiyun,
    h = s.floor + 2 * s.rise - centre;
  c.lot = "";
  c.rooftop = false;
  c.base = centre;
  c.place(908, 429, s.yaw);
  const skin = "#b65944";
  c.box(0, (23 + h) / 2, 0, 54, 23 - h, 38, skin);
  walks(c).wall(c, 0, 0, 54, 38, centre + h, centre + 23);
  const solid = (left: number, right: number, back: number, front: number) => {
    const u = (left + right) / 2,
      v = (back + front) / 2,
      w = right - left,
      d = front - back;
    c.support(u, h / 2, v, w, h, d, skin);
    c.solid(u, v, w, d, 23);
  };
  solid(-27, 27, -19, 19 - s.depth);
  solid(-27, -19.125, 19 - s.depth, 19);
  solid(12.75, 27, 19 - s.depth, 19);
  // Replace only the parts of the tall frames crossing the new doors.
  for (let k = -2; k <= 1; k++)
    c.box(k * 6.375, (21.85 + h) / 2, 19.7, 0.86, 21.85 - h, 1.51, skin);
  for (let j = 0; j < 5; j++) {
    const u = -19.125 + (j + 0.5) * 6.375;
    c.box(u, h + 1.03, 19.094, 5.73, 1.83, 0.24, "#516875");
    c.box(u, h + 1.03, 19.28, 0.117, 1.83, 0.2, ivory);
    c.box(u, h + 0.06, 19.37, 6.225, 0.13, 0.83, stone);
  }
  openWing(c, s);
  // Clad the exposed downhill plinth. Follow the varying height of the
  // grade instead of levelling the street below it.
  for (let i = 0; i < 11; i++) {
    const n = 24;
    for (let j = 0; j < n; j++) {
      const w = s.width / n,
        x = s.width * ((j + 0.5) / n - 0.5);
      const p = c.project(x, 0.485),
        base = terrainHeight(p.x, p.z);
      if (s.floor - 0.342 * i < base - 0.01) continue;
      c.box(
        x,
        -0.342 * i - 0.173,
        0.457,
        w - 0.011,
        0.333,
        0.039,
        (i * 3 + j) % 4 === 1 ? "#928a7c" : "#9e9784",
      );
    }
  }
  Object.assign(c, saved);
}
