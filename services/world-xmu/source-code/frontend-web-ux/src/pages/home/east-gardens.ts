import { dormSteps } from "./housing-steps";
import { walks } from "./walk-surfaces";
import { approach, gradeAt } from "./campus-approaches";
import { terrainHeight } from "./relief";
import { GradedPaving, footing } from "./graded-paving";
import { Campus, post, disk } from "./campus";
import {
  academics,
  teachingGate,
  coastalHousing,
  eastPaths,
  residencePlan,
  staffPlan,
} from "./east-plan";
import { distanceToSegment, type Outline } from "./geography";
import { crossesRoad } from "./paving";
import { canopy, flowers } from "./plants";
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

function bed(c: Campus, paths: GradedPaving, x: number, z: number, w: number, bloom = false) {
  paths.box(x, 0.112, z, w, 0.24, 1.62, curb);
  paths.box(x, 0.234, z, w - 0.17, 0.044, 1.44, "#5b5e39");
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
  const paths = new GradedPaving(c);
  c.place(teachingGate.x, teachingGate.z, teachingGate.yaw);
  for (const s of sides) {
    for (let i = 0; i < 3; i++) {
      const x = s * (14 + i * 10);
      light(c, x, 6, s, true);
      bed(c, paths, x, 2.2, 8, true);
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
  paths.finish();
}

function dormitoryGate(c: Campus) {
  const road = new GradedPaving(c);
  segments(tunnelWalk, (x, z, length, a) => {
    c.place(x, z, a);
    road.box(0, 0.013, 0, length + 1.18, 0.083, 8.1, "#908c80");
    if (length < 80) return;
    for (const side of sides) {
      road.box(0, 0.045, side * 4.16, length, 0.115, 0.32, curb);
      road.box(0, 0.023, side * 9.04, length, 0.102, 9.43, clay);
      road.box(0, 0.076, side * 5.19, length, 0.013, 0.37, "#debc95");
      for (let i = -67; i <= 67; i += 3.42)
        road.box(i, 0.077, side * 9.04, 0.021, 0.011, 9.34, "#82584c");
      for (let i = 0; i < 19; i++) {
        // The existing avenue plants one tree per bay. Frame each root well.
        const u = -66.53 + i * 7.56;
        road.box(u, 0.114, side * 6.78, 2.43, 0.198, 2.43, paving);
        road.box(u, 0.216, side * 6.78, 2.17, 0.036, 2.17, "#6e6345");
        for (let j = 0; j < 3; j++)
          c.add(canopy, u - 0.65 + j * 0.66, 0.42, side * 6.78, 1.25, 0.99, 1, "#809950", j * 0.78);
        if (i % 3 === 0) light(c, u + 3.6, side * 5.85, -side);
        if (i % 3 === 2) bed(c, road, u + 3.6, side * 7, 4.54, true);
      }
      for (let j = 0; j < 7; j++) {
        const u = -53 + 18.6 * j;
        road.box(u, 0.084, side * 10.5, 5.85, 0.012, 2.75, "#e2cfba");
        road.box(u, 0.092, side * 10.5, 5.61, 0.011, 2.52, "#968579");
        if ((j + (side > 0 ? 1 : 0)) % 3 !== 1)
          parked(c, u, side * 10.5, ["#232d32", "#a3adaf", "#dfdad0", "#8e3932"][j % 4]!, j === 0);
      }
    }
  });
  c.place(856, -197, 0.644);
  road.box(-7, 0.012, 0, 15, 0.068, 23, "#a39d94");
  for (const s of sides) {
    bed(c, road, -8, s * 9.36, 7.57, true);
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
  road.finish();
}

// Approximate an exterior entrance at the centre of each housing frontage.
// Keep the lobby closed. The walk meets the public path through the planting.
function housingFront(c: Campus, paths: GradedPaving, w: number, v: number) {
  const { seed, base } = c;
  for (const side of sides) bed(c, paths, side * (w / 4 + 0.45), v + 4, w / 2 - 4.9, true);
  c.seed = seed;
  paths.box(0, 0.041, v + 3.3, 5.12, 0.066, 6.35, paving);
  const p = c.project(0, v + 1);
  c.base = terrainHeight(p.x, p.z);
  const lip = v + 1.92;
  const top = Math.max(c.base + 0.255, gradeAt(c, 0, lip + 1.5) + 0.19);
  approach(c, 0, lip, lip + 1.5, 4.1, top, 2, "#b7a794");
  c.support(0, top - c.base - 0.14, lip - 0.41, 4.1, 0.28, 0.82, "#b7a794");
  walks(c).landing(c, 0, lip - 0.41, 4.1, 0.82, top);
  c.support(0, 1.46, v + 0.46, 5.34, 2.94, 1.12, "#c9ac92");
  c.support(0, 1.39, v + 1.05, 4.25, 2.78, 0.15, "#3d4341");
  c.solid(0, v + 0.5, 5.34, 1.25, 3);
  c.box(0, 2.96, v + 1.55, 6.1, 0.3, 3.22, "#efe1c7");
  c.box(0, 3.16, v + 1.55, 6.22, 0.13, 3.32, "#675d50");
  for (const side of sides) {
    c.box(side * 0.61, 1.38, v + 1.146, 1.12, 2.42, 0.05, "#334c57");
    c.box(side * 1.63, 1.56, v + 1.146, 0.75, 2.06, 0.05, "#526977");
    c.box(side * 0.16, 1.25, v + 1.205, 0.053, 0.66, 0.105, "#dbbe82");
    c.box(side * 1.95, 2.787, v + 2.13, 0.58, 0.046, 0.2, "#fff2ce");
    c.support(side * 2.49, 1.41, v + 2.58, 0.35, 2.85, 0.46, "#cfb294");
    c.solid(side * 2.49, v + 2.58, 0.35, 0.46, 3);
  }
  c.base = base;
}

function courts(c: Campus) {
  const paths = new GradedPaving(c);
  // east-campus supplies the foliage. These are the masonry edges and soil
  // removed from the level Blender aprons in the game only.
  function planter(u: number, v: number, w: number, d: number) {
    paths.box(u, 0.11, v, w, 0.22, d, "#ada89f");
    paths.box(u, 0.25, v, w - 0.25, 0.09, d - 0.25, "#70904c");
  }
  residencePlan.forEach(([x, z, a, w, d], i) => {
    c.place(x, z, a);
    if (!c.scene.userData.recordLot) {
      footing(c, w, d, terrainHeight(x, z));
      dormSteps(c, x, z, a, d);
      paths.box(0, 0.015, d / 2 + 4, w + 4, 0.06, 7, "#ac8874");
      for (const side of sides) planter(side * w * 0.26, d / 2 + 2.4, w * 0.28, 1.6);
    }
    paths.box(0, 0.009, d / 2 + 10.2, w + 3, 0.057, 6.49, "#b7ab97");
    paths.box(0, 0.038, d / 2 + 7.49, w + 3, 0.048, 0.14, curb);
    paths.box(0, 0.044, d / 2 + 3.72, 6.22, 0.069, 5.48, "#cfc8be");
    for (const s of sides) {
      const u = s * (w / 2 - 3);
      plant(c, u, d / 2 + 5.05, 0.81);
      plant(c, u * 0.76, -d / 2 - 5.43, 1.02);
      plant(c, u * 0.39, d / 2 + 11.92, 0.71, i % 4 === 0);
      if (i % 2 === 0) light(c, u * 0.52, d / 2 + 6.4, 1);
      if (free(c, u, -d / 2 - 2.85, 1)) bed(c, paths, u * 0.76, -d / 2 - 2.85, 8, true);
    }
  });
  for (const [x, z, a, w, d] of staffPlan) {
    c.place(x, z, a);
    footing(c, w, d, terrainHeight(x, z));
    if (!c.scene.userData.recordLot) housingFront(c, paths, w, d / 2);
    // Keep the short ends close to the building where roads bend. Stop
    // the long strips and flower beds short of nearby street edges.
    for (const s of sides) {
      const v = s * (d / 2 + 7.2),
        end = w / 2 + 1.95;
      const clear = (u: number, z: number, margin: number) => {
        const p = c.project(u, z);
        return !crossesRoad(p.x, p.z, 0, margin);
      };
      let from = -end,
        to = end;
      while (from < to && !clear(from, v, 1.94)) from += 0.5;
      while (to > from && !clear(to, v, 1.94)) to -= 0.5;
      if (to - from > 2) {
        paths.box((from + to) / 2, 0.005, v, to - from, 0.065, 3.25, clay);
        paths.box((from + to) / 2, 0.047, v - 1.57 * s, to - from, 0.067, 0.15, paving);
      }
      for (const side of sides) {
        const u = side * w * 0.238,
          z = v + 3.25 * s;
        if (clear(u - 5, z, 1.54) && clear(u + 5, z, 1.54)) bed(c, paths, u, z, 9.6);
        plant(c, u * 1.68, z + 1.27 * s, 0.91, true);
      }
      const u = s * end;
      if (clear(u, -d / 2 - 4, 1.28) && clear(u, d / 2 + 4, 1.28))
        paths.box(u, 0.006, 0, 2.02, 0.074, d + 11.4, clay);
      light(c, s * (w / 2 + 3.38), -3.8, s);
    }
  }
  c.place();
  paths.box(1111, 0.005, -497, 72, 0.068, 3.5, clay);
  for (const s of sides) {
    bed(c, paths, 1112, -497 + s * 3, 37);
    for (let j = 0; j < 4; j++) plant(c, 1096 + j * 11, -497 + s * 7.9, 0.98, j % 2 === 1);
  }
  paths.finish();
}

function seaside(c: Campus) {
  const paths = new GradedPaving(c);
  for (const [x, z, a, w, d] of coastalHousing) {
    c.place(x, z, a);
    footing(c, w, d, terrainHeight(x, z), 0.3);
    for (const s of sides) {
      paths.box(0, 0.003, s * (d / 2 + 3), w + 1, 0.049, 2.97, paving);
      plant(c, s * w * 0.34, d / 2 + 5.45, 0.77, true);
      plant(c, s * w * 0.31, -d / 2 - 6.22, 0.88);
      if (free(c, s * w * 0.21, d / 2 + 5.31, 1.31))
        bed(c, paths, s * w * 0.21, d / 2 + 5.31, 9.6, true);
    }
  }
  c.place();
  paths.box(67, 0.009, 167, 139, 0.048, 3.37, "#bfa484");
  for (const x of [4, 19, 52, 67, 83, 103, 137]) {
    const z = 167 + (x % 2 ? 1 : -1) * 4.9;
    plant(c, x, z, 1.08);
    if (x % 2) light(c, x + 4.03, z, -1);
  }
  for (const x of [38, 97]) {
    paths.box(x, 0.001, 176, 2.77, 0.068, 48, paving);
    plant(c, x, 183, 1.06);
  }
  for (const x of [59, 72, 95, 115, 134]) plant(c, x, 204, 0.65, true);
  paths.finish();
}

export function eastGardens(c: Campus) {
  const seed = c.seed;
  c.place();
  c.base = undefined;
  // The original Blender schedule still contains these two flat landings.
  // In the game they are replaced with tessellated surfaces at the same sites.
  if (!c.scene.userData.recordLot) {
    for (const [x, z, yaw, w, d] of academics) {
      c.place(x, z, yaw);
      const floor = terrainHeight(x, z);
      footing(c, w, d, floor);
      // The white corner piers project past the rectangular shell on both
      // faces. Carry each one down to its own local grade, clear of the doors.
      for (const u of sides)
        for (const v of sides) {
          for (const face of [true, false]) {
            c.place(x, z, yaw);
            const p = c.project(
              u * (w / 2 + (face ? -1.15 : 0.84)),
              v * (d / 2 + (face ? 0.84 : -1.15)),
            );
            c.place(p.x, p.z, yaw);
            footing(c, face ? 2.42 : 2.01, face ? 2.01 : 2.42, floor);
          }
        }
    }
    c.place(847, 416, -0.09);
    const lab = new GradedPaving(c);
    lab.box(0, 0.01, 12, 38, 0.05, 25, "#c2b8a8");
    lab.finish();
    c.place(1111, -138, -0.82);
    const gate = new GradedPaving(c);
    gate.box(0, 0.03, 10, 47, 0.05, 20, "#bdb7ae");
    gate.finish();
  }
  promenade(c);
  dormitoryGate(c);
  courts(c);
  if (c.scene.userData.recordLot) seaside(c);
  else {
    // Satellite imagery and the university bird’s-eye view both show
    // tree cover between the Law and Arts buildings. Preserve the road,
    // the bend of the Arts approach and both nearby walking starts.
    c.place();
    c.base = undefined;
    c.game.areas.push({
      name: "海滨东区林坡",
      en: "East hillside",
      outline: [
        [382, 259.5],
        [486, 259.5],
        [494, 315],
        [447, 326],
        [398, 326],
        [380, 315],
      ],
    });
    c.seed = 390544;
    for (let row = 0; row < 6; row++)
      for (let col = 0; col < 10; col++) {
        const x = 389 + col * 10.8 + 4 * (row % 2) + 8 * (c.rnd() - 0.5);
        const z = 267.5 + row * 10.1 + 7 * (c.rnd() - 0.5);
        if (Math.hypot(x - 476.4, z - 260.7) < 8 || Math.hypot(x - 481.6, z - 294.8) < 6) continue;
        plant(c, x, z, 1.36 + c.rnd() * 0.68);
      }
  }
  c.place();
  c.seed = seed;
}
