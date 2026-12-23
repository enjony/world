import { approach, scienceStairs } from "./campus-approaches";
import { furongArcades } from "./furong-arcades";
import { arcadeBays, furongHouses } from "./furong-plan";
import * as T from "three";
import { Campus, roof, post } from "./campus";
import { hipRoof, granite, brick, sill, pane, arcade, windowBay } from "./living-kit";

export function library(c: Campus) {
  c.place(-834, -448);
  c.box(0, 8, -31, 80, 16, 51, brick);
  hipRoof(c, 0, 16, -31, 82, 52, 5, "#b05c38");
  c.box(-53.4, 8.5, -28, 24.5, 17, 87, "#dbcdb7");
  hipRoof(c, -53.4, 17, -28, 26.5, 89, 4, "#ad5c35");
  for (const y of [3.47, 8.67, 13.87]) {
    for (let j = -2; j <= 2; j++) windowBay(c, -53.4 + j * 4.16, y, 15.55, 2.29, 3.09);
    for (let j = 0; j < 19; j++) {
      const z = 12.76 - j * 4.44;
      for (const x of [-65.65, -41.15]) {
        c.box(x, y, z, 0.17, 3.09, 2.29, pane);
        c.box(x, y - 1.53, z, 0.36, 0.186, 2.54, sill);
        c.box(x, y, z, 0.21, 3.09, 0.11, granite);
      }
    }
  }
  c.box(0, 8, -5, 34, 16, 7.6, brick);
  c.box(0, 14.24, 0.16, 9.48, 3.48, 3.28, granite);
  c.box(0, 7.24, -1.11, 9.4, 10.44, 0.23, "#1c2022");
  arcade(c, 0, 1.95, 2.52, 7.38, 10.6, sill, false);
  for (let k = -3; k <= 3; k++) {
    c.box(k * 1.04, 3.58, -0.83, 0.99, 3.21, 0.21, pane);
    c.box(k * 1.04, 3.58, -0.69, 0.071, 3.21, 0.11, granite);
  }
  c.box(0, 5.34, -0.78, 8.64, 0.25, 0.29, granite);
  c.sign("图  书  馆", 0, 14.053, 1.816, 5.1, 1.4, "transparent", "#654a35", 0, "Library");
  c.sign("L I B R A R Y", 0, 13.167, 1.815, 4.96, 0.47, "transparent", "#654a35", 0, "English");
  for (let j = 0; j < 13; j++)
    c.box(0, (j + 1) * 0.079, 9.62 - j * 0.51, 33, (j + 1) * 0.158, 0.57, "#b0a18e");
  c.box(0, 1, 1.17, 33, 2, 4.38, "#b5a48c");
  c.box(0, 15.83, 0.31, 34, 0.38, 1.76, sill);
  for (const s of [-1, 1]) {
    c.box(s * 4.21, 7.22, 0.28, 1.08, 10.59, 3.26, granite);
    c.box(s * 10.45, 12.14, -0.45, 11.39, 7.23, 2.54, brick);
    c.box(s * 2.55, 17.12, 0.66, 5.91, 0.34, 0.55, sill, 0, -s * 0.51);
    for (let i = 0; i < 3; i++) {
      const x = s * (6.79 + 3.68 * i);
      arcade(c, x, 1.97, 1.59, 3.43, 6.77, brick, false);
      c.box(x, 5.24, -1.11, 3.74, 6.51, 0.21, "#20262a");
      c.box(x + s * 1.83, 5.34, 0.14, 0.45, 6.89, 2.62, brick);
      c.box(x + s * 1.83, 5.34, 1.51, 0.52, 6.89, 0.21, sill);
      c.add(garland, x, 7.3, 1.67, 0.29, 0.36, 0.28, "#ab241a");
      c.box(x, 7.84, 1.67, 0.056, 0.49, 0.054, "#684a3b");
      windowBay(c, x, 11.67, 0.93, 1.72, 3.08, sill);
    }
    const tx = s * 23.63;
    c.box(tx, 10.76, -4.59, 14.46, 21.52, 16.79, "#d5c5aa");
    c.box(tx, 4, 4, 14.69, 8, 0.66, "#9d988e");
    arcade(c, tx, 1.96, 5.04, 6.61, 5.65, "#aba599", true);
    c.box(tx, 13.72, 3.9, 8.18, 10.4, 0.22, brick);
    for (const y of [10.76, 16.73]) windowBay(c, tx, y, 4.13, 7.2, 3.76, sill);
    for (const u of [-1, 1]) c.box(tx + u * 5.17, 13.47, 3.85, 0.42, 10.35, 0.19, brick);
    for (const y of [7.93, 20.73, 21.28]) c.box(tx, y, -4.5, 15, 0.36, 17.44, sill);
    for (let j = -4; j <= 4; j++) {
      c.box(tx + j * 1.65, 21.02, 4.75, 0.22, 1.06, 2.75, granite);
      c.box(tx + j * 1.65, 20.38, 4.74, 0.22, 0.28, 2.85, granite, 0, 0, -0.47);
    }
    c.add(roof, tx, 22.69, -4.5, 9.3, 2.14, 10.95, "#a34c2d");
    c.box(tx, 21.53, -4.5, 18.65, 0.26, 21.9, granite);
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 3; j++)
        windowBay(c, s * (33.64 + 4.1 * i), 3.48 + j * 4.7, -5.47, 2.26, 2.89);
  }
  for (let j = 0; j < 15; j++) c.box(0, 16.1 + j * 0.17, 0.14, 10.26 - j * 0.67, 0.18, 1.3, brick);
  libraryReturns(c);
}

