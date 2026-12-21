import { Campus, post, disk } from "./campus";
import { teachingGate, coastalHousing, eastPaths, residencePlan, staffPlan } from "./east-plan";
import { distanceToSegment, type Outline } from "./geography";
import { crossesRoad } from "./paving";
import { canopy, flowers } from "./plants";
import { terrainHeight } from "./relief";
import { segments } from "./terrain";

const paving = "#c2b8a4",
  curb = "#d8d3c6",
  clay = "#b7775f";
const sides = [-1, 1];
const tunnelWalk: Outline = [
  [814, -186.93],
  [834, -187.9],
  [848, -191],
  [856, -197],
  [975, -286],
];
const clearways = [...eastPaths, tunnelWalk];

function free(c: Campus, u: number, v: number, r: number) {
  const { x, z } = c.project(u, v);
  if (c.game.solid(x, z, r) || crossesRoad(x, z, -1, 0.65)) return false;
  return !clearways.some((p) =>
    p.some((b, i) => i > 0 && distanceToSegment(x, z, p[i - 1]!, b) < 4.76),
  );
}

function plant(c: Campus, x: number, z: number, scale: number, palm = false) {
  if (!free(c, x, z, 3.5 * scale)) return;
  c.tree(x, z, palm, scale);
  // Root flare and layered understorey around the existing branching tree kit.
  c.add(post, x, 0.13, z, 0.33 * scale, 0.27, 0.33 * scale, "#645242");
  for (let i = 0; i < 5; i++) {
    const yaw = i * 2.4,
      radius = 0.44 + 0.23 * c.rnd();
    c.add(
      canopy,
      x + Math.cos(yaw) * radius,
      0.29,
      z + Math.sin(yaw) * radius,
      1.55,
      0.84,
      1,
      i % 2 ? "#73934a" : "#65844a",
      yaw,
      0,
      0.41,
    );
  }
}

function bed(c: Campus, x: number, z: number, w: number, bloom = false) {
  c.box(x, 0.112, z, w, 0.24, 1.62, curb);
  c.box(x, 0.234, z, w - 0.17, 0.044, 1.44, "#5b5e39");
  const n = Math.ceil(w / 1.01);
  for (let i = 0; i < n; i++) {
    const u = x + w * ((i + 0.5) / n - 0.5),
      h = 0.91 + 0.34 * c.rnd();
    const leaf = i % 3 === 1 ? "#7a9f47" : "#607f3f";
    c.add(canopy, u, 0.54, z, 1.97, h, 1, leaf, c.rnd() * 0.33, 0, 0.33);
    c.add(canopy, u, 0.54, z, 1.85, h, 1, leaf, 1.34 + c.rnd() * 0.5, 0, -0.47);
    if (bloom && i % 3 !== 1)
      c.add(flowers, u, 0.87, z + 0.08, 1.54, 1.05, 1, i % 2 ? "#f4888d" : "#f4b352", i * 0.87);
  }
}

function light(c: Campus, x: number, z: number, side: number, tall = false) {
  if (!free(c, x, z, 0.73)) return;
  const h = tall ? 8.5 : 5.35;
  c.add(post, x, h * 0.5, z, 0.084, h, 0.084, curb);
  c.add(post, x, 0.44, z, 0.15, 0.86, 0.15, "#96968b");
  c.box(x, h + 0.15, z + side * 0.75, 0.075, 0.085, 1.62, curb, 0, 0, -0.21 * side);
  c.box(x, h + 0.308, z + side * 1.72, 0.41, 0.136, 0.91, "#9da3a1");
  c.box(x, h + 0.231, z + side * 1.76, 0.34, 0.047, 0.77, "#fff3cf");
  c.solid(x, z, 0.19, 0.19, h);
}

