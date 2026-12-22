import type { Batch } from "./mesh";
import { lerp, riverLevel, transform, type Vec } from "./geography";
import { Flags, Rock } from "./finishes";
import {
  spring,
  archStations,
  bridgeCenter,
  bridgeLevel,
  bridgePanels,
  bridgePiers,
  rampJoints,
  type Cut,
  type Panel,
  type Support,
} from "./bridge-plan";

const cream = 0xddd5c2,
  stone = 0xb6ae9d,
  shadow = 0x867f74;
const whiteClay = 0xe9e7df;
const bottom = riverLevel - 1.2;
const deckDepth = 1.13,
  rampDepth = 0.86;
const top = (s: Cut, t: number, y = 0): Vec => [
  lerp(s.left[0], s.right[0], t),
  s.y + y,
  lerp(s.left[1], s.right[1], t),
];
const blend = (a: Vec, c: Vec, t: number): Vec => [
  lerp(a[0], c[0], t),
  lerp(a[1], c[1], t),
  lerp(a[2], c[2], t),
];
const asphalt = 0x57585a,
  ivory = 0xe6e0cf,
  centrePaint = 0xf4c452;

function paving(b: Batch, { start: a, end: c, main }: Panel) {
  const width = (s: Cut) => Math.hypot(s.left[0] - s.right[0], s.left[1] - s.right[1]);
  if (!main) {
    // On a curved ramp the four corners need not be coplanar. Split each
    // painted strip at the original diagonal, preserving the actual grade.
    const diagonal = (t: number) => blend(top(a, 0), top(c, 1), t);
    let u = 0;
    const strip = (v: number, tint: number, finish = 0) => {
      b.surface = finish;
      if (u === 0) b.tri(top(a, 0), top(a, v), diagonal(v), tint);
      else b.quad(top(a, u), top(a, v), diagonal(v), diagonal(u), tint);
      if (v === 1) b.tri(diagonal(u), top(c, 1), top(c, u), tint);
      else b.quad(diagonal(u), diagonal(v), top(c, v), top(c, u), tint);
      u = v;
    };
    strip(0.166, 0xc6b9a4, Flags);
    strip(0.185, ivory);
    strip(0.815, asphalt);
    strip(0.834, ivory);
    strip(1, 0xc6b9a4, Flags);
    return;
  }
  // Keep lane markings fixed to the measured centre as the southern
  // sidewalk peels away into the shared approach to the east ramp.
  const edge = (s: Cut, u: number) => top(s, u < 0 ? 1 + u / width(s) : u / width(s));
  let previous = 0;
  const band = (v: number, tint: number, finish = 0) => {
    b.surface = finish;
    b.quad(edge(a, previous), edge(a, v), edge(c, v), edge(c, previous), tint);
    previous = v;
  };
  band(0.23, 0xa9a399);
  band(1.78, 0xc3b9a7, Flags);
  band(2.04, 0xc59d68, Flags);
  band(2.54, 0xc3b9a7, Flags);
  band(2.75, 0xb1aca0);
  band(2.88, ivory);
  band(9.78, asphalt);
  band(9.92, centrePaint);
  band(10.08, asphalt);
  band(10.22, centrePaint);
  band(-2.88, asphalt);
  band(-2.75, ivory);
  band(-2.54, 0xb1aca0);
  band(-2.04, 0xc3b9a7, Flags);
  band(-1.78, 0xc59d68, Flags);
  band(-0.23, 0xc3b9a7, Flags);
  b.surface = 0;
  b.quad(edge(a, previous), top(a, 1), top(c, 1), edge(c, previous), 0xa9a399);
  const start = a.left[0],
    end = c.left[0];
  const mark = (x: number, u: number): Vec => [x, bridgeLevel(x) + 0.012, bridgeCenter(x) + u];
  for (let x = Math.floor(start / 9) * 9; x < end; x += 9) {
    const x1 = Math.max(x, start),
      x2 = Math.min(x + 3.65, end);
    if (x2 - x1 < 0.01) continue;
    for (const side of [-1, 1]) {
      const d = side * 3.53;
      b.quad(
        mark(x1, d - 0.071),
        mark(x1, d + 0.071),
        mark(x2, d + 0.071),
        mark(x2, d - 0.071),
        ivory,
      );
    }
  }
}