// real-world/web_images/思明校区图书馆总馆/01–03 show the stone window surrounds,
// brick infill and pale projecting eaves. The back, stair bays and bay counts
// are inferred from the model's front-wing modules, not surveyed elevations.
function libraryReturns(c: Campus) {
  const { ox, oz, axis } = c;
  const levels = [3.48, 8.18, 12.88];
  // Rotate each wall into the +Z convention of windowBay. Stop at the gap
  // between the stacks and west wing, leaving the narrow inner flank plain.
  c.place(ox, oz, axis + Math.PI);
  for (let j = -9; j <= 9; j++) {
    const x = 4.1 * j;
    if (Math.abs(j) === 6) {
      // Landing windows echo the two front towers. Stone jambs and
      // half-storey rails flank a continuous glazed stairwell.
      c.box(x, 7.85, 56.66, 3.92, 15.7, 0.42, granite);
      c.box(x, 8.01, 56.89, 2.32, 13.52, 0.15, pane);
      for (const s of [-1, 1]) {
        c.box(x + s * 1.25, 8.01, 56.94, 0.18, 13.72, 0.3, sill);
        c.box(x + s * 0.39, 8.01, 56.99, 0.082, 13.52, 0.1, granite);
      }
      for (let k = 0; k <= 6; k++) c.box(x, 1.25 + k * 2.25, 57.03, 2.78, 0.16, 0.26, sill);
    } else {
      for (const y of levels) windowBay(c, x, y, 56.55, 2.26, 2.89, sill);
    }
  }
  for (const y of [3.47, 8.67, 13.87])
    for (let j = -2; j <= 2; j++) windowBay(c, 53.4 + j * 4.16, y, 71.55, 2.29, 3.09);
  for (const y of [0.92, 5.75, 10.54, 15.6]) {
    const h = y === 15.6 ? 0.47 : 0.2;
    c.box(0, y, 56.57, 45.28, h, 0.37, granite);
    // The east return owns the corner. Its inside edge is at local x = 39.885.
    c.box(-33.2225, y, 56.57, 13.325, h, 0.37, granite);
    c.box(33.28, y, 56.57, 13.44, h, 0.37, granite);
  }
  for (const y of [0.96, 6.06, 11.25, 16.58]) c.box(53.4, y, 71.57, 24.5, 0.29, 0.44, granite);
  for (const s of [-1, 1]) {
    c.place(ox, oz, axis + (s * Math.PI) / 2);
    for (const y of [10.76, 16.73]) windowBay(c, s * 0.93, y, 30.91, 4.78, 3.76, sill);
  }
  // East wall, from z = -56.5 to -5.5.
  c.place(ox, oz, axis + Math.PI / 2);
  for (const y of levels)
    for (let j = -5; j <= 5; j++) windowBay(c, 31 + j * 4.24, y, 40.05, 2.26, 2.89, sill);
  for (const y of [0.92, 5.75, 10.54, 15.6])
    c.box(31.1275, y, 40.07, 51.255, y === 15.6 ? 0.47 : 0.2, 0.37, granite);
  c.place(ox, oz, axis);
}

