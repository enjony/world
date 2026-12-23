import {
  Model,
  Finish as F,
  ivory,
  edge,
  marble,
  pane,
  frames,
  red,
  concrete,
  type Paint,
} from "./kit";
import {
  bridge,
  bridgeLength,
  bridgeWidth,
  spanHeight,
  island,
  islandSpring,
  islandAccess,
  islandPier,
  islandRails,
  islandPromenade,
  stageRadius,
  land,
  lakeLevel,
} from "./landform";
import { offset, local, type XYZ } from "./survey";

const timber: Paint = [0x60483e, 0x89756c],
  rail: Paint = [0xb64123, 0x923c37],
  lamp: Paint = [0xffdfae, 0xefe9e2];
const pi = Math.PI;
const boards = [0x775345, 0x895f50, 0x835949, 0x7b5548, 0x926957, 0x865d4f, 0x795344];

function footbridge(m: Model) {
  m.frame(bridge);
  const w = bridgeWidth / 2;
  const step = bridgeLength / 28;
  // The three bowed uprights at each fitting meet the same rails. The
  // hand grip rolls back towards the walker above the flared lower bars.
  const profile = (t: number) => w + 0.106 * Math.sin(pi * t) - 0.195 * t * t;
  for (let j = -14; j < 14; j++) {
    const a = j * step,
      b = a + step,
      ya = spanHeight(a),
      yb = spanHeight(b);
    const tilt = Math.atan2(yb - ya, step),
      len = Math.hypot(yb - ya, step),
      x = (a + b) / 2,
      y = (ya + yb) / 2;
    m.box(x, y - 0.149, 0, len + 0.018, 0.28, bridgeWidth + 0.21, timber, F.Wood, 0, 0, tilt);
    m.tier(2);
    for (let k = 0; k < 8; k++) {
      const t = (k + 0.5) / 8,
        i = (j + 14) * 8 + k,
        split = (((i * 5) % 9) - 4) * 0.212;
      for (const s of [-1, 1]) {
        const d = w - s * split;
        m.box(
          a + step * t,
          ya + (yb - ya) * t - 0.002,
          split + (s * d) / 2,
          len / 8 - 0.005,
          0.025,
          d - 0.006,
          boards[(i * 3 + (i >> 3) + s + 1) % boards.length]!,
          F.Wood,
          0,
          0,
          tilt,
        );
      }
    }
    m.tier(0);
    for (const s of [-1, 1]) {
      const z = s * w;
      m.box(x, y - 0.17, z, len + 0.022, 0.49, 0.17, red, F.Steel, 0, 0, tilt);
      m.box(x, y - 0.38, z, len + 0.023, 0.095, 0.24, rail, F.Steel, 0, 0, tilt);
      m.beam([a, ya + 1.15, s * profile(1)], [b, yb + 1.15, s * profile(1)], 0.087, rail);
      m.tier(1);
      for (let k = 1; k < 9; k++) {
        const t = k / 9;
        m.beam([a, ya + 1.15 * t, s * profile(t)], [b, yb + 1.15 * t, s * profile(t)], 0.034, rail);
      }
      m.tier(0);
    }
  }
  for (const s of [-1, 1])
    for (let j = -14; j <= 14; j += 2) {
      const x = j * step,
        y = spanHeight(x),
        z = w * s;
      // Full-height returns close the two ends, even at the unlit landing.
      const end = Math.abs(j) === 14;
      for (const dx of end ? [0] : [-0.22, 0, 0.22]) {
        const u = x + dx,
          h = spanHeight(u);
        const bow = (t: number): XYZ => [u, h + t * 1.15, s * profile(t)];
        m.tier(dx === 0 ? 0 : 1);
        for (let i = 0; i < 4; i++)
          m.beam(bow(i / 4), bow((i + 1) / 4), dx === 0 ? 0.069 : 0.043, rail);
        m.tier(2);
        m.box(u, h + 0.076, z, 0.105, 0.063, 0.118, red, F.Steel);
        m.tier(0);
      }
      if (j === 14) continue;
      // Recess the warm lens into a sealed steel shoe. The aperture and
      // evening.ts share the same height, offset and longitudinal pitch.
      const lip = z * 0.93;
      m.place("kerb", x, y + 0.061, lip + s * 0.035, 0.194, 0.124, 0.157, frames, F.Steel);
      m.box(x, y + 0.106, lip, 0.146, 0.035, 0.095, lamp, F.Light);
      m.tier(2);
      m.box(x, y + 0.136, lip + s * 0.027, 0.199, 0.022, 0.161, red, F.Steel);
      m.box(x, y + 0.044, lip + s * 0.032, 0.209, 0.025, 0.169, edge, F.Steel);
      for (const b of [-1, 1])
        m.column(x + 0.067 * b, y + 0.148, lip, 0.015, 0.005, frames, F.Steel, "pole");
      m.tier(0);
    }
  for (const x of [-10, 10]) {
    const bearing = spanHeight(x) - 0.285;
    m.box(x, bearing - 0.105, 0, 0.6, 0.315, bridgeWidth - 0.18, frames, F.Steel);
    for (const z of [-1.72, 1.72]) {
      const p = local(bridge, x, z),
        bed = land(p.x, p.z) - 0.48;
      m.column(x, (bed + bearing) / 2, z, 0.78, bearing - bed, concrete);
      m.box(x, bearing - 0.36, z, 1.02, 0.33, 1.32, concrete);
    }
  }
}

