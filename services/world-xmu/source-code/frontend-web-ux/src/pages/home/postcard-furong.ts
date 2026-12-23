import * as T from "three";
import { furongHouses, gardenGates } from "./furong-plan";
import { type Campus, disk, post, round } from "./campus";
import { windowBay } from "./living-kit";
import { canopy } from "./plants";
import { branch, hedge, palm, shadeTree } from "./postcard-garden";
import { Paving } from "./postcard-paving";
import { terrainHeight } from "./relief";

const iron = "#323136";
const gilt = "#d0a451";
const shade = new T.SphereGeometry(1, 16, 9);
const tyre = new T.TorusGeometry(0.33, 0.032, 5, 16);

function lantern(c: Campus, x: number, z: number) {
  c.box(x, 3.94, z - 0.47, 0.058, 0.076, 1.31, iron);
  c.add(post, x, 3.8, z, 0.018, 0.29, 0.018, iron);
  c.add(shade, x, 3.25, z, 0.62, 0.467, 0.62, "#e2181f");
  for (const y of [2.83, 3.67]) c.add(post, x, y, z, 0.28, 0.092, 0.28, gilt);
  c.add(post, x, 2.55, z, 0.102, 0.45, 0.102, "#c42c21");
  if (!c.high) return;
  // Silk ribs run between the two gilded collars.
  for (let j = 0; j < 10; j++) {
    const a = (Math.PI * j) / 5;
    c.add(
      shade,
      x + 0.42 * Math.sin(a),
      3.25,
      z + 0.42 * Math.cos(a),
      0.139,
      0.408,
      0.224,
      j % 2 ? "#ef302b" : "#d72024",
      a,
    );
  }
  for (let j = -2; j <= 2; j++)
    c.add(post, x + j * 0.056, 2.46, z, 0.021, 0.34 + 0.12 * Math.cos(j), 0.021, "#ed4824");
}

// The recessed grille fits inside living-kit.arcade. Preserve the original
// entrance, nameplate and building collision surface behind it.
function entrance(c: Campus, hall: number, f: number) {
  const z = f + 0.548;
  const stone = hall === 4 ? "#994933" : "#d9c5ab";
  for (const s of [-1, 1]) {
    const x = s * 3.69;
    windowBay(c, x, 2.37, f + 0.213, 1.37, 2.22, stone);
    if (c.high)
      for (let j = -3; j <= 3; j++) c.box(x + j * 0.158, 2.39, f + 0.34, 0.023, 2.03, 0.031, iron);
    if (hall !== 3) lantern(c, s * 2.86, f + 1.23);
    for (let j = 0; j < 19; j++)
      c.box(s * 5.19, 0.63 + j * 0.795, f + 0.244, j % 2 ? 0.46 : 0.63, 0.36, 0.126, stone);
  }
  for (const y of [4.14, 8.17, 12.1]) c.box(0, y, f + 0.2, 10.98, 0.15, 0.25, stone);
  for (let i = -10; i <= 10; i++) {
    const x = i * 0.199;
    const h = 2.915 + 1.473 * Math.sqrt(1 - (x / 2.081) ** 2);
    c.box(x, h / 2 + 0.1, z, i % 5 ? 0.03 : 0.077, h - 0.2, 0.054, iron);
    if (c.high) c.add(round, x, h - 0.16, z + 0.043, 0.047, 0.109, 0.055, gilt);
  }
  for (const y of [0.37, 1.55, 2.93]) c.box(0, y, z, 4.13, 0.084, 0.094, iron);
  for (const x of [-1.5, -0.5, 0.5, 1.5])
    for (const y of [0.97, 2.23]) {
      for (const s of [-1, 1]) {
        c.box(x + s * 0.103, y + 0.127, z + 0.045, 0.042, 0.34, 0.047, gilt, 0, s * 0.67);
        c.box(x + s * 0.103, y - 0.127, z + 0.045, 0.042, 0.34, 0.047, gilt, 0, -s * 0.67);
      }
    }
  if (hall === 4) {
    c.support(0, 0.023, f + 0.16, 4.09, 0.21, 2.691, "#9f9487", 0, disk);
    c.support(0, 0.161, f + 0.16, 3.85, 0.136, 2.33, "#c8c0b4", 0, disk);
    c.add(disk, 0, 0.235, f + 0.16, 3.61, 0.018, 2.15, "#ba7862");
  } else {
    for (let j = 0; j < 3; j++) {
      c.support(0, 0.052 + j * 0.099, f + 1.11 - j * 0.312, 5.21 - j * 0.25, 0.11, 0.78, "#cbbeab");
    }
  }
}