const garland = new T.SphereGeometry(1, 10, 8);
const oculus = new T.CylinderGeometry(1, 1, 1, 32).rotateX(Math.PI / 2);
export function furongHalls(c: Campus, number: number) {
  const [x, z, a, w, d] = furongHouses[number - 1]!;
  c.place(x, z, a);
  const fourth = number === 4;
  const face = fourth ? "#b9ac91" : brick;
  const cap = fourth ? "#b35c3e" : "#4b6657";
  const front = d / 2;
  const { count, bay } = arcadeBays(w);
  c.box(0, 5.97, -1.27, w, 11.94, d - 2.54, face);
  hipRoof(c, 0, 12.04, 0, w + 1.3, d + 0.54, 2.51, cap);
  for (const s of [-1, 1]) {
    const cx = s * (w / 2 - 5.51);
    c.box(cx, 6.18, 0.035, 11.02, 12.36, d, face);
    hipRoof(c, cx, 12.47, 0, 13.08, d + 1.62, 2.72, cap);
    for (let j = 0; j < 3; j++) {
      for (let k = -1; k <= 1; k++)
        windowBay(c, cx + k * 3, 2.44 + 3.87 * j, front + 0.09, 1.4, 2.19);
      c.box(cx, 0.58 + j * 3.87, front + 0.12, 11.08, 0.19, 0.41, granite);
      for (let k = -1; k <= 1; k++) {
        const tz = k * 3.48;
        c.box((s * w) / 2, 2.45 + j * 3.87, tz, 0.21, 2.11, 1.47, pane);
        c.box((s * w) / 2, 1.38 + j * 3.87, tz, 0.35, 0.15, 1.72, sill);
      }
    }
    for (const dir of [-1, 1]) {
      for (let j = 0; j < 17; j++) {
        c.box(
          cx + dir * 5.22,
          0.44 + j * 0.693,
          front + 0.11,
          j % 2 ? 0.5 : 0.69,
          0.39,
          0.22,
          granite,
        );
      }
    }
    for (let i = 0; i < count; i++) {
      const bx = s * (5.5 + bay * (i + 0.5));
      c.box(bx, 6.02, front - 2.46, bay * 0.59, 11.51, 0.13, "#4a3c30");
      c.box(bx + (s * bay) / 2, 6, front - 0.26, 0.53, 12, 0.59, face);
      arcade(c, bx, 8.1, front - 0.24, bay, 3.71, face, false, 0.68);
      for (let j = 0; j < 3; j++) {
        const y = 0.41 + j * 3.89;
        c.box(bx, y, front - 1.39, bay, 0.21, 3.03, granite);
        if (j === 0) continue;
        c.box(bx, y + 1, front - 0.22, bay, 0.147, 0.34, sill);
        for (let t = 1; t < 8; t++) {
          const bx2 = bx + bay * (t / 8 - 0.5);
          c.box(bx2, y + 0.52, front - 0.22, 0.126, 0.88, 0.132, "#376855");
          if (c.high) c.box(bx2, y + 0.56, front - 0.22, 0.23, 0.31, 0.23, "#477c5b");
        }
      }
      for (let j = 0; j < 3; j++) {
        c.box(bx, 2.36 + j * 3.85, -front, 1.45, 2.11, 0.19, pane);
        c.box(bx, 1.27 + j * 3.85, -front, 1.74, 0.165, 0.32, sill);
      }
    }
  }
  c.box(0, 7.85, 0, 11, 15.7, d + 0.19, face);
  for (const s of [-1, 1]) c.box(s * 5.28, 7.77, front + 0.08, 0.42, 15.5, 0.33, granite);
  for (const level of [6.28, 10.12, 13.72])
    for (const k of [-1, 0, 1]) windowBay(c, k * 3.09, level, front + 0.16, 1.57, 2.14);
  arcade(c, 0, 0, front + 0.78, 4.58, 4.72, face, true, 0.69);
  if (!c.scene.userData.recordLot) {
    const lot = c.lot;
    c.lot = "";
    furongArcades(c, number);
    approach(c, 0, front + 0.86, front + 2.59, 3.54, c.base! + 0.22, 2, granite);
    c.lot = lot;
  }
  if (fourth) {
    for (let i = 0; i < 6; i++)
      c.box(0, 15.99 + i * 0.54, front - 0.26, 11 - i * 1.83, 0.555, 0.75, face);
    for (const s of [-1, 1])
      c.box(2.71 * s, 17.32, front + 0.09, 6.38, 0.34, 0.54, brick, 0, -s * 0.532);
  } else hipRoof(c, 0, 15.69, 0, 13.73, d + 1.9, 2.8, cap);
  c.sign(
    "芙 蓉 第 " + ["一", "二", "三", "四"][number - 1],
    0,
    4.79,
    front + 1.02,
    3.52,
    0.69,
    "#534631",
    "#f9dfad",
  );
}