function parked(c: Campus, x: number, z: number, color: string, van = false) {
  if (!free(c, x, z, 2.5)) return;
  c.solid(x, z, 4.49, 1.88, van ? 2.28 : 1.54);
  const h = van ? 1.07 : 0.585,
    length = van ? 3.88 : 2.53,
    center = van ? x : x - 0.14;
  c.box(x, 0.634, z, 4.42, 0.61, 1.87, color);
  c.box(center, 0.944 + h / 2, z, length, h, 1.687, "#31434b");
  c.box(center, 0.961 + h, z, length + 0.09, 0.096, 1.72, color);
  for (const s of sides) {
    const edge = z + s * 0.855;
    for (const d of [-1, 0, 1])
      c.box(center + d * (length * 0.5 - 0.07), 0.944 + h / 2, edge, 0.087, h, 0.058, color);
    c.box(x + 2.22, 0.68, z + s * 0.612, 0.071, 0.193, 0.49, "#fff8dd");
    c.box(x - 2.22, 0.668, z + s * 0.619, 0.071, 0.171, 0.49, "#ad242d");
    c.box(x + 1.02, 1.056, z + s * 0.955, 0.182, 0.133, 0.192, color);
    for (const d of sides) {
      c.add(
        disk,
        x + d * 1.46,
        0.372,
        z + s * 0.843,
        0.335,
        0.244,
        0.335,
        "#23252a",
        0,
        0,
        Math.PI / 2,
      );
      c.add(
        post,
        x + d * 1.46,
        0.372,
        z + s * 0.974,
        0.184,
        0.032,
        0.184,
        "#bdc3c7",
        0,
        0,
        Math.PI / 2,
      );
    }
    c.box(x + s * 2.26, 0.548, z, 0.037, 0.159, 0.405, "#264d82");
  }
}

// Way 127162296 runs north-south just east of the actual gate.
// Avoid a second entrance and a fictitious avenue across the southern lawn.
function promenade(c: Campus) {
  c.place(teachingGate.x, teachingGate.z, teachingGate.yaw);
  for (const s of sides) {
    for (let i = 0; i < 3; i++) {
      const x = s * (14 + i * 10);
      light(c, x, 6, s, true);
      bed(c, x, 2.2, 8, true);
      plant(c, x, 4.4, 0.84, true);
    }
  }
  c.place();
  for (let i = 0; i < 12; i++) {
    const x = 725 + i * 19;
    plant(c, x, 483 + 0.21 * (x - 724), 1.03);
    plant(c, x + 10, 504 + 0.21 * (x - 724), 0.84, true);
  }
  for (let x = 717; x < 950; x += 13) plant(c, x, 360 + Math.sin(x) * 6, 1.15);
  for (let z = 391; z < 462; z += 13) plant(c, 946, z, 0.96, z % 3 === 1);
  for (const x of [741, 747, 753]) parked(c, x, 442, "#e0e3e7");
}

function dormitoryGate(c: Campus) {
  segments(tunnelWalk, (x, z, length, a) => {
    c.place(x, z, a);
    c.box(0, 0.013, 0, length + 1.18, 0.083, 8.1, "#908c80");
    if (length < 80) return;
    for (const side of sides) {
      c.box(0, 0.045, side * 4.16, length, 0.115, 0.32, curb);
      c.box(0, 0.023, side * 9.04, length, 0.102, 9.43, clay);
      c.box(0, 0.076, side * 5.19, length, 0.013, 0.37, "#debc95");
      for (let i = -67; i <= 67; i += 3.42)
        c.box(i, 0.077, side * 9.04, 0.021, 0.011, 9.34, "#82584c");
      for (let i = 0; i < 19; i++) {
        // The existing avenue plants one tree per bay. Frame each root well.
        const u = -66.53 + i * 7.56;
        c.box(u, 0.114, side * 6.78, 2.43, 0.198, 2.43, paving);
        c.box(u, 0.216, side * 6.78, 2.17, 0.036, 2.17, "#6e6345");
        for (let j = 0; j < 3; j++)
          c.add(canopy, u - 0.65 + j * 0.66, 0.42, side * 6.78, 1.25, 0.99, 1, "#809950", j * 0.78);
        if (i % 3 === 0) light(c, u + 3.6, side * 5.85, -side);
        if (i % 3 === 2) bed(c, u + 3.6, side * 7, 4.54, true);
      }
      for (let j = 0; j < 7; j++) {
        const u = -53 + 18.6 * j;
        c.box(u, 0.084, side * 10.5, 5.85, 0.012, 2.75, "#e2cfba");
        c.box(u, 0.092, side * 10.5, 5.61, 0.011, 2.52, "#968579");
        if ((j + (side > 0 ? 1 : 0)) % 3 !== 1)
          parked(c, u, side * 10.5, ["#232d32", "#a3adaf", "#dfdad0", "#8e3932"][j % 4]!, j === 0);
      }
    }
  });
  c.place(856, -197, 0.644);
  c.box(-7, 0.012, 0, 15, 0.068, 23, "#a39d94");
  for (const s of sides) {
    bed(c, -8, s * 9.36, 7.57, true);
    plant(c, -8, s * 10.43, 0.87);
    for (let i = 0; i < 3; i++) {
      const u = -2.85 - i * 1.86;
      c.add(post, u, 0.352, s * 3.59, 0.116, 0.7, 0.116, "#a4a4a1");
      c.add(post, u, 0.529, s * 3.59, 0.121, 0.093, 0.121, "#e7bb5d");
    }
  }
  parked(c, -7.44, 5.93, "#e1dfcd", true);
  parked(c, -11.91, -5.85, "#273133");
  c.place();
  for (const x of [821, 831]) {
    plant(c, x, -199, 1.08);
    plant(c, x, -178, 1.03);
  }
}

