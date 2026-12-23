import { haiyunRooms } from "./teaching-halls";
import { labSteps, westLab } from "./housing-steps";
import { teachingStairs } from "./landmark-stairs";
import { BoxGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { haibinDining } from "./haibin-dining";
import { facultyAnnexes } from "./faculty-annexes";
import { eastGardens } from "./east-gardens";
import { eastNeighbors } from "./east-neighbors";
import { haiyunLife } from "./haiyun-life";
import { Campus, post, roof, disk } from "./campus";
import { canopy, flowers } from "./plants";
import { terrainHeight } from "./relief";
import { crossesRoad } from "./paving";
import { inGateApproach } from "./gate-clearance";
import { distanceToSegment } from "./geography";
import { perimeterLines } from "./perimeter-lines";
import {
  academics,
  teachingGate,
  eastPaths,
  blockOutline,
  residencePlan,
  staffPlan,
  type Block,
} from "./east-plan";
import { faculties } from "./faculties";
const white = "#eceee9",
  glazing = "#385769",
  concrete = "#ada89f",
  brick = "#a65845",
  steel = "#526066";

function garden(c: Campus, x: number, z: number, w: number, d: number) {
  c.box(x, 0.11, z, w, 0.22, d, concrete);
  c.box(x, 0.25, z, w - 0.25, 0.09, d - 0.25, "#70904c");
  // The paving and planter now follow the slope in east-gardens.
  const base = c.base;
  c.base = undefined;
  for (let i = 0; i < Math.ceil(w / 1.45); i++) {
    const px = x - w / 2 + 0.8 + i * 1.4;
    c.add(canopy, px, 0.5, z, 2.1, 1.64, 1, "#809932", i * 0.7);
    if (i % 3 === 0) c.add(flowers, px, 0.89, z, 1.84, 1.02, 1, "#e16a83", i * 0.43);
  }
  c.base = base;
}
function entrance(c: Campus) {
  c.lot = "学生公寓主入口";
  // Tall paired stair drums with a square window band above the entry.
  c.place(1111, -138, -0.82);
  // A real passage with a soffit, separate jambs and a clear 4.8 m lane.
  c.box(0, 9.25, -7, 4.8, 9.5, 14, white);
  c.box(0, 0.028, -7, 4.8, 0.056, 14, concrete);
  for (const s of [-1, 1]) {
    c.box(s * 10.95, 7, -7, 17.1, 14, 14, white);
    c.solid(s * 10.95, -7, 17.1, 14, 14);
    c.box(s * 3.975, 3, 0.3, 3.15, 5.91, 0.6, glazing);
    c.box(s * 2.43, 2.28, 0.61, 0.11, 4.56, 0.12, steel);
    for (let j = 0; j < 3; j++)
      c.box(s * 1.18, 4.47, -2.2 - j * 4.69, 0.37, 0.074, 1.25, "#fbefd5");
  }
  for (const s of [-1, 1]) {
    c.add(disk, 10.7 * s, 8.1, 0, 3.05, 16.2, 3.05, white);
    c.box(10.7 * s, 8.15, 3, 1.06, 9, 0.18, "#365256");
    c.solid(10.7 * s, 0, 5.9, 6, 16);
    for (let i = 0; i < 4; i++) c.box(10.7 * s, 4.4 + 2.23 * i, 3.13, 1.06, 0.08, 0.12, steel);
    for (const x of [2, 5, 15, 17.8])
      for (let j = x === 2 ? 1 : 0; j < 3; j++)
        c.box(x * s, 3.1 + j * 3.91, 0.06, 1.5, 2.01, 0.21, glazing);
  }
  c.box(0, 5.23, 0.3, 4.8, 1.46, 0.6, glazing);
  c.box(0, 6.2, 1.1, 12.3, 0.54, 3.03, concrete);
  for (let j = -3; j <= 3; j++) {
    const top = Math.abs(j) < 2;
    c.box(j * 1.52, top ? 5.23 : 3, 0.64, 0.11, top ? 1.46 : 6, 0.08, white);
  }
  c.sign("厦 大 学 生 公 寓", 0, 15.06, 0, 15, 1.85, "transparent", "#c9a667");
  for (let i = -7; i <= 7; i++) c.box(i, 14.8, -0.2, 0.044, 1.8, 0.07, steel);
  c.box(0, 0.01, 10, 47, 0.05, 20, "#bdb7ae");
  c.lot = "学生公寓西门";
  c.place(856, -197, 0.65 + Math.PI / 2);
  for (const s of [-1, 1]) {
    c.box(6.5 * s, 1.7, 0, 4.8, 3.4, 1.22, "#ddd2c4");
    c.solid(6.5 * s, 0, 4.8, 1.22);
    c.add(post, 3.7 * s, 1.3, 0.3, 0.083, 2.6, 0.083, steel);
    c.add(disk, 3.7 * s, 2.68, 0.3, 1.49, 0.14, 1.49, "#bb3162");
    c.add(roof, 3.7 * s, 2.98, 0.3, 1.16, 0.53, 1.16, "#ce467b", 0.61);
  }
  c.place();
}

// 海韵学生住宿楼群/01.jpg shows seven ventilation stacks, each between
// paired balconies. The corridor on the unseen side is an estimate.
function haiyunBalconies(c: Campus, w: number, d: number, story: number) {
  const floors = 7,
    h = floors * story,
    front = d / 2 + 0.72,
    back = 1.96 - front;
  const rail = "#2a313a",
    slate = "#586479",
    pier = 0.19;
  const bay = (w - pier) / (15 + 7 * 0.49);
  // Share the slats and pickets as complete Blender modules. Their depth
  // stays constant when adapting the span to the opening.
  const pickets = mergeGeometries(
    Array.from({ length: 19 }, (_, i) =>
      new BoxGeometry(0.009, 1, 0.029).translate((i - 9) / 19, 0, 0),
    ),
  );
  const blades = mergeGeometries(
    Array.from({ length: 30 }, (_, i) =>
      new BoxGeometry(1, 0.035, 0.122).rotateX(0.48).translate(0, (i - 14.5) * 0.093, 0),
    ),
  );
  c.box(0, h / 2 - 0.45, 0, w, h + 0.9, -back * 2, "#e5e0d5");
  c.box(0, 0.16, 0, w + 0.15, 0.44, front * 2 + 0.04, "#6b727b");
  c.box(0, h + 0.12, 0, w + 0.06, 0.3, front * 2 + 0.04, white);
  for (const sign of [-1, 1]) {
    c.box(sign * (w / 2 - 0.16), h / 2, 0, 0.34, h + 0.56, front * 2, white);
    for (let level = 1; level < floors; level++)
      c.box(sign * (w / 2 + 0.014), level * story, 0, 0.016, 0.029, front * 2, "#a2a7a7");
  }
  for (let level = 0; level < floors; level++) {
    const y = level * story;
    for (const sign of [-1, 1]) c.box(0, y + 0.06, sign * (front - 1), w, 0.4, 2.03, white);
    let left = (-w + pier) / 2;
    for (let i = 0; i < 22; i++) {
      const shaft = i % 3 === 2;
      const pitch = shaft ? bay * 0.49 : bay;
      const x = left + pitch / 2,
        clear = pitch - pier;
      if (i > 0) c.box(left, y + story / 2, front - 1, pier, story - 0.12, 2, white);
      c.add(pickets, x, y + 0.74, -front + 0.12, pitch, 0.96, 1, rail);
      left += pitch;
      if (shaft) {
        c.box(x, y + 1.66, front - 0.23, clear, 2.83, 0.15, "#1f252c");
        c.add(blades, x, y + 1.66, front - 0.09, clear, 1, 1, "#414b56");
        // Painted returns are recessed, never applied over the white grid.
        c.box(
          left + pier / 2,
          y + 1.66,
          front - 1,
          0.018,
          2.78,
          1.84,
          (i + level * 2) % 5 < 2 ? "#57af64" : "#617181",
        );
        continue;
      }
      c.box(x, y + 1.48, -back + 0.05, clear * 0.74, 2.39, 0.17, glazing);
      c.box(x, y + 2.69, front - 0.8, clear, 0.032, 0.035, "#868888");
      c.box(x, y + 1.55, back - 0.05, 1.04, 2.42, 0.16, "#404647");
      if (level === 0) {
        c.box(x, 0.72, front - 0.11, clear, 1.08, 0.18, slate);
        c.add(pickets, x, 2.16, front - 0.13, clear, 1.81, 1, "#989f9b");
      } else {
        c.box(x, y + 1.22, front - 0.1, clear, 0.065, 0.08, rail);
        if (level === floors - 1) c.box(x, y + 0.66, front - 0.1, clear, 0.85, 0.15, slate);
        else {
          c.add(pickets, x, y + 0.74, front - 0.1, clear, 0.96, 1, rail);
          for (const yy of [0.37, 1.11]) c.box(x, y + yy, front - 0.1, clear, 0.034, 0.047, rail);
        }
      }
      c.box(x - pitch / 2, y + 1.58, -front + 0.15, pier, story, 0.31, white);
    }
    c.box(0, y + 1.22, -front + 0.12, w, 0.07, 0.08, rail);
  }
  c.box(0, 3.03, front + 0.3, 3.32, 0.82, 0.62, white);
}

function residence(c: Campus, plan: Block, n: number) {
  c.lot = "海韵学生住宿 · " + n;
  const [x, z, r, w, d] = plan;
  const floors = n > 10 ? 8 : 6,
    story = 3.22,
    h = floors * story,
    count = Math.round(w / 3.52),
    b = w / count;
  c.place(x, z, r);
  c.base = terrainHeight(x, z);
  const old = n < 8;
  const wall = old ? "#eee7d6" : "#e3e6e3";
  c.solid(0, 0, w, d, h);
  if (n === 1) {
    if (c.scene.userData.recordLot) haiyunBalconies(c, w, d, story);
  } else {
    c.box(0, h / 2 - 0.5, 0, w, h + 1, d - 2.3, wall);
    c.box(0, 1.7, 0, w + 0.15, 3.4, d - 0.12, "#939590");
    c.box(0, h + 0.18, 0, w + 0.8, 0.54, d + 1.1, white);
    if (old) c.add(roof, 0, h + 1.3, 0, w * 0.513, 2.5, d * 0.54, "#bf6946");
    for (const s of [-1, 1]) {
      const edge = s * (d * 0.5 - 0.32);
      for (let level = 0; level < floors; level++) {
        const y = level * story;
        c.box(0, y + 0.04, edge, w, 0.19, 2.44, concrete);
        c.box(0, y + 0.48, edge + s * 1.04, w, 0.89, 0.16, level === 0 ? "#8d9293" : wall);
        c.box(0, y + 1.05, edge + s * 1.04, w, 0.075, 0.09, steel);
        for (let i = 0; i < count; i++) {
          const at = (i + 0.5) * b - w / 2;
          c.box(
            at,
            y + 1.77,
            edge - s * 0.74,
            b * 0.71,
            2.01,
            0.18,
            (i + level + n) % 4 === 1 ? "#53686b" : glazing,
          );
          if (c.high && (i + level * 3) % 4 === 1) {
            c.box(at + 0.8, y + 2.55, edge - s * 0.35, 0.81, 0.53, 0.49, "#d6d6cb");
            c.box(at + 0.75, y + 2.54, edge - s * 0.09, 0.47, 0.36, 0.034, "#767f7d");
          }
          if (s === 1 && (i * 17 + level * 37 + n) % 7 === 1)
            c.box(
              at,
              y + 1.66,
              edge + 0.58,
              0.86,
              1.02,
              0.07,
              ["#ab6f57", "#efeae2", "#55647a"][(i + n) % 3]!,
            );
        }
      }
      for (let i = 0; i <= count; i++) {
        const px = (i / count - 0.5) * (w - 0.33);
        c.box(px, h / 2, edge + s * 0.88, i % 4 === 0 ? 0.47 : 0.21, h, 0.52, wall);
      }
      c.box(0, 1.91, edge + s * 1.17, 4.92, 3.82, 0.22, glazing);
      c.box(0, 3.5, edge + s * 1.73, 6.5, 0.25, 2.42, white);
      for (const j of [-1, 1]) c.box(j * 2.61, 1.72, edge + s * 2, 0.3, 3.44, 0.3, white);
    }
  }
  c.sign("海韵 " + n, 0, 3.03, d * 0.5 + 1.35, 3.21, 0.76, "#485e55", "#fffcec");
  for (const s of [-1, 1]) {
    if (n !== 1) {
      c.box(s * (w * 0.5 - 0.19), h * 0.55, 0, 0.66, h * 0.96, d + 0.42, wall);
      for (let j = 0; j < floors; j++)
        c.box(s * (w * 0.5 + 0.18), j * story + 2, 0, 0.17, 1.82, 2.47, glazing);
      if (old)
        for (const dir of [-1, 1]) {
          const half = d * 0.51;
          const pitch = Math.atan2(2.45, half);
          c.box(
            s * (w * 0.5 + 0.33),
            h + 1.38,
            (dir * half) / 2,
            0.42,
            0.36,
            Math.hypot(half, 2.45),
            white,
            0,
            0,
            dir * pitch,
          );
        }
    }
    garden(c, s * w * 0.26, d * 0.5 + 2.4, w * 0.28, 1.6);
  }
  c.box(0, 0.015, d * 0.5 + 4, w + 4, 0.06, 7, "#ac8874");
  c.base = undefined;
  c.place();
}
function staff(c: Campus, [x, z, a, w, d]: Block, n: number) {
  c.place(x, z, a);
  c.lot = "海韵北区教工住宿 · " + (n + 1);
  // Older dry-land saves may now fall inside a rotated residence.
  c.game.areas.push({
    name: "海韵北区住宅",
    en: "Haiyun North",
    rebuilt: true,
    outline: blockOutline([x, z, a, w + 8, d + 14]),
  });
  const h = (13 + (n % 3)) * 3.1;
  c.box(0, h / 2, 0, w, h, d, "#b79078");
  c.solid(0, 0, w, d, h);
  c.box(0, h + 0.15, 0, w + 1.54, 0.49, d + 1.52, "#dec7ae");
  c.box(0, h + 1.65, 0, 15, 3.57, 9, "#aa8870");
  for (const s of [-1, 1])
    for (let j = 0; j < h / 3.1 - 0.4; j++) {
      const y = j * 3.1;
      for (let k = -3; k <= 3; k++) {
        const px = k * w * 0.137;
        const bay = Math.abs(k) % 2 !== 0;
        c.box(px, y + 1.67, (s * d) / 2, w * 0.105, 2, 0.31, glazing);
        if (bay) {
          c.box(px, y, s * (d / 2 + 0.84), w * 0.125, 0.29, 2.39, "#e0d1be");
          c.box(px, y + 0.62, s * (d / 2 + 1.91), w * 0.125, 0.94, 0.135, "#958a7f");
          c.box(px, y + 1.12, s * (d / 2 + 1.91), w * 0.125, 0.075, 0.15, steel);
        }
      }
      for (let k = -1; k <= 1; k++)
        c.box(s * (w / 2 + 0.04), y + 1.7, k * 5, 0.21, 1.72, 3.32, glazing);
    }
  for (let k = -4; k <= 4; k++) c.box(k * w * 0.122, h / 2, d / 2 + 0.23, 0.67, h, 0.98, "#cfb294");
  if (c.scene.userData.recordLot) garden(c, 0, d * 0.5 + 4, w - 4, 2.7);
  c.place();
}
function college(c: Campus, [x, z, a, w, d]: Block, n: number) {
  if (n === 4 && !c.scene.userData.recordLot) {
    haiyunRooms(c, terrainHeight(x, z));
    return;
  }
  c.place(x, z, a);
  c.lot = "海韵教学实验楼 · " + (n + 1);
  const h = n === 0 ? 26 : n === 5 ? 21 : 23,
    wall = "#e7e3d9";
  c.box(0, h * 0.5, 0, w, h, d, brick);
  c.solid(0, 0, w, d, h);
  // The narrow wings have full-height external frames and single sloping tile roofs.
  for (let k = 0; k < 4; k++) {
    const s = k % 2 === 0 ? 1 : -1,
      across = k < 2,
      width = across ? w : d;
    const f = c.project(across ? 0 : (s * w) / 2, across ? (s * d) / 2 : 0);
    c.place(f.x, f.z, a + (across ? (s === 1 ? 0 : Math.PI) : (s * Math.PI) / 2));
    const count = Math.max(3, Math.round((width - 3) / 6.4)),
      b = (width - 3) / count;
    for (let j = 0; j < count; j++) {
      const xx = (j + 0.5 - count / 2) * b;
      for (let i = 0; i < 6; i++) {
        const y = ((i + 0.59) * h) / 6;
        c.box(xx, y, 0.1, b - 0.64, (h / 6) * 0.73, 0.24, glazing);
        c.box(xx, y, 0.28, 0.117, (h / 6) * 0.73, 0.2, white);
        c.box(xx, y - 1.35, 0.37, b - 0.15, 0.13, 0.83, concrete);
      }
      c.box(xx - b / 2, h * 0.475, 0.7, 0.86, h * 0.95, 1.51, brick);
      c.box(xx - b / 2, h * 0.865, 0.76, 1.09, 2.23, 1.73, white);
    }
    for (const sign of [-1, 1])
      c.box((width * 0.5 - 1.15) * sign, h * 0.5, 0.84, 2.42, h, 2.01, wall);
    c.box(0, h - 1.03, 0.94, width, 2.08, 2, wall);
    if (k === 0 && n === 1) {
      c.box(0, 10, 0.4, 8.4, 19, 1.84, brick);
      c.box(0, h - 2.2, 1.31, width - 4, 4.4, 1.7, white);
      c.sign(
        "厦 门 大 学 海 韵 园",
        0,
        h - 1.94,
        2.2,
        width * 0.63,
        1.78,
        "transparent",
        "#213447",
      );
    }
    c.place(x, z, a);
  }
  if (n > 0 && n < 4) {
    // The sloping roof covers the western bay. Exposed terraces and open
    // beams on the east side are visible in the mathematics school's aerial.
    const slope = 0.32;
    c.box(0, h + 0.08, 0, w + 0.52, 0.25, d + 0.54, concrete);
    c.box(0, h + 3.17, -5, w + 1.04, 0.53, 19.9, "#bd5734", 0, 0, slope);
    for (const sign of [-1, 1]) {
      c.box((sign * w) / 2, h + 3.16, -5, 0.61, 0.65, 20.1, white, 0, 0, slope);
      for (let i = 0; i < 10; i++) {
        const rise = 5.96 - i * 0.611;
        c.box(sign * (w / 2 - 0.25), h + rise * 0.5, -13.52 + i * 1.87, 0.31, rise, 1.9, glazing);
        c.box(sign * (w / 2 + 0.01), h + rise * 0.5, -14.39 + i * 1.87, 0.15, rise, 0.13, white);
      }
      c.box((sign * w) / 2, h + 0.52, 9.8, 0.31, 0.94, 10.5, white);
    }
    c.box(0, h + 3.02, -14.46, w, 6.04, 0.33, brick);
    c.box(0, h + 6.22, -14.56, w + 0.98, 0.66, 0.53, white);
    c.box(0, h + 0.49, d * 0.5, w, 0.86, 0.44, white);
    for (let j = -4; j <= 4; j++) c.box(j * 2.35, h + 1.37, 6.8, 0.34, 0.5, 5.12, white);
    c.box(0, h + 1.39, 9.24, w, 0.55, 0.32, white);
  } else {
    c.box(0, h + 0.12, 0, w + 0.5, 0.28, d + 0.46, concrete);
    c.add(roof, 0, h + 1.5, -d * 0.305, w * 0.51, 3, d * 0.196, "#c96e4a");
    for (const s of [-1, 1])
      c.add(roof, s * (w / 2 - 4), h + 1.2, 3, 4.38, 2.4, d * 0.36, "#c96e4a");
    c.box(0, h + 0.47, d / 2, w, 0.94, 0.29, white);
  }
  c.place();
}
function teachingGrounds(c: Campus) {
  academics.forEach((b, i) => {
    college(c, b, i);
    if (!c.scene.userData.recordLot && i === 5) westLab(c, b);
  });
  c.lot = "海韵园塔楼与门廊";
  for (const [tx, tz] of [
    [929, 446],
    [867, 414],
  ] as const) {
    c.place(tx, tz, teachingGate.yaw);
    c.box(0, 16, 0, 6.2, 32, 6.2, white);
    c.solid(0, 0, 6.2, 6.2, 33);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) c.box(side * 0.85, 6.1 + i * 6, 3.07, 0.94, 5.1, 0.27, brick);
      c.box(3.11, 15, side * 0.9, 0.24, 26, 0.76, glazing);
    }
    c.box(0, 32.36, 0, 7.45, 0.75, 7.45, steel);
    c.box(0, 32.86, 0, 7.65, 0.25, 7.65, white);
  }
  // Main gate and sentry hut on the east boundary. The central drive stays
  // open. The raised terrace sits south of the curved access lane.
  c.place(teachingGate.x, teachingGate.z, teachingGate.yaw);
  c.box(5.21, 1.54, 0.23, 3.1, 3.08, 4.1, brick);
  c.solid(5.21, 0.23, 3.1, 4.1, 3.4);
  c.box(5.21, 1.87, 2.32, 2.58, 1.44, 0.13, glazing);
  c.box(3.61, 1.86, 0.4, 0.15, 1.45, 3.21, glazing);
  c.box(5.21, 3.24, 0.19, 3.98, 0.37, 4.98, white);
  c.add(roof, 5.21, 3.82, 0.2, 2.08, 0.88, 2.59, "#a0442a");
  for (const s of [-1, 1]) {
    const count = s === 1 ? 5 : 9;
    for (let j = 0; j < count; j++) {
      const u = s * (10 + j * 6);
      c.box(u, 0.32, 0, 6, 0.64, 0.78, concrete);
      c.box(u - s * 3, 1.18, 0, 0.46, 2.36, 0.68, white);
      c.box(u, 2.13, 0, 6, 0.13, 0.13, steel);
      for (let k = 0; k < 12; k++) c.box(u + s * (k - 6) * 0.5, 1.39, 0, 0.064, 1.5, 0.068, steel);
    }
    c.solid(s * (7 + 3 * count), 0, count * 6, 0.72, 2.25);
    c.box(s * 6.86, 1.35, 0.09, 1.06, 2.7, 1.15, brick);
    c.box(s * 6.86, 2.83, 0.09, 1.24, 0.26, 1.32, white);
    c.solid(s * 6.86, 0.09, 1.06, 1.15, 3);
  }
  for (let j = 0; j < 13; j++) c.box(0, 0.185, 11.68 + j * 0.76, 5.47, 0.024, 0.41, white);
  c.box(-2.1, 0.084, -13, 19, 0.14, 17.6, "#bfb5a5");
  // Retaining wall between split flights and the red tiled entrance plaza.
  c.box(-0.6, 1.44, -19.1, 7.6, 2.93, 1.03, "#766c60");
  c.box(-0.6, 3.01, -19.1, 7.98, 0.22, 1.39, white);
  c.solid(-0.6, -19.1, 7.6, 1.03, 3.1);
  for (const sign of [-1, 1]) {
    const x = -0.6 + sign * 5.63;
    for (let i = 0; i < 16; i++) {
      const h = 0.21 + i * 0.18;
      c.box(x, h * 0.5, -15.42 - i * 0.32, 3.66, h, 0.335, "#c4bcb0");
      for (const rail of [-1, 1])
        c.box(x + rail * 1.77, h + 0.18, -15.42 - i * 0.32, 0.19, 0.41, 0.336, white);
    }

    for (let i = 0; i < 4; i++) {
      const dx = sign * (8.1 + 2.04 * i);
      c.box(dx, 1.46, -20.8, 1.84, 2.92, 1.12, brick);
      c.box(dx, 3.01, -20.8, 2.06, 0.23, 1.22, white);
    }
  }
  c.box(-0.62, 1.48, -23.6, 22.1, 2.97, 6.2, "#beae9d");
  if (!c.scene.userData.recordLot) teachingStairs(c);
  c.place(847, 416, -0.09);
  if (!c.scene.userData.recordLot) labSteps(c);
  c.box(0, 2.6, 0, 13, 5.2, 1.47, glazing);
  c.box(0, 5.54, 0.98, 18, 0.74, 4.23, white);
  // Keep the sign at the canopy elevation over the sloping square.
  const before = c.base;
  const canopy = c.project(0, 0.98);
  c.base = terrainHeight(canopy.x, canopy.z);
  c.sign("海 韵 实 验 楼", 0, 5.54, 3.13, 7.51, 0.54, "transparent", "#86502e");
  c.base = before;
  c.box(0, 0.01, 12, 38, 0.05, 25, "#c2b8a8");
  for (let i = -4; i <= 4; i++) c.box(i * 1.55, 2.58, 0.85, 0.12, 5.11, 0.18, steel);
  c.place();
}
export function* eastCampus(c: Campus) {
  // Start from the existing Siming layout in each graphics tier. Clearing a
  // courtyard by the lake must not move trees in the apartment district.
  if (!c.scene.userData.recordLot) c.seed = c.high ? 220311655 : 3250543579;
  teachingGrounds(c);
  residencePlan.forEach((b, i) => residence(c, b, i + 1));
  staffPlan.forEach((b, i) => staff(c, b, i));
  yield;
  entrance(c);
  faculties(c);
  facultyAnnexes(c);
  haibinDining(c);
  eastNeighbors(c);
  yield;
  haiyunLife(c);
  c.lot = "";
  for (let i = 0; i < 19; i++) {
    for (const side of [-1, 1]) {
      const x = 861 + i * 6.1 + side * 4,
        z = -204 - i * 4.48 + side * 5.48;
      if (!c.game.solid(x, z, 1)) c.tree(x, z, i % 3 === 0, 1.23);
    }
  }
  for (let i = 0; i < 145; i++) {
    const x = 1000 + c.rnd() * 250,
      z = -630 + c.rnd() * 249;
    if (
      c.game.solid(x, z, 3) ||
      eastPaths.some((path) => path.some(([a, b]) => Math.hypot(x - a, z - b) < 14))
    )
      continue;
    const palm = i % 4 === 0;
    const onDrive = eastPaths.some((path) =>
      path.some((p, j) => j > 0 && distanceToSegment(x, z, path[j - 1]!, p) < 5.2),
    );
    const onWall = perimeterLines.some(({ points }) =>
      points.some((p, j) => j > 0 && distanceToSegment(x, z, points[j - 1]!, p) < 2.6),
    );
    if (onDrive || onWall || crossesRoad(x, z, 0, 1.4) || inGateApproach({ x, z }, 1.7)) {
      // Campus.tree consumes one size sample plus two for each palm frond.
      for (let k = 0; k < (palm ? 25 : 1); k++) c.rnd();
    } else c.tree(x, z, palm, 1.36);
  }
  c.place();
  yield;
  eastGardens(c);
}
