import { uphillSteps } from "./housing-steps";
import type { Campus } from "./campus";
import { blockOutline } from "./east-plan";
import { haibinHomes, haibinLots, homeName, type HaibinHome } from "./haibin-lots";
import { haibinLinks } from "./haibin-links";
import { GradedPaving } from "./graded-paving";
import { footingLevel } from "./foundation";
import { terrainHeight } from "./relief";
import type { GuidedScene } from "./scene-guide";

const margins = haibinLots.map(([x, z, a, w, d]) => ({
  x,
  z,
  cos: Math.cos(a),
  sin: Math.sin(a),
  u: w / 2 + 3,
  v: d / 2 + 4.7,
}));
export function nearHaibinHome(x: number, z: number) {
  if (x < -116 || x > 150 || z < 65 || z > 304) return false;
  return margins.some((m) => {
    const u = x - m.x,
      v = z - m.z;
    return Math.abs(u * m.cos - v * m.sin) < m.u && Math.abs(u * m.sin + v * m.cos) < m.v;
  });
}

// One shared kit, no per-building textures or downloads. Floor count and
// elevations are illustrative, as are the colours of the numbered plaques.
const trim = "#eee9dc",
  rail = "#596663",
  stone = "#92897c",
  glazing = ["#48626a", "#42585e", "#506774", "#536469"],
  plaster = ["#e2dfd2", "#e5e3dc", "#e0d2c6", "#dedad1"],
  accents = ["#a5776e", "#ac846e", "#a68577", "#ad7f6d"];

function view(
  x: number,
  z: number,
  h: number,
  u: number,
  v: number,
  y: number,
  fov: number,
  light = 0,
): GuidedScene["views"][number] {
  return [x, terrainHeight(x, z) + h, z, u, terrainHeight(u, v) + y, v, fov, light];
}
export const haibinScene: GuidedScene = {
  id: "haibin-residences",
  name: "海滨小区",
  aliases: ["海滨教工住宅", "海滨住宅区"],
  fitPortrait: true,
  area: "白城 · 海滨",
  building: "海滨教工住宅",
  note: "从海滨校门望向山坡，几排住宅顺着地势向上延伸。近海的长楼与坡上的短楼分列道路两侧，楼号和外观按校图和航片示意。",
  views: [
    view(148, 393, 145, 15, 200, 9, 53),
    view(95.9, 222.1, 1.7, 96.92, 229, 2.65, 56, 3),
    view(-19, 49, 56, 37, 106, 9, 48, 1),
  ],
};

// A simple enamel number plate made from instanced bars. The viewer stands
// on the uphill (-Z) side so both digits and strokes read from that side.
function numberPlate(c: Campus, n: number, z: number) {
  c.box(0, 3.15, z, 1.38, 0.71, 0.08, "#23524f");
  const masks = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
  const bars = [
    [0, 1, 1],
    [1, 0.5, 0],
    [1, -0.5, 0],
    [0, -1, 1],
    [-1, -0.5, 0],
    [-1, 0.5, 0],
    [0, 0, 1],
  ] as const;
  for (const [i, digit] of [Math.floor((n % 100) / 10), n % 10].entries()) {
    for (const [j, [x, y, horizontal]] of bars.entries()) {
      // A P prefix distinguishes the two postdoctoral residences.
      const mask = n > 100 && i === 0 ? 115 : masks[digit]!;
      if (!(mask & (1 << j))) continue;
      const offset = 0.213 - i * 0.426;
      c.box(
        offset - x * 0.137,
        3.15 + y * 0.233,
        z - 0.05,
        horizontal ? 0.287 : 0.05,
        horizontal ? 0.048 : 0.217,
        0.026,
        "#fef4d3",
      );
    }
  }
}

// Rebase the entrance on the uphill walk and continue the plinth down to
// the lowest sample around the actual wall. A downhill basement can be a
// full storey tall on the coastal retaining slope.
function ground(c: Campus, u: number, v: number) {
  const p = c.project(u, v);
  return terrainHeight(p.x, p.z);
}
function foundation(c: Campus, w: number, back: number, front: number) {
  const floor = ground(c, 0, back - 0.21) + 0.055;
  const centre = c.project(0, (front + back) / 2);
  const bottom = footingLevel(centre.x, centre.z, w + 0.16, front - back + 0.16, c.axis);
  c.base = floor;
  const low = Math.min(bottom - floor, -0.14);
  c.box(0, (low + 0.13) / 2, (front + back) / 2, w + 0.16, 0.13 - low, front - back + 0.16, stone);
  c.box(0, 0.13, (front + back) / 2, w + 0.27, 0.21, front - back + 0.28, trim);
  if (low < -1.68) {
    for (let i = 0; i < Math.floor(w / 3.5); i++) {
      const x = w * ((i + 0.5) / Math.floor(w / 3.5) - 0.5);
      const drop = floor - ground(c, x, front);
      if (drop > 1.55) c.box(x, -0.81, front + 0.117, 1.51, 0.64, 0.11, rail);
      if (drop > 3.65) c.box(x, -2.56, front + 0.117, 1.51, 1.12, 0.11, rail);
    }
  }
  return low;
}