function cypress(c: Campus, x: number, z: number, h: number) {
  c.add(post, x, h * 0.39, z, 0.122, h * 0.78, 0.122, "#493f31");
  for (let k = 0; k < 3; k++) {
    const r = 2.36 - k * 0.54;
    for (let j = 0; j < 3; j++) {
      c.add(
        canopy,
        x,
        h * (0.39 + 0.18 * k),
        z,
        r,
        h * (0.62 - 0.055 * k),
        1,
        j % 2 ? "#396343" : "#315638",
        j * 1.05 + x * 0.63,
        0.046 * Math.sin(x * 3 + j),
      );
    }
  }
}

// Charcoal iron fence with a planted strip in front of each open arcade.
function arcadeGarden(c: Campus, hall: number, s: number, length: number, f: number) {
  const start = 5.66;
  const end = start + length - 0.36;
  const z = f + (hall < 3 ? 0.75 : 1.48);
  const [entry, exit] = gardenGates(length * 2 + 33);
  // The rail, its collision and the hedge all stop at the same two gates.
  for (const [lo, hi] of [
    [start, entry - 1.46],
    [entry + 1.46, exit - 1.46],
    [exit + 1.46, end],
  ] as const) {
    const width = hi - lo;
    const x = (s * (lo + hi)) / 2;
    c.solid(x, z, width, 0.098, 1.27);
    c.support(x, 0.102, z, width, 0.26, 0.21, "#897e70");
    for (const y of [0.32, 1.12]) c.box(x, y, z, width, 0.055, 0.055, iron);
    const n = Math.ceil(width / (c.high ? 0.218 : 0.42));
    for (let i = 0; i <= n; i++) {
      const u = s * (lo + (i * width) / n),
        w = i % 10 ? 0.031 : 0.072;
      c.box(u, 0.677, z, w, 1.24, w, iron);
      if (c.high && i % 3 === 0) c.add(round, u, 1.33, z, 0.04, 0.082, 0.04, gilt);
    }
    hedge(
      c,
      s * (lo + 0.66),
      z + 0.13,
      s * (width - 1.32),
      0,
      hall === 1 ? 0.64 : 0.52,
      hall === 3 ? "#94ae47" : "#62823c",
    );
  }
  if (hall === 1)
    for (let i = 0; i < 8; i++) {
      const u = 8.26 + 4.93 * i;
      if (Math.min(Math.abs(u - entry), Math.abs(u - exit)) > 2)
        cypress(c, s * u, z - 0.32, 4.76 + 0.8 * Math.sin(i * 8 + s));
    }
  const count = Math.round(length / 3.83),
    pitch = length / count;
  for (let i = 0; i < count; i++) {
    const bx = s * (5.5 + (i + 0.5) * pitch);
    // Pale voussoirs on the red arches, red on the fourth hall's stone.
    const r = pitch * 0.468,
      sy = 11.81 - pitch * 0.34 * 1.12;
    for (let k = 1; k < 12; k += 2) {
      const a = (Math.PI * k) / 12;
      c.box(
        bx + Math.cos(a) * r,
        sy + 0.68 * r * Math.sin(a),
        f - 0.039,
        0.184,
        0.282,
        0.105,
        hall === 4 ? "#b25438" : "#e2caaa",
        0,
        Math.atan2(0.68 * Math.cos(a), -Math.sin(a)),
      );
    }
    if (hall !== 1 && hall !== 2) continue;
    if ((i + hall + s) % 3 !== 0) continue;
    const y = i % 2 ? 7.45 : 11.12;
    const ink = ["#dde1df", "#698197", "#3b4c58", "#a1adbc", "#f2e6d2"];
    c.box(bx, y, f - 0.46, pitch - 0.52, 0.026, 0.024, iron);
    for (let j = -2; j <= 2; j++) {
      const u = bx + j * 0.47;
      const color = ink[(j + 2 + i) % ink.length]!;
      c.box(
        u,
        y - 0.35,
        f - 0.47,
        0.33,
        0.62 + 0.16 * Math.cos(u),
        0.044,
        color,
        0,
        0.047 * Math.sin(u),
      );
      if (c.high && j % 2) c.box(u, y - 0.184, f - 0.47, 0.474, 0.186, 0.051, color);
    }
  }
}