// Maximum camera distances at which the panes and insets can contribute.
export function waterfrontRanges(small: boolean) {
  return { glass: small ? 76 : 96, guide: small ? 39 : 57 };
}

// A continuous rolled edge around the stage. Stop the two arcs exactly
// at the landings, including the oblique joint with the side walk.
function stageEdge(m: Model) {
  const access = islandAccess;
  const rear = Math.asin(islandPier.half / stageRadius);
  const side = (z: number) => 1.5 * pi + Math.asin(z / stageRadius);
  const rim = (a: number, r: number, y: number): XYZ => [r * Math.sin(a), y, r * Math.cos(a)];
  for (const [start, end] of [
    [rear, side(access.z - access.half)],
    [side(access.z + access.half), 2 * pi - rear],
  ] as const) {
    const count = Math.ceil(((end - start) * stageRadius) / 0.79);
    m.frame(island);
    for (let i = 0; i < count; i++) {
      const a = start + ((end - start) * i) / count,
        b = start + ((end - start) * (i + 1)) / count;
      const band = (r: number, y: number, s: number, h: number, paint: Paint) => {
        m.quad(rim(a, r, y), rim(a, s, h), rim(b, s, h), rim(b, r, y), paint, F.Steel);
      };
      band(11.58, 0.249, 11.68, 0.249, ivory);
      band(11.68, 0.249, 11.87, 0.271, edge);
      band(11.87, 0.271, 11.9, 0.328, ivory);
      band(11.9, 0.328, 12.018, 0.328, ivory);
      band(12.018, 0.328, 12.018, 0.192, ivory);
      band(12.018, 0.192, 11.977, -0.343, concrete);
      band(11.977, -0.343, 11.9, -0.525, concrete);
      band(11.9, -0.525, 11.71, -0.669, edge);
      band(11.71, -0.669, 11.38, -0.669, frames);
      m.tier(1);
      const strip = (r: number, y: number, s: number, h: number) => {
        m.beam(rim(a, r, y), rim(a, s, h), 0.054, ivory, F.Steel, "masonry", 0.079);
      };
      strip(12.031, 0.227, 11.999, -0.36);
      strip(11.999, -0.36, 11.922, -0.545);
      strip(11.922, -0.545, 11.721, -0.695);
      m.tier(0);
    }
  }
}