function arrows(b: Batch) {
  // Mark the direction of each carriageway without a solid centre divider.
  for (const x of [-1142, -938, -740, -592, -379, -221, -41, 66, 207]) {
    for (const side of [-1, 1])
      for (const lane of [1.78, 5.32]) {
        const paint = (u: number, v: number): Vec => {
          const s = x + side * u;
          return [s, bridgeLevel(s) + 0.009, bridgeCenter(s) + side * (lane + v)];
        };
        b.quad(
          paint(-2.16, -0.116),
          paint(-2.16, 0.116),
          paint(0.55, 0.116),
          paint(0.55, -0.116),
          ivory,
        );
        b.tri(paint(0.55, -0.49), paint(0.55, 0.49), paint(2.23, 0), ivory);
      }
  }
}

const enamel = 0x557170,
  brass = 0xa68143;
function streetlight(b: Batch, foot: Vec, angle: number, side: number) {
  const [x, y, z] = foot;
  const at = (v: number, h: number): Vec => {
    const [u, w] = transform(x, z, angle, 0, -v * side);
    return [u, y + h, w];
  };
  b.surface = 0;
  b.pole(x, y, z, 0.203, 0.74, enamel, 8, 0.16);
  b.pole(x, y + 0.74, z, 0.162, 0.151, brass, 8, 0.139);
  b.pole(x, y + 0.89, z, 0.119, 6.53, 0x788b8a, 7, 0.075);
  b.beam(at(0, 6.5), at(1.18, 7.36), 0.066, 0.066, enamel);
  b.beam(at(0, 7.33), at(1.47, 7.53), 0.105, 0.15, enamel);
  b.beam(at(1.47, 7.53), at(2.65, 7.54), 0.11, 0.14, enamel);
  const [u, h, w] = at(2.73, 7.47);
  b.box(u, h, w, 0.446, 0.158, 1.056, enamel, angle);
  b.box(u, h - 0.113, w, 0.352, 0.119, 0.865, 0xffebba, angle);
  // Intermittent paired red knots hang above the footway. Keep the
  // support arm and tassels well above pedestrian head height.
  if (Math.round(x / 38) % 3 !== 0) return;
  b.beam(at(0, 5.92), at(1.24, 5.92), 0.062, 0.068, brass);
  b.beam(at(0.741, 4.7), at(0.741, 5.92), 0.026, 0.035, brass);
  for (const sign of [-1, 1]) {
    for (const d of [-1, 1]) {
      b.beam(at(0.741, 5.28 + sign * 0.61), at(0.741 + d * 0.481, 5.28), 0.098, 0.092, 0xc23a2e);
      b.beam(at(0.741, 5.28 + sign * 0.36), at(0.741 + d * 0.29, 5.28), 0.063, 0.062, 0x9e312a);
    }
    const [s, t, v] = at(0.741 + sign * 0.088, 4.22);
    b.pole(s, t, v, 0.052, 0.55, 0xbd3021, 6, 0.026);
  }
  const [s, t, v] = at(0.741, 5.28);
  b.box(s, t, v, 0.114, 0.217, 0.217, 0xeabd51, angle);
}