function bicycles(c: Campus, s: number, f: number) {
  const n = c.high ? 6 : 4;
  const z = f + 3.73;
  c.solid(s * 5.94, z, 4.68, 1.82, 1.05);
  for (let i = 0; i < n; i++) {
    const x = s * (4.05 + (3.78 * i) / (n - 1)),
      v = z + 0.24 * Math.sin(3.54 * i + s);
    const color = ["#57728c", "#afafac", "#395b62", "#373d4b"][i % 4]!;
    for (const d of [-1, 1]) {
      c.add(tyre, x, 0.364, v + d * 0.53, 1, 1, 1, "#262630", Math.PI / 2);
      branch(c, x, 0.365, v + d * 0.53, 0, 0.47, -d * 0.229, 0.03, color);
      branch(c, x, 0.365, v + d * 0.53, 0, 0.023, -d * 0.53, 0.025, color);
      if (c.high)
        for (let j = 0; j < 4; j++) {
          c.box(x, 0.366, v + d * 0.53, 0.01, 0.63, 0.011, "#a5a9a4", 0, 0, (j * Math.PI) / 4);
        }
    }
    branch(c, x, 0.385, v, 0, 0.439, 0.301, 0.034, color);
    c.box(x, 0.788, v, 0.054, 0.046, 0.65, color);
    c.box(x, 0.881, v - 0.321, 0.172, 0.071, 0.256, "#35312f");
    c.add(post, x, 0.926, v + 0.31, 0.024, 0.243, 0.024, "#878d8b");
    c.box(x, 1.042, v + 0.32, 0.538, 0.046, 0.051, "#adb0ab");
  }
}

function courtyard(c: Campus, hall: number, f: number) {
  const p = new Paving();
  // The first two entrances touch the lane. The garden-side entrances
  // instead have a continuous paved path between the two rows of trees.
  const street = hall <= 2;
  const half = street ? (hall === 1 ? 42 : 56) : 39;
  const step = c.high ? 0.91 : 1.76;
  const across = street ? 10.8 : 4.91;
  const uCount = Math.ceil((half * 2) / step),
    vCount = Math.ceil(across / step);
  const lane = (x: number) => (hall === 1 ? 12.66 + 0.00939 * x : 12.706 - 0.01838 * x);
  const start = (x: number) => (street ? lane(x) - 5.4 : f + 0.16);
  const colors = ["#aea79c", "#c5baaa", "#b9afa3", "#b4ab9a", "#c2bbae"];
  for (let i = 0; i < uCount; i++) {
    const u = -half + (2 * half * i) / uCount,
      v = u + (2 * half) / uCount - 0.017;
    for (let j = 0; j < vCount; j++) {
      const a = (across * j) / vCount,
        b = a + across / vCount - 0.017;
      const color =
        colors[Math.floor(241 * Math.abs(Math.sin(2.4 * i + j * 7.51))) % colors.length]!;
      p.quad(
        [u, 0.047, start(u) + a],
        [u, 0.047, start(u) + b],
        [v, 0.047, start(v) + b],
        [v, 0.047, start(v) + a],
        color,
      );
    }
  }
  if (street) {
    for (let i = -half + 1; i < half - 2; i += 6) {
      p.quad(
        [i, 0.054, lane(i) - 0.048],
        [i, 0.054, lane(i) + 0.048],
        [i + 2.59, 0.054, lane(i + 2.59) + 0.048],
        [i + 2.59, 0.054, lane(i + 2.59) - 0.048],
        "#e9c468",
      );
    }
  } else {
    const far = hall === 3 ? 32.53 : 35.1;
    for (let j = 0; j < 23; j++) {
      const a = f + 5.02 + (j * (far - f - 5.02)) / 23,
        b = a + (far - f - 5.02) / 23 - 0.018;
      for (let i = -3; i < 3; i++)
        p.slab(i * 0.913, (i + 1) * 0.913 - 0.018, a, b, 0.046, colors[(i + 3 + j) % 5]!);
    }
  }
  p.finish(c);
  for (const s of [-1, 1]) {
    if (hall === 1) {
      for (let i = 0; i < 5; i++) shadeTree(c, s * (7 + i * 7.82), 19.86, 1.47);
    } else if (hall === 3) {
      for (let i = 0; i < 4; i++) {
        const x = s * (5.88 + 7.62 * i);
        palm(c, x, 13.95, 11.03 + 1.94 * Math.sin(i * 7 + s));
        shadeTree(c, x + 1.91 * s, 16.18, 1.46);
      }
      hedge(c, s * 3.12, 13.79, s * 34, 0.31, 0.87, "#a3ab3b");
    } else if (hall === 4) {
      bicycles(c, s, f);
      for (let i = 0; i < 4; i++) shadeTree(c, s * (8.73 + 7.34 * i), 14.33, 1.74);
      hedge(c, s * 8.36, 13.73, s * 28.9, 0, 0.68, "#b0b74c");
    }
  }
}

export function furongResidences(c: Campus) {
  const base = c.base;
  for (const [i, [x, z, a, width, depth]] of furongHouses.entries()) {
    c.place(x, z, a);
    c.base = terrainHeight(x, z);
    const hall = i + 1;
    entrance(c, hall, depth / 2);
    for (const s of [-1, 1]) arcadeGarden(c, hall, s, (width - 33) / 2, depth / 2);
    c.base = undefined;
    courtyard(c, hall, depth / 2);
  }
  c.base = base;
  c.place();
}