function platform(m: Model) {
  const { start, end, z, half } = islandAccess,
    pier = islandPier;
  m.frame(island);
  m.place("drum", 0, -2.51, 0, 22.94, 5.38, 22.94, concrete, F.Granite);
  m.place("drum", 0, 0.194, 0, 23.8, 0.068, 23.8, timber, F.Wood);
  m.box((start + end) / 2, 0.071, z, end - start, 0.31, half * 2, timber, F.Wood);
  m.box(
    0,
    0.071,
    (pier.start + pier.end) / 2,
    pier.half * 2,
    0.31,
    pier.end - pier.start,
    timber,
    F.Wood,
  );
  for (const s of [-1, 1]) {
    const x = -15.43,
      t = z + 1.08 * s;
    const p = local(island, x, t),
      bed = land(p.x, p.z) - 0.36;
    m.column(x, bed / 2, t, 0.47, -bed, concrete);
  }
  m.box(-15.43, -0.153, z, 0.46, 0.21, half * 2 - 0.12, frames, F.Steel);
  // Run the planks through the two openings in the circular rim. A
  // single course spans the joint so there are no overlapping surfaces.
  m.tier(2);
  const pitch = 0.146;
  for (let j = -79; j * pitch < pier.end; j++) {
    const t = j * pitch,
      r = Math.sqrt(Math.max(0, 11.63 ** 2 - t * t));
    const left = Math.abs(t - z) < half - 0.04 ? start : -r,
      right = t > pier.start ? Math.max(r, pier.half) : r;
    const row = j + 79;
    for (let x = Math.min(left, -right), i = 0; x < right; i++) {
      const b = Math.min(right, x + (i === 0 ? 1.42 + ((row * 7) % 9) * 0.228 : 3.65));
      if (b - x > 0.014)
        m.box(
          (x + b) / 2,
          0.231,
          t,
          b - x - 0.007,
          0.014,
          pitch - 0.005,
          boards[(row + 3 * i) % boards.length]!,
          F.Wood,
        );
      x = b;
    }
  }
  stageEdge(m);
  for (const { x, z, w, d, count } of islandRails) {
    m.box(x, 0.72, z, w || 0.03, 0.97, d || 0.03, [0x7b9992, 0x7a9194], F.RailGlass);
    m.box(x, 1.24, z, w || 0.073, 0.05, d || 0.073, frames, F.Steel);
    m.box(x, 0.253, z, w || 0.084, 0.045, d || 0.084, edge, F.Steel);
    for (let i = 0; i <= count; i++) {
      const u = x + w * (i / count - 0.5),
        v = z + d * (i / count - 0.5);
      m.box(u, 0.733, v, 0.175, 1, 0.175, ivory);
      m.box(u, 0.773, v, 0.199, 0.75, 0.199, lamp, F.Light);
      m.tier(2);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          m.box(u + 0.089 * a, 0.733, v + 0.089 * b, 0.027, 1, 0.027, ivory, F.Steel);
      m.box(u, 1.214, v, 0.208, 0.052, 0.208, ivory, F.Steel);
      m.tier(0);
    }
  }
}

function stage(m: Model) {
  // Keep the service doors in their reveals. The audience sees a plain
  // white sounding wall backed by the curved glazing on the lake side.
  for (let i = -15; i < 15; i++) {
    const a = ((i + 0.5) * pi) / 30;
    m.frame(offset(island, 10.94 * Math.sin(a), 10.94 * Math.cos(a), a));
    m.box(0, 2.19, 0, 1.116, 3.9, 0.17, pane, F.Glass);
    m.box(-0.566, 2.16, 0, 0.044, 3.9, 0.23, frames, F.Steel);
    m.box(0, 4.36, 0, 1.17, 0.63, 0.41, ivory);
    m.box(0, 5.66, 0, 1.17, 0.055, 0.06, ivory);
    m.box(-0.57, 5.14, 0, 0.05, 1.04, 0.08, ivory);
    m.tier(1);
    for (let j = 1; j < 5; j++) m.box(0, 4.58 + j * 0.2, 0, 1.165, 0.022, 0.033, edge, F.Steel);
  }
  m.frame(island);
  m.box(0, 2.286, 5.16, 18.88, 4.15, 0.37, ivory);
  m.box(0, 4.352, 5.16, 18.94, 0.1, 0.53, edge, F.Steel);
  m.box(0, 0.303, 4.96, 18.86, 0.149, 0.046, concrete);
  // A glazed double leaf and paired handles on the short lake landing.
  m.box(0, 1.763, 11.055, 0.066, 3.06, 0.079, frames, F.Steel);
  m.box(0, 3.283, 11.055, 2.26, 0.091, 0.079, frames, F.Steel);
  for (const s of [-1, 1]) {
    m.box(s * 1.08, 1.763, 11.02, 0.073, 3.06, 0.115, frames, F.Steel);
    m.box(s * 8.89, 2.295, 4.934, 1.42, 4.15, 0.345, ivory);
    const x = s * 7.66;
    m.box(x, 1.395, 4.958, 1.15, 2.365, 0.052, frames, F.Steel);
    m.box(x, 1.385, 4.905, 1.063, 2.315, 0.086, marble);
    m.tier(2);
    m.box(s * 0.108, 1.702, 11.19, 0.042, 1.21, 0.056, edge, F.Steel);
    for (const y of [1.14, 2.26]) m.box(s * 0.108, y, 11.11, 0.047, 0.046, 0.19, edge, F.Steel);
    m.box(x - s * 0.29, 1.907, 4.85, 0.193, 0.706, 0.034, edge, F.Steel);
    m.box(x - s * 0.29, 1.907, 4.821, 0.134, 0.642, 0.026, pane, F.Glass);
    m.box(x - s * 0.397, 1.256, 4.847, 0.088, 0.245, 0.033, frames, F.Steel);
    m.box(x - s * 0.32, 1.298, 4.8, 0.211, 0.038, 0.069, edge, F.Steel);
    m.tier(0);
  }
  const point = (a: number): XYZ => [10.85 * Math.sin(a), 4.32, 10.85 * Math.cos(a)];
  const end = Math.acos(5.16 / 10.85);
  for (let i = -11; i < 11; i++)
    m.face([0, 4.32, 5.16], point((i * end) / 11), point(((i + 1) * end) / 11), concrete);
}

