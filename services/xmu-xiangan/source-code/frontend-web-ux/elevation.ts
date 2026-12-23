import dem from "./copernicus.json";
import sites from "./sites.json";

// Pixel centres relative to the library anchor. Ground resolution at 24.606 N.
const smooth = dem.map((row, j) =>
  row.map((_, i) => {
    let sum = 0,
      total = 0;
    for (let v = -3; v <= 3; v++)
      for (let u = -3; u <= 3; u++) {
        const sample = dem[j + v]?.[i + u];
        if (sample === undefined) continue;
        const weight = Math.exp(-(u * u + v * v) / 1.25);
        sum += weight * sample;
        total += weight;
      }
    return sum / total;
  }),
);
function interpolate(data: number[][], u: number, v: number) {
  u = Math.max(0, Math.min(data[0].length - 1.00001, u));
  v = Math.max(0, Math.min(data.length - 1.00001, v));
  const i = Math.floor(u),
    j = Math.floor(v),
    s = u - i,
    t = v - j;
  return (
    (data[j][i] * (1 - s) + data[j][i + 1] * s) * (1 - t) +
    (data[j + 1][i] * (1 - s) + data[j + 1][i + 1] * s) * t
  );
}
export function sampled(x: number, z: number) {
  // GLO-30 N24 E118, point samples. Window starts at column 1058, row 1362.
  // WGS84 library centre 118.306618 E, 24.608259 N (not the web map coordinates).
  return interpolate(smooth, 45.824 + (x + 85) / 28.13, 48.267 + (z - 65) / 30.77);
}
const step = 5,
  x0 = -1250,
  z0 = -1300;
const grid = Array.from({ length: 368 }, (_, j) =>
  Array.from({ length: 417 }, (_, i) => sampled(x0 + i * step, z0 + j * step)),
);
function level(x: number, z: number, w: number, d: number, fade: number, h = sampled(x, z)) {
  const a = w / 2,
    b = d / 2;
  for (
    let j = Math.max(0, Math.floor((z - b - fade - z0) / step));
    j < grid.length && z0 + j * step <= z + b + fade;
    j++
  ) {
    for (
      let i = Math.max(0, Math.floor((x - a - fade - x0) / step));
      i < grid[j].length && x0 + i * step <= x + a + fade;
      i++
    ) {
      const dist = Math.hypot(
        Math.max(0, Math.abs(x0 + i * step - x) - a),
        Math.max(0, Math.abs(z0 + j * step - z) - b),
      );
      const t = Math.min(1, dist / fade),
        weight = t * t * (3 - 2 * t);
      grid[j][i] = grid[j][i] * weight + h * (1 - weight);
    }
  }
}
// Grade large precincts first. Keep the original central waterway at one datum.
level(546, -270, 362, 306, 100, 23);
level(636, 75, 210, 349, 100, 23);
level(500, 12, 160, 314, 70, 20);
level(325, 74, 151, 118, 50, 17);
level(-50, 321, 129, 70, 100, 11.8);
level(-137, -259, 218, 124, 85, 19);
level(-98, 84, 610, 161, 105, 15);
for (const t of sites)
  if (t.kind === "academic" || t.kind === "hall") {
    level(t.x, t.z, t.w + 14, (t.angle ? Math.max(t.w,t.d) : t.d) + 14, t.kind === "hall" ? 18 : 48);
  }
level(-935, -366, 121, 302, 80, 27);
level(-326, -831, 145, 146, 60);
for (const [x, z, w, d, h] of [
  [-24, -922, 120, 370, 22],
  [10, -1110, 92, 254, 22],
  [-392, -932, 78, 120, 21],
  [102, -581, 92, 176, 17],
])
  level(x, z, w, d, 55, h);
level(-182, -95, 450, 222, 72, 15);
level(132, -110, 252, 158, 62, 15);
level(223, -312, 273, 261, 80, 15);
level(48, -156, 250, 90, 42, 15);
level(102, -581, 92, 176, 35, 17);
// Merge touching pads so adjacent foundations cannot overwrite one another.
const pads = sites
  .filter((t) => t.kind === "academic" || t.kind === "hall")
  .map((t) => ({
    x: t.x,
    z: t.z,
    w: (t.id === 384269 ? 124 : t.w) + 6,
    d: (t.angle ? Math.max(t.w,t.d) : t.d) + 6,
    h: elevation(t.x, t.z),
  }));
const firstReserve = pads.length;
for (const [x, z, w, d, h] of [
  [-933, -349, 104, 184, 27],
  [-899, -471, 52, 58, 27],
  [-24, -922, 112, 360, 22],
  [10, -1110, 82, 244, 22],
  [-392, -932, 68, 106, 21],
  [130, -588, 100, 148, 17],
  [-175, -95, 365, 204, 15],
  [126, -104, 245, 146, 15],
  [223, -314, 269, 249, 15],
  [-50, 310, 110, 18, 11.8],
  [-67, 89, 112, 132, 15],
  [-202, 111, 118, 150, 15],
  [67, 82, 106, 142, 15],
  [177, 90, 108, 142, 15],
  [-115, -251, 106, 60, 19],
  [358, -311, 48, 112, 17],
  [324, -76, 102, 107, 16],
  [322, 80, 137, 83, 17],
  [499, -74, 124, 120, 20],
  [510, 80, 124, 116, 20],
  [638, -60, 102, 174, 23],
  [638, 88, 102, 82, 23],
  [627, 198, 152, 78, 23],
  [662, -290, 150, 211, 23],
  [514, -286, 108, 244, 23],
  [204, -459, 160, 70, 15],
  [202, -552, 68, 74, 17],
])
  pads.push({ x, z, w, d, h });