function parapet(b: Batch, panel: Panel, edge: number) {
  const a = top(panel.start, edge),
    c = top(panel.end, edge);
  const dx = c[0] - a[0],
    dz = c[2] - a[2],
    length = Math.hypot(dx, dz);
  const at = (t: number, h: number): Vec => [a[0] + dx * t, lerp(a[1], c[1], t) + h, a[2] + dz * t];
  const angle = Math.atan2(dz, dx);
  b.surface = 0;
  b.beam(at(0, 0.115), at(1, 0.115), 0.325, 0.25, stone);
  b.beam(at(0, 0.355), at(1, 0.355), 0.094, 0.077, 0x81908d);
  b.beam(at(0, 1.005), at(1, 1.005), 0.112, 0.102, ivory);
  b.beam(at(0, 1.151), at(1, 1.151), 0.166, 0.113, 0xbda174);
  b.beam(at(0, -0.19), at(1, -0.19), 0.08, 0.134, 0x8d7550);
  if (length < 0.66) return;
  const n = Math.max(1, Math.round(length / 3.72));
  for (let i = 0; i < n; i++) {
    const [x, y, z] = at(i / n, 0.611);
    b.box(x, y, z, 0.178, 1.066, 0.195, ivory, angle);
    // Narrow metal balusters use one double-sided face apiece. At a
    // kilometre and a half in length this avoids thousands of little boxes.
    const dh = 0.031 / length;
    for (let j = 1; j <= 5; j++) {
      const s = (i + j / 6) / n;
      b.quad(
        at(s - dh, 0.35),
        at(s + dh, 0.35),
        at(s + dh, 1.015),
        at(s - dh, 1.015),
        j === 3 ? brass : ivory,
      );
    }
  }
  if (!panel.main) return;
  // Absolute stations keep lamps paired on the two sides even at a short panel.
  for (let x = Math.ceil(a[0] / 38) * 38; x < c[0]; x += 38) {
    if (edge === 1 && (Math.abs(x + 676) < 14 || Math.abs(x - 134) < 10)) continue;
    streetlight(b, at((x - a[0]) / dx, 0), angle, edge ? 1 : -1);
  }
}

function slab(b: Batch, panel: Panel, white: boolean) {
  const { start: a, end: c, main } = panel;
  const depth = main ? deckDepth : rampDepth;
  const clay = white ? whiteClay : cream;
  b.surface = 0;
  // The diagonal and vertices must match both triangles in bridge-plan.
  if (white) b.quad(top(a, 0), top(a, 1), top(c, 1), top(c, 0), whiteClay);
  else paving(b, panel);
  b.surface = 0;
  b.quad(
    top(a, 0, -depth),
    top(c, 0, -depth),
    top(c, 1, -depth),
    top(a, 1, -depth),
    white ? whiteClay : shadow,
  );
  for (const edge of [0, 1]) {
    if ((!edge && !panel.leftRail) || (edge && !panel.rightRail)) continue;
    const start = edge ? a : c,
      end = edge ? c : a;
    b.quad(
      top(start, edge, -depth),
      top(end, edge, -depth),
      top(end, edge),
      top(start, edge),
      clay,
      white ? whiteClay : stone,
    );
    if (white) b.beam(top(a, edge, 0.47), top(c, edge, 0.47), 0.21, 0.94, whiteClay);
    else parapet(b, panel, edge);
  }
}

// Chamfered cutwaters on the piers standing in the two open channels.
function cutwaters(b: Batch, p: Support, h: number) {
  const { x, z, angle } = p;
  const at = (u: number, v: number, y: number): Vec => {
    const [a, c] = transform(x, z, angle, u, v);
    return [a, y, c];
  };
  const nose = [
    [-1.89, 8.02],
    [-1.25, 9.22],
    [0, 9.95],
    [1.25, 9.22],
    [1.89, 8.02],
  ] as const;
  const waterMark = riverLevel + 0.52;
  for (const side of [-1, 1]) {
    for (let i = 1; i < nose.length; i++) {
      const [a, c] = nose[i - 1]!,
        [u, v] = nose[i]!;
      const left = (y: number) => at(a * side, c * side, y);
      const right = (y: number) => at(u * side, v * side, y);
      b.quad(left(bottom), right(bottom), right(waterMark), left(waterMark), 0x77796c, 0x494f49);
      b.quad(left(waterMark), right(waterMark), right(h), left(h), stone, 0x9e9787);
      b.tri(left(h), right(h), at(0, 8 * side, h), cream);
    }
  }
}