function canopy(m: Model) {
  // The fabric stops above the spring points, exposing the red steel
  // fans. Parallel inner rails carry the small downlights under the sail.
  const spring = (s: number) => (s < 0 ? islandSpring.z : 0);
  const roof = (u: number, s: number, t: number, drop = 0): XYZ => {
    const angle = u * pi;
    const flare = Math.pow(Math.sin(angle), 1.05);
    const z = spring(s) * (1 - flare) + s * (0.62 + 10.51 * t) * flare;
    return [
      islandSpring.x * Math.cos(angle),
      0.18 + (13.67 - 3.61 * t * t) * Math.sin(angle) - drop,
      z,
    ];
  };
  const ribs: Paint = [0xa99c88, 0x9d5758];
  // A separate weather strip joins the two inner ribs above the stage.
  // Leave the shoulders open over the two ends of the transverse walk.
  // The middle of the lining and the outward face have opposite winding.
  const seam: Paint = [0xf4eeea, 0xf4d5d6];
  for (let i = 6; i < 26; i++) {
    const l = i / 32,
      r = (i + 1) / 32;
    m.quad(roof(l, -1, 0), roof(r, -1, 0), roof(r, 1, 0), roof(l, 1, 0), seam);
    m.quad(
      roof(l, -1, 0, 0.036),
      roof(l, 1, 0, 0.036),
      roof(r, 1, 0, 0.036),
      roof(r, -1, 0, 0.036),
      seam,
    );
    if (i % 2 === 0)
      m.beam(roof(l, -1, 0, 0.067), roof(l, 1, 0, 0.067), 0.086, ribs, F.Steel, "masonry");
  }
  for (const u of [6 / 32, 26 / 32]) m.beam(roof(u, -1, 0), roof(u, 1, 0), 0.121, rail);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 32; i++) {
      const a = i / 32,
        b = (i + 1) / 32,
        covered = i >= 4 && i < 28;
      for (let j = 0; j < 8; j++) {
        const t = j / 8,
          h = (j + 1) / 8;
        if (covered) {
          const color: Paint = j % 2 ? [0xf4ebe1, 0xe2b2b1] : [0xf1e7df, 0xe4bcbd];
          // Face the inner lining into the auditorium and the weather skin
          // outwards. The perimeter tubes enclose the gap between them.
          const l = s > 0 ? a : b,
            r = s > 0 ? b : a;
          m.quad(roof(l, s, t), roof(r, s, t), roof(r, s, h), roof(l, s, h), color);
          m.quad(
            roof(l, s, t, 0.036),
            roof(l, s, h, 0.036),
            roof(r, s, h, 0.036),
            roof(r, s, t, 0.036),
            color,
          );
          if (j % 2 === 0)
            m.beam(roof(a, s, t, 0.084), roof(b, s, t, 0.084), 0.108, ribs, F.Steel, "masonry");
          if (i % 2 === 0) {
            m.beam(roof(a, s, t, 0.067), roof(a, s, h, 0.067), 0.086, ribs, F.Steel, "masonry");
            if (i % 4 === 0 && j % 2 === 1) {
              m.tier(2);
              const [x, y, z] = roof(a, s, t, 0.16);
              m.column(x, y, z, 0.19, 0.182, frames, F.Steel, "pole");
              m.column(x, y - 0.093, z, 0.146, 0.018, lamp, F.Light, "pole");
              m.tier(0);
            }
          }
        }
        if (j % 2 === 0)
          m.beam(roof(a, s, t), roof(b, s, t), !covered || j === 0 ? 0.221 : 0.107, rail);
      }
      m.beam(roof(a, s, 1), roof(b, s, 1), 0.235, rail);
    }
    for (let j = 0; j < 8; j++)
      m.beam(roof(0.875, s, j / 8), roof(0.875, s, (j + 1) / 8), 0.107, ribs);
    for (const x of [-islandSpring.x, islandSpring.x]) {
      m.box(x, -2.49, spring(s), 0.91, 5.43, 1.32, concrete);
      m.box(x, 0.24, spring(s), 0.73, 0.119, 1.17, frames, F.Steel);
    }
  }
}

