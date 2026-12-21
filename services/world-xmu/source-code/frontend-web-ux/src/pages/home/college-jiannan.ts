import { portico as entry } from "./college-steps";
import type { Campus } from "./campus";
import { collegeFrames } from "./college-scenes";
import {
  placeCollege,
  doors,
  gable,
  shutter,
  steps,
  stone,
  trim,
  tripleArch,
  umber,
} from "./college-kit";

function commemorativeStone(c: Campus) {
  // An open plinth under the white stone block. The 70th anniversary
  // dedication in November 2026 records the institute's former name.
  const limestone = "#e7e1d0";
  c.support(-5.45, 0.12, 5.9, 4.18, 0.24, 0.64, limestone);
  for (const side of [-1, 1]) {
    c.box(-5.45 + side * 1.18, 0.4, 5.9, 0.62, 0.35, 0.5, limestone);
    c.box(-5.45 + side * 1.79, 0.24, 5.9, 0.43, 0.48, 0.52, limestone);
  }
  c.box(-5.45, 0.91, 5.9, 3.14, 0.74, 0.49, limestone);
  c.solid(-5.45, 5.9, 3.83, 0.57, 1.28);
  c.sign("1956", -5.45, 1.16, 6.15, 0.52, 0.18, "transparent", "#9a702e");
  c.sign("南 洋 研 究 所", -5.45, 0.9, 6.15, 2.55, 0.44, "transparent", "#9a702e");
}

// Ground-level entrances face the road behind the stands. Fronts towards the
// pitch use the raised edge of the seating bowl, as in the Jiannan model.
function portico(c: Campus, nanan: boolean) {
  const frame = nanan ? collegeFrames.nanan : collegeFrames.nanguang;
  placeCollege(c, frame);
  const top = nanan ? 13 : 12;
  const name = nanan ? "南 安 楼" : "南 光 楼";
  c.rooftop = true;
  c.support(0, top / 2, 0.51, 49.5, top, 1.34, stone);
  c.rooftop = false;
  c.support(0, 2.59, 2.41, 10.4, 5.17, 0.42, "#887059");
  c.solid(0, 1.63, 11, 2, top);
  doors(c, 0, 0.59, 2.66, 3.55, 3.16, true);
  c.box(0, 4.32, 2.71, 4.03, 0.68, 0.16, "#ad8850");
  c.sign(name, 0, 4.31, 2.81, 3.3, 0.56, "transparent", "#43301e");
  c.support(0, 0.29, 3.42, 11.39, 0.62, 2.53, "#b9ac99");
  steps(c, 0, entry.start, entry.width, entry.count, undefined, entry.maxRise);
  tripleArch(c, 4.56, 10.5, 5.08);
  c.rooftop = true;
  c.box(0, top / 2 + 2.49, 2.76, 11.51, top - 4.92, 3.45, stone);
  c.box(0, 5.14, 4.46, 11.91, 0.27, 0.58, trim);
  gable(c, 0, top, 4.53, 11.62, 3.55);
  c.rooftop = false;
  for (const side of [-1, 1]) {
    c.support(side * 5.53, top / 2, 2.87, 0.63, top, 3.39, stone);
    c.support(side * 5.63, top / 2, 4.52, 0.31, top, 0.17, trim);
    c.support(side * 15.22, 0.37, 1.21, 18.41, 0.74, 0.41, "#a29784");
    c.box(side * 15.22, top - 0.21, 1.28, 18.63, 0.26, 0.47, trim);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 6; i++)
        shutter(
          c,
          side * (7.62 + 2.89 * i),
          2.27 + (j * (top - 0.65)) / 3,
          1.26,
          1.59,
          2.12,
          false,
        );
    if (c.high)
      for (let i = 0; i < Math.floor(top / 0.363); i++) {
        const w = i % 2 ? 0.51 : 0.31;
        c.box(side * 5.51, 0.23 + i * 0.363, 4.648, w, 0.308, 0.085, nanan ? "#ad5944" : "#ae9e87");
      }
  }
  for (const s of [-1, 0, 1])
    for (let j = 0; j < 2; j++)
      shutter(c, s * 3.15, 6.93 + (j * (top - 5.18)) / 2, 4.58, 1.86, 2.3, j === 1);
  if (nanan) commemorativeStone(c);
}