// The science and art centre has one continuous concave roof. Its ridge runs
// from a low rear wing towards a tall split peak over the entrance stairs.
// The lake sees the long side. The student plaza sees the triangular end.
function roofHeight(u: number, t: number) {
  return (
    15.3 +
    (4.2 + 18.6 * ((1 + t) * 0.5) ** 3.5) * (1 - Math.abs(u)) ** 1.56 +
    Math.abs(u) ** 5 * (1.05 + 1.67 * t ** 8)
  );
}

function canopy(c: Campus) {
  const surface = new T.BoxGeometry(2, 1, 2, 36, 1, 30);
  const p = surface.getAttribute("position");
  for (let k = 0; k < p.count; k++) {
    const u = p.getX(k),
      t = p.getZ(k);
    p.setXYZ(k, 26.3 * u, roofHeight(u, t) + p.getY(k) * 0.62, t * 49.2);
  }
  surface.computeVertexNormals();
  c.add(surface, 0, 0, 0, 1, 1, 1, "#4e8b73");
  c.add(surface, 0, -0.5, 0, 0.999, 1, 0.998, "#58645b");
  for (const s of [-1, 1]) {
    for (let j = 0; j <= 8; j++) {
      const t = 1 - j / 15;
      const start = j === 0 ? 0 : 0.02;
      for (let i = 0; i < 18; i++) {
        const u = i / 18 + start,
          v = (i + 1) / 18 + start;
        if (v > 1.001) break;
        const y0 = roofHeight(u, t),
          y1 = roofHeight(v, t);
        const w = 26.3 * (v - u);
        c.box(
          s * (u + v) * 13.15,
          (y0 + y1) / 2 + 0.36,
          t * 49.2,
          Math.hypot(w, y1 - y0) + 0.05,
          j === 0 ? 0.85 : 0.23,
          j === 0 ? 0.63 : 0.44,
          j === 0 ? sill : granite,
          0,
          s * Math.atan2(y1 - y0, w),
        );
      }
    }
    // End mullions get progressively shorter on the swept upper glazing.
    for (let j = 0; j < 13; j++) {
      const x = 0.82 + j * 1.63,
        top = roofHeight(x / 26.3, 0.948) - 0.68;
      if (top <= 15.2) continue;
      c.box(s * x, (top + 15) / 2, 45.88, 1.69, top - 15, 0.42, pane);
      c.box(s * x, (top + 15) / 2, 46.18, 0.18, top - 15, 0.33, sill);
    }
    // Sloping skylights occupy the spaces between the pale roof ribs.
    for (let j = 0; j < 8; j++) {
      const t = 1 - (j + 0.5) / 15;
      for (let i = 0; i < 4; i++) {
        const u = 0.07 + i * 0.069,
          v = u + 0.069;
        const y0 = roofHeight(u, t),
          y1 = roofHeight(v, t);
        const dx = 26.3 * (v - u);
        c.box(
          s * (u + v) * 13.15,
          (y0 + y1) * 0.5 + 0.43,
          t * 49.2,
          Math.hypot(dx, y1 - y0) + 0.02,
          0.23,
          1.74,
          pane,
          0,
          s * Math.atan2(y1 - y0, dx),
        );
      }
    }
    for (let j = 0; j < 15; j++) {
      const z = 48.7 - 3.28 * j;
      const t = (z - 1.64) / 49.2;
      const dy = roofHeight(0, t + 1 / 30) - roofHeight(0, t - 1 / 30);
      c.box(
        s * 0.24,
        roofHeight(0, t) + 0.52,
        z - 1.64,
        0.39,
        0.69,
        Math.hypot(dy, 3.28) + 0.08,
        sill,
        0,
        0,
        -Math.atan2(dy, 3.28),
      );
    }
  }
  for (let k = 0; k < 4; k++) {
    const w = [31.3, 20.9, 12.6, 6.2][k]!;
    c.box(0, 17.2 + k * 4.3, 46.39, w, 0.47, 0.65, granite);
  }
  c.add(oculus, 0, 28.1, 46.82, 1.67, 1.67, 0.39, granite);
  c.add(oculus, 0, 28.1, 47.03, 1.42, 1.42, 0.14, "#46322c");
}