// Sweep the level paving and its retaining wall along the audience bank.
function terrace(m: Model) {
  const aisles = [-1.11, -0.72, 0, 0.72, 1.11];
  const { inner, outer, height, angle } = islandPromenade;
  const at = (a: number, r: number) => local(island, -r * Math.sin(a), -r * Math.cos(a));
  const floor = (a: number, r: number) => {
    const p = at(a, r);
    return land(p.x, p.z);
  };
  const sand: Paint = [0xcbb098, 0xd6b48d],
    stone: Paint = [0x776759, 0x62656c];
  const node = (a: number, r: number, y = height): XYZ => [-r * Math.sin(a), y, -r * Math.cos(a)];
  const edgeAt = (a: number) => [
    node(a, outer, -0.2),
    node(a, outer),
    node(a, outer - 0.12),
    node(a, inner + 0.08),
    node(a, inner),
    node(a, inner, 0.012),
    node(a, inner, lakeLevel - 0.47),
  ];
  m.frame(island);
  // Close both exposed ends of the masonry walk where it meets the bank.
  for (const s of [-1, 1]) {
    const a = s * angle,
      low = lakeLevel - 0.47;
    const innerEnd = node(a, inner),
      outerEnd = node(a, outer);
    if (s > 0)
      m.quad(innerEnd, outerEnd, node(a, outer, low), node(a, inner, low), stone, F.Granite);
    else m.quad(outerEnd, innerEnd, node(a, inner, low), node(a, outer, low), stone, F.Granite);
  }
  let left = edgeAt(-angle);
  for (let i = 1; i <= 116; i++) {
    const right = edgeAt(angle * (i / 58 - 1));
    for (let j = 0; j < left.length - 1; j++) {
      const tone = j === 2 ? sand : j === 5 ? stone : edge;
      m.quad(left[j + 1]!, left[j]!, right[j]!, right[j + 1]!, tone, F.Granite);
    }
    left = right;
  }
  for (let i = 0; i < 7; i++) {
    const r = 20.86 + 2.07 * i,
      count = Math.ceil((2.31 * r) / 0.695),
      pitch = 2.31 / count;
    for (let j = 0; j < count; j++) {
      const a = (j + 0.5) * pitch - 1.155;
      if (aisles.some((angle) => Math.abs(a - angle) * r < 1.115)) continue;
      const x = -r * Math.sin(a),
        z = -r * Math.cos(a);
      const y = floor(a, r);
      m.box(
        x,
        y - 0.054,
        z,
        pitch * r - 0.023,
        0.217,
        0.38,
        j % 4 === 0 ? 0x9a978c : 0xb1aa9f,
        F.Granite,
        a,
      );
    }
  }
  for (const a of aisles) {
    m.frame(offset(island, 0, 0, a));
    const start = outer - 0.065;
    const steps = Math.ceil((33.84 - start) / (a === 0 ? 0.54 : 0.718));
    const depth = (33.84 - start) / steps;
    for (let i = 0; i < steps; i++) {
      const r = start + (i + 0.5) * depth,
        y = floor(a, r + depth / 2) + 0.016;
      const soil = floor(a, r - depth / 2) - 0.105;
      m.box(
        0,
        (soil + y) / 2,
        -r,
        1.55,
        y - soil,
        depth + 0.003,
        i % 4 === 0 ? 0x874d40 : 0x985848,
        F.Brick,
      );
      m.tier(2);
      m.box(0, y - 0.04, -r + depth / 2, 1.568, 0.082, 0.072, [0xa47764, 0xad7255], F.Granite);
      m.tier(0);
    }
  }
}

export function waterfront(m: Model) {
  m.site("bridge");
  footbridge(m);
  m.site("island");
  platform(m);
  stage(m);
  canopy(m);
  terrace(m);
}