function pier(b: Batch, p: Support, white: boolean) {
  const { x, z, y, angle, main } = p;
  const material = white ? whiteClay : stone;
  b.surface = white ? 0 : Rock;
  if (!main) {
    b.pole(x, bottom, z, 0.789, y - 1.4 - bottom, material, 10, 0.846);
    b.box(x, y - 1.15, z, 1.83, 0.64, 5.81, material, angle);
    return;
  }
  if (x > archStations.at(-1)!) {
    for (const side of [-5.83, 5.83]) {
      const [u, v] = transform(x, z, angle, 0, side);
      b.box(u, (bottom + y - 1.54) / 2, v, 1.86, y - 1.54 - bottom, 2.21, material, angle);
    }
    b.box(x, y - 1.39, z, 2.75, 0.69, 17.51, material, angle);
    return;
  }
  const h = spring(x);
  b.box(x, (bottom + h) / 2, z, 3.98, h - bottom, 16.22, material, angle);
  b.box(x, h - 0.35, z, 4.42, 0.84, 17.13, white ? whiteClay : cream, angle);
  b.box(x, (y - 1.03 + h) / 2, z, 2.14, y - 1.03 - h, 15.58, material, angle);
  b.box(x, y - 1.43, z, 2.79, 0.72, 18.24, white ? whiteClay : cream, angle);
  if (!white && ((x >= -1045 && x <= -752) || (x >= -436 && x <= -81))) cutwaters(b, p, h);
}

// Open spandrels leave daylight between the parallel concrete ribs and
// the deck. Each spring line sits on the same cap as the adjacent bay.
function arch(b: Batch, start: number, end: number, white: boolean) {
  const n = white ? 12 : 22;
  const depth = end - start > 62 ? 1.31 : 1.08;
  const span = (t: number, lateral: number, dy: number): Vec => {
    const x = lerp(start, end, t);
    const crown = bridgeLevel(x) - 1.09;
    const rise = crown - lerp(spring(start), spring(end), t);
    return [x, crown - rise * (2 * t - 1) ** 2 + dy, bridgeCenter(x) + lateral];
  };
  b.surface = 0;
  const shade = white ? whiteClay : shadow;
  for (const center of white ? [-7.16, 7.16] : [-7.16, 0, 7.16]) {
    const u = center - 1.05,
      v = center + 1.05;
    for (let i = 0; i < n; i++) {
      const t = i / n,
        s = (i + 1) / n;
      b.quad(span(t, u, 0), span(t, v, 0), span(s, v, 0), span(s, u, 0), shade);
      b.quad(span(t, u, -depth), span(s, u, -depth), span(s, v, -depth), span(t, v, -depth), shade);
      for (const side of [u, v]) {
        const a = side === u ? s : t,
          c = side === u ? t : s;
        b.quad(
          span(a, side, -depth),
          span(c, side, -depth),
          span(c, side, 0),
          span(a, side, 0),
          white ? whiteClay : cream,
          white ? whiteClay : stone,
        );
      }
    }
    for (const t of [0.105, 0.235, 0.365, 0.635, 0.765, 0.895]) {
      const [x, y, z] = span(t, center, -0.1);
      const height = bridgeLevel(x) - 1.01 - y;
      if (height > 0.22) b.box(x, y + height / 2, z, 0.89, height, 1.61, white ? whiteClay : stone);
    }
  }
}
export function buildBridge(b: Batch, white = false) {
  for (const panel of bridgePanels) slab(b, panel, white);
  // Close the 27 cm soffit step where the thinner ramps meet the main slab.
  b.surface = 0;
  for (const joint of rampJoints) {
    b.quad(
      top(joint, 0, -deckDepth),
      top(joint, 1, -deckDepth),
      top(joint, 1, -rampDepth),
      top(joint, 0, -rampDepth),
      white ? whiteClay : shadow,
    );
  }
  if (!white) arrows(b);
  for (const p of bridgePiers) pier(b, p, white);
  for (let i = 1; i < archStations.length; i++)
    arch(b, archStations[i - 1]!, archStations[i]!, white);
  b.surface = 0;
}