function courts(c: Campus) {
  residencePlan.forEach(([x, z, a, w, d], i) => {
    c.place(x, z, a);
    c.base = terrainHeight(x, z);
    c.box(0, 0.016, d / 2 + 10.2, w + 3, 0.057, 6.49, "#b7ab97");
    c.box(0, 0.038, d / 2 + 7.49, w + 3, 0.048, 0.14, curb);
    c.box(0, 0.044, d / 2 + 3.72, 6.22, 0.069, 5.48, "#cfc8be");
    for (const s of sides) {
      const u = s * (w / 2 - 3);
      plant(c, u, d / 2 + 5.05, 0.81);
      plant(c, u * 0.76, -d / 2 - 5.43, 1.02);
      plant(c, u * 0.39, d / 2 + 11.92, 0.71, i % 4 === 0);
      if (i % 2 === 0) light(c, u * 0.52, d / 2 + 6.4, 1);
      if (free(c, u, -d / 2 - 2.85, 1)) bed(c, u * 0.76, -d / 2 - 2.85, 8, true);
    }
    c.base = undefined;
  });
  for (const [x, z, a, w, d] of staffPlan) {
    c.place(x, z, a);
    for (const s of sides) {
      const v = s * (d / 2 + 10.63);
      c.box(0, 0.005, v, w + 5, 0.065, 4.56, clay);
      c.box(0, 0.047, v - 2.24 * s, w + 5, 0.067, 0.18, paving);
      for (const side of sides) {
        const u = side * w * 0.273;
        bed(c, u, v + 3.4 * s, w * 0.381);
        plant(c, u, v - 4.46 * s, 0.81, true);
        plant(c, u * 1.71, v + 4.34 * s, 0.97);
      }
      c.box(s * (w / 2 + 5.2), 0.006, 0, 3.36, 0.074, d + 25, clay);
      light(c, s * (w / 2 + 3), -3.8, s);
    }
  }
  c.place();
  c.box(1111, 0.005, -497, 72, 0.068, 3.5, clay);
  for (const s of sides) {
    bed(c, 1112, -497 + s * 3, 37);
    for (let j = 0; j < 4; j++) plant(c, 1096 + j * 11, -497 + s * 7.9, 0.98, j % 2 === 1);
  }
}

function seaside(c: Campus) {
  for (const [x, z, a, w, d] of coastalHousing) {
    c.place(x, z, a);
    for (const s of sides) {
      c.box(0, 0.003, s * (d / 2 + 3), w + 1, 0.049, 2.97, paving);
      plant(c, s * w * 0.34, d / 2 + 5.45, 0.77, true);
      plant(c, s * w * 0.31, -d / 2 - 6.22, 0.88);
      if (free(c, s * w * 0.21, d / 2 + 5.31, 1.31)) bed(c, s * w * 0.21, d / 2 + 5.31, 9.6, true);
    }
  }
  c.place();
  c.box(67, 0.009, 167, 139, 0.048, 3.37, "#bfa484");
  for (const x of [4, 19, 52, 67, 83, 103, 137]) {
    const z = 167 + (x % 2 ? 1 : -1) * 4.9;
    plant(c, x, z, 1.08);
    if (x % 2) light(c, x + 4.03, z, -1);
  }
  for (const x of [38, 97]) {
    c.box(x, 0.001, 176, 2.77, 0.068, 48, paving);
    plant(c, x, 183, 1.06);
  }
  for (const x of [59, 72, 95, 115, 134]) plant(c, x, 204, 0.65, true);
}

export function eastGardens(c: Campus) {
  const seed = c.seed;
  c.place();
  c.base = undefined;
  promenade(c);
  dormitoryGate(c);
  courts(c);
  seaside(c);
  c.place();
  c.seed = seed;
}