export function artCentre(c: Campus) {
  // Keep the original Blender master schedule. In the game the aligned
  // instances supply the lower hall, flanks and south wing.
  if (!c.scene.userData.recordLot) return scienceStairs(c);
  c.place(-702, -151.1, Math.PI / 2 - 0.4);
  // Low ancillary hall on the west-facing return of the mapped footprint.
  c.box(-26.03, 5.56, -9.35, 9.53, 11.12, 72.1, "#925946");
  c.box(-26.03, 11.18, -9.35, 10.12, 0.26, 72.69, granite);
  c.add(new T.CylinderGeometry(1, 1, 1, 24), -29.11, 5.56, -33.54, 11.87, 11.12, 13.58, "#ac6653");
  for (const y of [3.18, 8.57]) {
    for (let i = 0; i < 10; i++) c.box(-30.82, y, -18.17 + i * 4.42, 0.174, 3.74, 3.43, pane);
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.47 + i * 0.46;
      c.box(
        -29.11 - 11.87 * Math.cos(a),
        y,
        -33.54 + 13.58 * Math.sin(a),
        0.68,
        3.74,
        3.31,
        pane,
        a,
      );
    }
  }
  c.box(0, 7.57, -2.5, 43.1, 15.14, 90.5, "#6b5145");
  c.box(0, 9.16, 43.24, 42.68, 12.05, 1.39, pane);
  c.box(0, 1.62, 45.03, 44.12, 3.24, 9.74, "#8d897d");
  for (const s of [-1, 1]) {
    for (let j = 0; j < 16; j++) {
      const z = -43.14 + j * 5.54;
      for (const y of [5.75, 11.06]) {
        c.box(s * 21.58, y, z, 0.17, 4.62, 5.14, pane);
        c.box(s * 21.77, y, z, 0.25, 4.68, 0.138, granite);
      }
      c.add(post, 22.59 * s, 7.52, z - 2.77, 0.38, 15.1, 0.38, granite);
    }
    for (const y of [3.1, 8.5, 14.49]) c.box(s * 21.46, y, -1.84, 3.44, 0.47, 92.8, granite);
    for (let j = 0; j < 4; j++) {
      const x = s * (2.72 + j * 5.44);
      c.add(post, x, 9.19, 48.31, 0.58, 12.08, 0.58, granite);
      c.add(post, x, 9.17, 48.31, 0.62, 0.41, 0.62, sill);
      c.box(x, 9.07, 44.06, 0.21, 12.05, 0.38, granite);
      c.box(x + s * 2.39, 9.07, 44.07, 0.14, 12.05, 0.29, granite);
    }
  }
  c.box(0, 9.48, 44.16, 42.96, 0.24, 0.35, granite);
  c.box(0, 14.8, 48.3, 58, 0.72, 10.68, "#b0aca0");
  c.box(0, 14.38, 53.57, 58, 0.22, 0.14, sill);
  c.box(0, 1.52, 50.6, 32, 3.04, 2.3, granite);
  for (let j = 0; j < 19; j++) {
    const h = 3.23 - j * 0.17;
    c.box(0, h / 2, 50.28 + j * 0.4, 29.71, h, 0.416, "#a9a497");
    for (const s of [-1, 1])
      c.box(s * 14.4, (h + 0.89) / 2, 50.28 + j * 0.4, 0.89, h + 0.89, 0.416, granite);
  }
  c.sign("厦门大学科学艺术中心", 0, 11.26, 44.38, 16.82, 0.9, "#00000000", "#dccbb0");
  centreReturns(c);
  canopy(c);
}