function stadium(c: Campus, nanan: boolean) {
  const frame = nanan ? collegeFrames.nananField : collegeFrames.nanguangField;
  placeCollege(c, frame, nanan ? collegeFrames.nanan : collegeFrames.nanguang);
  const top = nanan ? 13 : 12;
  // The middle bay and the end gables stand proud of the recessed returns.
  for (const side of [-1, 1]) {
    const dx = nanan ? 14.86 : 15.3;
    const depth = nanan ? -5.07 : -4.33;
    c.rooftop = true;
    c.support(side * dx, top / 2, depth, 18.71, top, 1.06, stone);
    c.rooftop = false;
    for (let i = -2; i <= 2; i++)
      for (let j = 0; j < 3; j++)
        shutter(c, side * dx + i * 3.11, 2.32 + j * 3.75, depth + 0.58, 1.58, 2.28, false);
  }
  for (const s of [-1, 0, 1]) {
    const x = s * (nanan ? 29.96 : 29.81),
      z = s ? (nanan ? -1.68 : -0.79) : 0.45;
    c.rooftop = true;
    c.support(x, top / 2, z - 0.37, s ? 10.27 : 11.78, top, 1.97, stone);
    gable(c, x, top, z + 0.71, s ? 10.53 : 11.84, 3.99);
    c.rooftop = false;
    for (const k of [-1, 0, 1])
      for (let j = 0; j < 3; j++) {
        const y = 2.35 + (j * (top - 0.65)) / 3;
        shutter(c, x + k * 2.84, y, z + 0.69, 1.72, 2.41, j === 2);
      }
    for (const dir of [-1, 1])
      c.support(x + dir * (s ? 5.08 : 5.78), top / 2, z + 0.63, 0.35, top, 0.33, trim);
  }
}

function publicAffairs(c: Campus) {
  placeCollege(c, collegeFrames.chengzhi);
  c.rooftop = true;
  c.box(0, 9, 0.45, 17.5, 18, 1.51, stone);
  c.box(0, 9.16, 1.68, 11.84, 18.32, 1.19, stone);
  c.rooftop = false;
  c.solid(0, 1.06, 11.84, 2.26, 18);
  for (const s of [-1, 0, 1]) {
    const x = s * 3.25;
    for (let j = 1; j < 4; j++) shutter(c, x, 2.26 + j * 4.48, 2.36, 2.14, 2.96, j === 3);
    if (s) shutter(c, x, 2.45, 2.36, 2.14, 2.82, false);
  }
  for (const side of [-1, 1]) {
    c.support(side * 5.68, 9.21, 2.4, 0.4, 18.42, 0.39, trim);
    for (let j = 0; j < 4; j++) shutter(c, side * 7.24, 2.44 + j * 4.48, 1.3, 1.38, 2.68, false);
    for (let i = 0; i < 3; i++) {
      const u = side * (4.96 + i * 0.51);
      c.box(u, 18.73 - i * 0.44, 2, 0.57, 1.87, 0.66, stone);
      c.box(u, 19.64 - i * 0.44, 2.02, 0.68, 0.167, 0.87, trim);
    }
  }
  c.rooftop = true;
  gable(c, 0, 18.17, 2.42, 10.8, 3.72);
  c.rooftop = false;
  doors(c, 0, 0.45, 2.42, 2.88, 3.11, true);
  c.box(0, 4, 2.41, 3.32, 0.56, 0.24, umber);
  c.sign("成 智 楼", 0, 4, 2.55, 2.53, 0.51, "transparent", "#fff3cf");
  steps(c, 0, 2.69, 4.45, 3);
}
export function jiannanColleges(c: Campus) {
  for (const nanan of [true, false]) {
    stadium(c, nanan);
    portico(c, nanan);
  }
  publicAffairs(c);
}