const parent = pads.map((_, i) => i);
function root(i: number) {
  while (parent[i] !== i) i = parent[i];
  return i;
}
const locked = grid.map((row) => new Int16Array(row.length).fill(-1));
pads.forEach(({ x, z, w, d }, i) => {
  for (let j = Math.floor((z - d / 2 - z0) / step); j <= Math.ceil((z + d / 2 - z0) / step); j++)
    for (
      let k = Math.floor((x - w / 2 - x0) / step);
      k <= Math.ceil((x + w / 2 - x0) / step);
      k++
    ) {
      const old = locked[j][k];
      if (old >= 0) parent[root(old)] = root(i);
      locked[j][k] = i;
    }
});
// Bound the slope between nearby terraces, keeping each connected pad rigid.
const fixed = pads.map(() => false);
for (let i = firstReserve + 2; i <= firstReserve + 8; i++) {
  const n = root(i);
  fixed[n] = true;
  pads[n].h = pads[i].h;
}
for (let pass = 0; pass < 50; pass++) {
  for (let a = 0; a < pads.length; a++)
    for (let b = 0; b < a; b++) {
      const i = root(a),
        j = root(b);
      if (i === j || (fixed[i] && fixed[j])) continue;
      const p = pads[a],
        q = pads[b];
      const dx = Math.max(0, Math.abs(p.x - q.x) - (p.w + q.w) / 2 - 9);
      const dz = Math.max(0, Math.abs(p.z - q.z) - (p.d + q.d) / 2 - 9);
      const limit = 0.18 * Math.max(5, Math.hypot(dx, dz));
      const diff = pads[i].h - pads[j].h;
      if (Math.abs(diff) <= limit) continue;
      const delta = diff - Math.sign(diff) * limit;
      const share = fixed[i] && !fixed[j] ? 0 : fixed[j] && !fixed[i] ? 1 : 0.5;
      pads[i].h -= share * delta;
      pads[j].h += (1 - share) * delta;
    }
}
for (let j = 0; j < grid.length; j++)
  for (let i = 0; i < grid[j].length; i++) {
    const n = locked[j][i];
    if (n >= 0) grid[j][i] = pads[root(n)].h;
  }
const original = grid.map((row) => row.slice());
for (let pass = 0; pass < 24; pass++) {
  for (let j = 1; j < grid.length - 1; j++)
    for (let i = 1; i < grid[j].length - 1; i++) {
      if (locked[j][i] >= 0) continue;
      grid[j][i] =
        (grid[j - 1][i] +
          grid[j + 1][i] +
          grid[j][i - 1] +
          grid[j][i + 1] +
          0.08 * original[j][i]) /
        4.08;
    }
}
// Two flights climb from the forecourt to the library road. The lateral
// approaches distribute the same rise over 90 m. Blend into the old precinct.
function ramp(t: number) {
  return Math.max(0, Math.min(1, t));
}
for (let j = 0; j < grid.length; j++) {
  const z = z0 + j * step;
  if (z < 155 || z > 460) continue;
  for (let i = 0; i < grid[j].length; i++) {
    const x = x0 + i * step;
    const offset = Math.abs(x + 67 - 0.105 * (z - 180));
    const weight = ramp((155 - offset) / 90) * ramp((460 - z) / 100);
    if (!weight) continue;
    const central = ramp((40 - offset) / 18);
    const climb = 1.6 * (ramp((195 - z) / 10) + ramp((180 - z) / 10));
    const h = 11.8 + central * climb + (1 - central) * 3.2 * ramp((245 - z) / 90);
    grid[j][i] += (h - grid[j][i]) * weight;
  }
}
// Propagate slope bounds outwards from rigid foundations. Repeated sweeps
// handle opposite-facing slopes without moving a lake or tilting a building.
for (let pass = 0; pass < 16; pass++) {
  let changed = false;
  for (let j = 0; j < grid.length; j++)
    for (let i = 0; i < grid[j].length; i++) {
      for (const [u, v] of [
        [i + 1, j],
        [i, j + 1],
      ]) {
        if (u >= grid[j].length || v >= grid.length) continue;
        const diff = grid[j][i] - grid[v][u];
        if (Math.abs(diff) < 2.6) continue;
        const delta = diff - Math.sign(diff) * 2.55;
        const a = locked[j][i] >= 0,
          b = locked[v][u] >= 0;
        if (a && b) continue;
        if (!a) grid[j][i] -= b ? delta : delta / 2;
        if (!b) grid[v][u] += a ? delta : delta / 2;
        changed = true;
      }
    }
  if (!changed) break;
}
export function elevation(x: number, z: number) {
  return interpolate(grid, (x - x0) / step, (z - z0) / step);
}