// 科学艺术中心/02,03 show the curved eave, side glazing and pale ribs.
// Continue that rhythm across the unseen rear, with a lower clerestory
// following the actual roof section. End stair locations are estimates.
function centreReturns(c: Campus) {
  const { ox, oz, axis } = c;
  for (let j = 0; j < 16; j++) {
    const z = -43.14 + j * 5.54;
    for (const s of [-1, 1]) {
      // Only the upper part is exposed where the low wing abuts the hall.
      for (const y of [6.86, 12.17]) {
        if (s < 0 && y < 11 && z < 29) continue;
        c.box(s * 21.69, y, z, 0.14, 0.11, 5.14, granite);
      }
    }
  }
  for (let i = 0; i < 10; i++) {
    const z = -18.17 + i * 4.42;
    for (const y of [3.18, 8.57]) {
      c.box(-30.96, y, z, 0.19, 3.74, 0.11, granite);
      c.box(-30.95, y + 0.87, z, 0.16, 0.11, 3.43, granite);
      c.box(-30.9, y - 1.87, z, 0.41, 0.17, 3.72, sill);
    }
  }
  c.place(ox, oz, axis + Math.PI);
  for (const y of [3.1, 8.5, 14.49])
    c.box(0, y, 47.88, y === 14.49 ? 39.48 : 33.18, 0.47, 0.72, granite);
  for (let j = -3; j <= 3; j++) {
    c.box(j * 5.44, 7.52, 47.92, 0.39, 15.04, 0.55, granite);
    if (j === 3) continue;
    for (const y of [5.75, 11.06]) windowBay(c, (j + 0.5) * 5.44, y, 47.81, 4.86, 4.62);
  }
  for (const s of [-1, 1]) {
    const x = s * 18.21;
    c.box(x, 7.09, 47.93, 3.24, 14.18, 0.54, brick);
    for (let k = 0; k < 5; k++) windowBay(c, x, 1.96 + k * 2.66, 48.25, 1.84, 1.71, granite);
  }
  for (let j = -13; j <= 13; j++) {
    const x = j * 1.59;
    const height = roofHeight(x / 26.3, -47.75 / 49.2) - 15.64;
    if (height <= 0) continue;
    c.box(x, 15 + height / 2, 47.65, 1.59, height, 0.23, pane);
    c.box(x, 15 + height / 2, 47.84, 0.13, height, 0.21, granite);
  }
  c.box(0, 14.99, 47.83, 43.1, 0.31, 0.74, sill);
  c.place(ox, oz, axis);
}