function facade(
  c: Campus,
  n: number,
  w: number,
  back: number,
  front: number,
  wall: string,
  accent: string,
) {
  const wide = w > 25;
  const count = wide ? 4 : 2;
  const pitch = (w - 0.62) / count;
  const height = 18.54;
  const pane = glazing[n % glazing.length]!;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * pitch;
    const balcony = (i + n) % 2 === 0 || wide;
    const width = pitch - 0.62;
    // A recessed strip, interrupted by floor slabs and the vertical returns.
    c.box(x, height / 2, front + 0.046, width, height - 1.18, 0.134, pane);
    c.box(
      x,
      height / 2,
      back - 0.046,
      width - 0.49,
      height - 1.26,
      0.134,
      glazing[(n + i) % glazing.length]!,
    );
    for (const s of [-1, 1]) {
      c.box(x + s * width * 0.33, height / 2, front + 0.14, 0.134, height - 0.96, 0.13, trim);
      if (c.high)
        c.box(x + s * width * 0.257, height / 2, back - 0.13, 0.116, height - 0.96, 0.11, trim);
    }
    c.box(x, height / 2, front + 0.13, 0.15, height - 1, 0.1, wall);
    c.box(x, height / 2, back - 0.142, 0.205, height - 0.89, 0.16, wall);
    for (let j = 0; j < 6; j++) {
      const y = j * 3.09;
      c.box(x, y + 0.51, front + 0.187, pitch - 0.3, 1.05, 0.24, wall);
      c.box(x, y + 0.54, back - 0.188, pitch - 0.29, 1.13, 0.161, wall);
      if (c.high) c.box(x, y + 2.32, front + 0.146, width, 0.074, 0.082, rail);
      if (balcony && j > 0) {
        c.box(x, y + 0.14, front + 0.624, width + 0.22, 0.18, 1.32, trim);
        c.box(x, y + 0.56, front + 1.17, width + 0.17, 0.75, 0.141, accent);
        c.box(x, y + 1.09, front + 1.17, width + 0.21, 0.096, 0.172, rail);
        if (c.high)
          for (const s of [-1, 1])
            c.box(x + s * width * 0.49, y + 0.6, front + 0.68, 0.14, 0.95, 1.04, trim);
      }
    }
  }
  for (let j = 1; j < 6; j++) c.box(0, j * 3.09, back - 0.208, w + 0.17, 0.15, 0.24, accent);
  for (let i = 0; i <= count; i++) {
    const x = (i - count / 2) * pitch;
    c.box(x, height / 2, front + 0.217, 0.44, height, 0.56, trim);
    c.box(x, height / 2, back - 0.145, 0.46, height, 0.38, accent);
  }
  for (const s of [-1, 1]) {
    c.box(s * (w / 2 + 0.06), height / 2, -0.42, 0.19, height - 0.5, 2.34, accent);
    for (let i = 0; i < 6; i++) {
      c.box(s * (w / 2 + 0.173), i * 3.09 + 1.8, -0.42, 0.1, 1.64, 1.38, pane);
      if (c.high) c.box(s * (w / 2 + 0.185), i * 3.09 + 1.8, -0.42, 0.124, 1.65, 0.103, trim);
    }
  }
  // Stairwell windows flank a recessed double entrance, facing uphill.
  c.box(0, 9.55, back - 0.176, 3.15, 17.8, 0.397, trim);
  for (let i = 0; i < 5; i++) c.box(0, 4.91 + i * 3.05, back - 0.406, 1.44, 1.65, 0.112, pane);
  c.box(0, 1.18, back - 0.422, 2.12, 2.61, 0.16, "#243d40");
  c.box(0, 1.18, back - 0.517, 0.076, 2.64, 0.056, trim);
  c.box(0, 2.661, back - 0.36, 3.62, 0.16, 0.71, accent);
  numberPlate(c, n, back - 0.441);
}

