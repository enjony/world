import * as T from "three";
import { type Campus, post, round } from "./campus";
import { canopy } from "./plants";
import { branch, hedge, palm } from "./postcard-garden";
import { Paving } from "./postcard-paving";

const link = new T.TorusGeometry(0.039, 0.009, 5, 8).scale(1.59, 0.92, 1);
// A cupped cross section and a bent tip keep petals distinct from the
// larger leaves. Both shapes are closed so backlighting reveals each fold.
function foldedBlade(width: number, length: number, curl: number) {
  const geometry = new T.SphereGeometry(1, 10, 8);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const t = (position.getY(i) + 1) / 2;
    position.setXYZ(
      i,
      x * width * (0.63 + 0.58 * t),
      length * t,
      width * (0.072 * position.getZ(i) + 0.34 * x * x) + curl * t * t * t,
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}
const blade = foldedBlade(0.157, 1.12, 0.23);
const petal = foldedBlade(0.043, 0.119, 0.062);

// The circular overlook occupies the rounded point south of the swans.
// Coordinates here follow the façade of Song'en, facing east out over the lake.
const eastX = -28.3,
  eastZ = 241.64;

function topiary(c: Campus, x: number, z: number, s: number) {
  c.solid(x, z, 0.31, 0.31, 2.51 * s);
  branch(c, x, 0, z, 0.21 * s, 2.43 * s, 0.14 * s, 0.104 * s, "#68503b");
  for (let i = 0; i < 4; i++) {
    const a = i * 2.4 + x;
    const h = (i === 3 ? 2.61 : 1.22 + i * 0.44) * s;
    const dx = (i === 3 ? 0.12 : 0.85) * s * Math.sin(a),
      dz = (i === 3 ? 0.15 : 0.75) * s * Math.cos(a);
    branch(c, x + 0.12 * s, h - 0.67 * s, z, dx, 0.68 * s, dz, 0.065 * s, "#694e34");
    for (let j = 0; j < 4; j++) {
      c.add(
        canopy,
        x + 0.12 * s + dx,
        h,
        z + dz,
        (i === 3 ? 2.72 : 1.78) * s,
        1.19 * s,
        1,
        j % 2 ? "#455d2d" : "#6e8b38",
        j * 1.21,
        0,
        0.43 * (j - 1.5),
      );
    }
  }
}

function roundel(c: Campus, p: Paving) {
  const x = eastX,
    z = eastZ;
  // A single surface with shared band boundaries keeps the inlay intact
  // on the sloping landward half. Subdivide long rays at every metre so
  // the edge of each stone follows the same surface as a walking visitor.
  const radius = [0, 1, 2, 3, 3.52, 4.2, 5, 6, 7, 8, 9.08, 9.29, 10.2, 11.1, 11.47, 11.75];
  const angle = Math.PI / 36;
  const point = (a: number, r: number): [number, number, number] => [
    x + r * Math.sin(a),
    0.081,
    z + r * Math.cos(a),
  ];
  for (let i = 0; i < 72; i++) {
    const a = i * angle,
      b = (i + 1) * angle;
    const light = i % 6 < 3;
    const stone = i % 3 === 1 ? (light ? "#887773" : "#ddd6c0") : light ? "#cebdab" : "#bdb0a9";
    for (let j = 1; j < radius.length; j++) {
      const r = radius[j - 1]!,
        next = radius[j]!;
      let color = stone;
      if (next <= 3.52) color = "#92817b";
      else if (next === 4.2) color = "#e6d8bc";
      else if (next === 9.29) color = "#f1e4cc";
      else if (next === 11.47) color = "#756463";
      else if (next === 11.75) color = "#e0d8c4";
      p.quad(point(a, r), point(a, next), point(b, next), point(b, r), color);
    }
  }
  p.ring(x, z, 11.75, 11.75, 0.081, "#a99d91", 0, 2 * Math.PI, -0.084);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      r = i % 2 ? 2.46 : 3.38;
    p.quad(
      [x + 0.68 * Math.sin(a - 0.4), 0.096, z + 0.68 * Math.cos(a - 0.4)],
      [x + r * Math.sin(a), 0.096, z + r * Math.cos(a)],
      [x + 0.68 * Math.sin(a + 0.4), 0.096, z + 0.68 * Math.cos(a + 0.4)],
      [x, 0.096, z],
      i % 2 ? "#ddc09f" : "#b85843",
    );
  }
  // Follow the existing crossing footpath. The grass bands on each side
  // separate the low arcs and leave the central approach unobstructed.
  for (let i = 0; i < 43; i++) {
    const v = 252.27 + i * 1.27,
      u = -33.261 + 0.10094 * (v - 240.163);
    for (const s of [-1, 1]) {
      const a = u + (s < 0 ? -2.22 : 0.014),
        b = u + (s < 0 ? -0.014 : 2.22),
        end = v + 1.245;
      p.quad(
        [a, 0.076, v],
        [a + 0.126, 0.076, end],
        [b + 0.126, 0.076, end],
        [b, 0.076, v],
        i % 3 ? "#c9c4b6" : "#bbb4a7",
      );
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const r = 14.77 + i * 2.76;
      const a = s > 0 ? 0.27 : -1.11,
        b = s > 0 ? 1.11 : -0.48;
      p.ring(x, z, r, r + 0.65, 0.216, "#cbc2a9", a, b);
      p.ring(x, z, r, r, -0.065, "#92846d", a, b, 0.216);
      p.ring(x, z, r + 0.65, r + 0.65, 0.216, "#867961", a, b, -0.065);
      for (const t of [a, b]) {
        const u = Math.sin(t),
          v = Math.cos(t);
        p.quad(
          [x + r * u, -0.065, z + r * v],
          [x + r * u, 0.216, z + r * v],
          [x + (r + 0.65) * u, 0.216, z + (r + 0.65) * v],
          [x + (r + 0.65) * u, -0.065, z + (r + 0.65) * v],
          "#9b9178",
        );
      }
    }
    topiary(c, -31.8 + s * 4.4, 254.41, 1 + 0.045 * s);
    hedge(c, x + s * 12.69, 243.77, s * 17.6, 1.8, 0.72);
    hedge(c, x + s * 15.31, 246.79, s * 13.56, 1.42, 0.48, "#87a64c");
  }
}