function roof(c: Campus, n: number, width: number, depth: number) {
  const pale = [11, 12, 13, 16, 17, 42, 43].includes(n);
  const tile = pale
    ? "#d8d1bd"
    : n > 100
      ? "#9b9486"
      : n === 41
        ? "#ab4e42"
        : ["#c9845e", "#ce8d64", "#b16b4e"][n % 3]!;
  c.rooftop = true;
  c.box(0, 18.56, 0, width, 0.31, depth, trim);
  c.box(0, 18.76, 0, width - 0.39, 0.134, depth - 0.39, tile);
  for (const s of [-1, 1]) {
    c.box(0, 18.803, s * (depth / 2 - 0.151), width, 0.216, 0.263, trim);
    c.box(s * (width / 2 - 0.15), 18.803, 0, 0.27, 0.216, depth - 0.46, trim);
  }
  const x = (n % 2 ? 1 : -1) * width * 0.31,
    z = -depth * 0.29;
  c.box(x, 19.162, z, 2.15, 0.78, 2.22, stone);
  c.box(x, 19.58, z, 2.38, 0.12, 2.37, trim);
  c.rooftop = false;
  if (c.high) {
    for (let i = -2; i <= 2; i++)
      c.box(i * width * 0.153, 18.833, 0, 0.054, 0.016, depth - 0.49, pale ? "#b9b5a8" : "#994f3d");
    for (let i = -2; i <= 2; i++) c.box(x + i * 0.31, 19.2, z + 1.122, 0.14, 0.41, 0.09, rail);
  }
}

export function haibinApartment(c: Campus, [n, x, z, yaw, width, depth]: HaibinHome) {
  const { ox, oz, axis, lot, finishKey, base, rooftop } = c;
  c.place(x, z, yaw);
  // Include the apron so player reports and walk-in visits carry the
  // number over this door even when the nearest tour stop is far away.
  const centre = c.project(0, -2.55);
  c.game.areas.push({
    name: homeName(n),
    rebuilt: true,
    en: n > 100 ? "Postdoc Apartments" : "Haibin",
    outline: blockOutline([centre.x, centre.z, yaw, width + 0.8, depth + 7.5]),
  });
  c.lot = c.finishKey = "";
  c.rooftop = false;
  const w = width - 0.76,
    back = -depth / 2 + 0.8,
    front = depth / 2 - 1.36;
  const wall = plaster[n % plaster.length]!,
    accent = accents[(n * 7) % accents.length]!;
  const low = foundation(c, w, back, front);
  c.box(0, 9.27, (front + back) / 2, w, 18.54, front - back, wall);
  c.solid(0, (front + back) / 2, w + 0.4, front - back + 0.68, 18.92 - low);
  facade(c, n, w, back, front, wall, accent);
  if (!c.scene.userData.recordLot) uphillSteps(c, back, n === 14);
  roof(c, n, width, depth);
  Object.assign(c, { ox, oz, axis, lot, finishKey, base, rooftop });
}

// Yield between rows to share the district load budget. No starter GLB,
// global random stream or offline lot schedule changes.
export function* haibinResidences(c: Campus) {
  const paths = new GradedPaving(c);
  const { ox, oz, axis } = c;
  for (const [i, home] of haibinHomes.entries()) {
    haibinApartment(c, home);
    const [n, x, z, a, w, d] = home;
    c.place(x, z, a);
    // On the bend above No.14 the entire verge is narrower than two metres.
    const depth = n === 14 ? 1.65 : 4.45;
    paths.box(0, 0.01, -d / 2 - depth / 2 + 0.31, w + 0.5, 0.056, depth, "#c6beae");
    paths.box(0, 0.047, -d / 2 - depth + 0.39, w + 0.5, 0.04, 0.15, "#e1d8c8");
    c.place(ox, oz, axis);
    if ((i + 1) % 8 === 0) yield;
  }
  yield;
  for (const [i, [x, z, u, v]] of haibinLinks.entries()) {
    const length = Math.hypot(u - x, v - z);
    c.place((x + u) / 2, (z + v) / 2, Math.atan2(z - v, u - x));
    // Extend at each junction to meet the next strip on the same terrain.
    paths.box(0, 0.006 + (i % 2) * 0.004, 0, length + 1.24, 0.036, 1.85, "#b6ac98");
    c.place(ox, oz, axis);
    if (i % 22 === 21) yield;
  }
  paths.finish();
}