function balustrade(c: Campus, x: number, z: number, dx: number, dz: number, spans: number) {
  const len = Math.hypot(dx, dz) / spans,
    yaw = -Math.atan2(dz, dx);
  const n = c.high ? Math.round(len / 0.096) : 7;
  const height = (u: number) => 0.654 - 0.83 * u * (1 - u);
  for (let i = 0; i <= spans; i++) {
    const u = x + (dx * i) / spans,
      v = z + (dz * i) / spans;
    c.box(u, 0.244, v, 0.18, 0.72, 0.18, "#bdb7ab", yaw);
    c.add(post, u, 0.643, v, 0.064, 0.143, 0.064, "#5c6360");
    c.box(u, 0.562, v, 0.214, 0.065, 0.214, "#e0dbcd", yaw);
    c.solid(u, v, 0.186, 0.186, 0.694);
    if (i === spans) break;
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n,
        h = height(t);
      const a = Math.atan((1.66 * t - 0.83) / len);
      const px = u + (t * dx) / spans,
        pz = v + (t * dz) / spans;
      if (c.high) c.add(link, px, h, pz, 1, 1, 1, "#696d69", yaw, a, j % 2 ? 1.08 : 0);
      else c.box(px, h, pz, len / n + 0.012, 0.036, 0.036, "#626765", yaw, a);
    }
  }
}

function cannas(c: Campus, x: number, z: number) {
  const n = c.high ? 8 : 4;
  for (let i = 0; i < n; i++) {
    const u = x + 0.29 * i + Math.sin(i) * 0.17,
      v = z + Math.cos(i * 4.7) * 0.34;
    for (let j = 0; j < 4; j++) {
      const a = i * 1.87 + j * 2.4;
      c.add(
        blade,
        u,
        -0.07,
        v,
        1.1,
        0.83 + 0.32 * Math.sin(a),
        1,
        j % 2 ? "#517632" : "#377044",
        a,
        0,
        0.24 + 0.18 * j,
      );
    }
    if (i % 3 === 1) continue;
    const h = 1.02 + 0.24 * Math.cos(i * 2.3);
    c.add(post, u, h / 2, v, 0.014, h, 0.014, "#7e8b45");
    for (let j = 0; j < (c.high ? 3 : 2); j++) {
      const a = j * 2.4 + i;
      const px = u + 0.032 * Math.sin(a),
        pz = v + 0.032 * Math.cos(a);
      const y = h + 0.056 * j;
      c.add(round, px, y, pz, 0.037, 0.072, 0.037, "#ef781c");
      for (let k = 0; k < 5; k++) {
        const tint = ["#ed5523", "#f78e19", "#d93a1e", "#ffa821", "#f87812"][k]!;
        c.add(petal, px, y, pz, 1, k < 3 ? 1.12 : 0.86, 1, tint, a + k * 2.4, 0, 0.36 - 0.23 * k);
      }
    }
  }
}

function swanLookout(c: Campus, p: Paving) {
  balustrade(c, -7.65, 234.29, 4.08, -1.95, 2);
  balustrade(c, 2.37, 232.48, 8.85, -1.29, 4);
  for (const [x, z, dx, dz] of [
    [-7.72, 233.95, 4.14, -2.02],
    [-3.58, 231.93, 4.32, 0.4],
    [0.74, 232.33, 10.56, -1.54],
  ] as const) {
    const n = Math.ceil(Math.hypot(dx, dz) / 1.36);
    for (let i = 0; i < n; i++) {
      const u = x + (i * dx) / n,
        v = z + (i * dz) / n;
      p.quad(
        [u, 0.106, v - 0.03],
        [u, 0.106, v + 0.76],
        [u + dx / n - 0.017, 0.106, v + dz / n + 0.76],
        [u + dx / n - 0.017, 0.106, v + dz / n - 0.03],
        i % 2 ? "#bfb6a5" : "#cdc5b5",
      );
    }
  }
  cannas(c, -11.81, 237.16);
  cannas(c, 11.44, 230.11);
  for (let i = 0; i < (c.high ? 38 : 18); i++) {
    const a = 2.4 * i;
    const x = 11.65 + (i % 17) * 0.28;
    c.add(
      blade,
      x,
      -0.061,
      230.54 + 0.34 * Math.cos(a) - 0.13 * (x - 11.65),
      0.63,
      0.43 + 0.18 * Math.sin(a),
      0.68,
      i % 2 ? "#6b8f33" : "#52843b",
      a,
      0,
      0.4,
    );
  }
  hedge(c, 9.1, 233.41, 4.6, -1.21);
}

export function furongLake(c: Campus) {
  c.place(-757, -337, 1.16);
  const p = new Paving();
  roundel(c, p);
  swanLookout(c, p);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = eastX + s * (31.1 + Math.sin(i) * 2.6),
        z = 244 + 6.6 * i;
      palm(c, x, z, 9.56 + 1.64 * Math.sin(i * 3.06 + s));
    }
  }
  p.finish(c);
  c.place();
}
