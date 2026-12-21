import { Campus, disk } from "./campus";
import { collegeFrames } from "./college-scenes";
import {
  pave,
  plinth,
  placeCollege,
  doors,
  gable,
  inscription,
  jade,
  steps,
  trim,
  umber,
} from "./college-kit";
import { arcade, windowBay } from "./living-kit";

const rose = "#e6b8a3",
  stone = "#e4d9c5",
  brick = "#ad6248",
  frame = "#46525a";
function lianxing(c: Campus) {
  placeCollege(c, collegeFrames.lianxing);
  plinth(c, 0, 0.61, 31.43, 1.59, 0.19, "#9d907e");
  plinth(c, -7.75, 2.22, 9.32, 2.86, 0.24, "#aaa290");
  c.rooftop = true;
  c.box(0, 6.18, 0.57, 31.38, 12.36, 1.44, stone);
  c.box(-7.75, 6.61, 1.78, 9.16, 13.22, 1.48, stone);
  c.box(-7.75, 13.26, 1.69, 9.7, 0.236, 2.02, trim);
  c.rooftop = false;
  c.solid(0, 0.68, 31.34, 1.36, 12.36);
  c.solid(-7.75, 2.36, 9.16, 2.53, 13.22);
  // The project sheet for the architecture studios shows an exposed
  // switchback and three small pointed dormers on the tiled return.
  c.box(-7.76, 6.11, 2.62, 8.09, 10.41, 0.17, jade);
  for (let i = 0; i < 5; i++) {
    const s = i % 2 ? -1 : 1,
      y = 1.19 + i * 2.08;
    const rake = s * Math.atan2(2.08, 6.52);
    c.box(-7.75, y, 3.12, 6.99, 0.31, 1.24, trim, 0, rake);
    c.box(-7.75, y + 0.49, 3.67, 6.98, 0.91, 0.17, stone, 0, rake);
    c.box(-7.75, y + 0.99, 3.72, 6.99, 0.066, 0.13, frame, 0, rake);
    c.box(-7.75 + s * 3.7, y + 1.02, 3.11, 1.09, 0.29, 1.45, stone);
  }
  c.box(6.18, 10.71, 1.78, 15.46, 3.45, 0.47, brick, 0, 0, 0.33);
  for (let j = 0; j < 3; j++) {
    const x = 1.44 + j * 3.93;
    arcade(c, x, 9.26, 2.78, 1.77, 2.02, stone, true, 0.78);
    gable(c, x, 11.14, 2.91, 1.96, 1.04, trim);
  }
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 5; i++) {
      const x = 0.16 + i * 3.07;
      if (j === 0 && i < 3) continue;
      windowBay(c, x, 2.23 + j * 3.95, 1.39, 1.94, 2.14, frame);
    }
  c.box(3.11, 2.37, 1.45, 9.23, 4.74, 0.39, stone);
  doors(c, 3.11, 0.45, 1.72, 4.45, 3.23);
  c.rooftop = true;
  c.box(3.11, 4.19, 2.3, 8.27, 0.67, 2.62, trim);
  c.rooftop = false;
  c.sign("联 兴 楼", 3.11, 4.19, 3.64, 3.48, 0.64, "transparent", umber);
  steps(c, 3.11, 1.97, 5.99, 3);
}

function journalism(c: Campus) {
  placeCollege(c, collegeFrames.news);
  c.rooftop = true;
  c.box(0, 7.46, 0.47, 12.16, 14.92, 1.08, stone);
  c.box(0, 4.29, 1.93, 12.71, 0.49, 4.23, trim);
  c.rooftop = false;
  c.solid(0, 0.57, 12.27, 1.24, 14.92);
  for (let j = 0; j < 3; j++) {
    const y = 5.99 + 3.49 * j;
    c.box(0, y - 1.49, 1.23, 12.24, 0.65, 0.32, brick);
    for (let k = -1; k <= 1; k++) windowBay(c, k * 3.76, y, 1.1, 2.52, 2.11, frame);
  }
  c.box(0, 3.71, 3.92, 9.1, 0.74, 0.32, brick);
  c.sign("厦门大学新闻传播学院", 0, 3.72, 4.095, 6.18, 0.69, "transparent", "#feefd1");
  for (const s of [-1, 1]) {
    doors(c, s * 1.94, 0.3, 1.27, 3.39, 3.05);
    c.box(s * 5.68, 9.72, 1.4, 0.53, 10.36, 0.68, trim);
    for (const col of [2.93, 5.74]) {
      c.box(s * col, 2.01, 3.49, 0.56, 4.02, 0.63, trim);
      c.support(s * col, 0.64, 3.48, 0.72, 1.28, 0.74, "#b0a28c");
      c.solid(s * col, 3.46, 0.61, 0.66, 4.07);
    }
  }
  plinth(c, 0, 2.61, 12.05, 2.71, 0.3, "#aaa290");
  steps(c, 0, 3.92, 11.01, 2);
  pave(c, 0, 9.94, 18.22, 11.81, "#c5b498", true);
}

function education(c: Campus) {
  placeCollege(c, collegeFrames.education);
  const granite = "#696665";
  c.rooftop = true;
  c.box(0, 8.53, 0.63, 13.29, 17.06, 1.62, rose);
  c.box(0, 4.68, 2.66, 13.83, 0.87, 4.49, brick);
  c.box(0, 5.19, 2.71, 14.22, 0.21, 4.76, trim);
  c.box(0, 4.26, 2.71, 14.1, 0.18, 4.7, trim);
  c.rooftop = false;
  c.solid(0, 0.83, 13.3, 1.66, 17.06);
  c.box(0, 2.15, 1.56, 13.29, 4.3, 0.41, granite);
  for (let j = 0; j < 4; j++) {
    const y = 6.35 + 3.03 * j;
    for (let k = -1; k <= 1; k++) {
      const x = 3.77 * k - 0.49;
      windowBay(c, x, y, 1.56, 2.77, 1.85, "#d7d7c8");
      c.box(x + 1.47, y, 1.78, 0.22, 2.13, 0.66, rose);
      c.box(x, y + 1.03, 1.78, 3.16, 0.25, 0.66, rose);
    }
  }
  inscription(c, "黄宜弘楼", 5.875, 8.09, 1.49, 0.91, "#f7efcc");
  for (const k of [-1, 0, 1]) {
    const x = k * 3.53 - 0.44;
    doors(c, x, 0.45, 1.82, 3.24, 3.58);
    if (k <= 0) {
      c.box(x + 1.75, 2.17, 2.03, 0.33, 2.92, 0.19, "#e2e4d9");
      inscription(
        c,
        k ? "高等教育发展研究中心" : "厦门大学教育研究院",
        x + 1.75,
        2.16,
        2.14,
        0.24,
        "#243a53",
      );
    }
  }
  for (const s of [-1, 1]) {
    const x = s * 6.04;
    c.add(disk, x, 2.33, 4.29, 0.366, 3.79, 0.366, trim);
    c.add(disk, x, 4.03, 4.29, 0.49, 0.27, 0.49, trim);
    c.box(x, 2.11, 4.63, 0.085, 3.29, 0.058, brick);
    c.solid(x, 4.29, 0.74, 0.74, 4.18);
  }
  for (let j = 0; j < 6; j++) c.box(5.65, 1.44 + j * 0.342, 1.85, 1.36, 0.28, 0.087, trim);
  for (let i = -4; i <= 4; i++) c.box(i * 1.31, 4.137, 3.39, 0.088, 0.083, 1.19, "#fffbe1");
  if (c.high)
    for (let i = -29; i <= 29; i++) c.box(i * 0.226, 4.18, 3.34, 0.036, 0.071, 2.81, "#8d7661");
  plinth(c, 0, 3.16, 13.48, 3.63, 0.45, "#b0a797");
  steps(c, 0, 4.94, 12.84, 3);
  pave(c, 0, 9.94, 18.77, 9.96, "#beb8ab", true);
}

function foreignLanguages(c: Campus) {
  placeCollege(c, collegeFrames.dezhen);
  plinth(c, 0, 1.36, 12.32, 3.21, 0.16, "#aaa290");
  c.rooftop = true;
  c.box(0, 6.18, 1.21, 12.16, 12.36, 3.03, stone);
  c.box(0, 12.37, 1.34, 12.54, 0.27, 3.19, trim);
  gable(c, 0, 12.26, 2.79, 12.21, 2.82, brick);
  c.rooftop = false;
  c.solid(0, 1.37, 12.23, 2.79, 12.4);
  for (let j = 0; j < 2; j++)
    for (let k = -1; k <= 1; k++) {
      const x = k * 3.33;
      if (j) arcade(c, x, 8.99, 3.36, 2.43, 2.69, brick, true, 0.82);
      else windowBay(c, x, 6.17, 2.83, 2.03, 2.36, frame);
    }
  for (const s of [-1, 1]) {
    c.support(s * 5.71, 6.13, 2.78, 0.55, 12.26, 0.43, brick);
    c.box(s * 4.19, 2.17, 2.86, 1.45, 3.92, 0.13, jade);
    c.box(s * 4.19, 2.11, 2.98, 1.44, 0.124, 0.143, trim);
  }
  doors(c, 0, 0.45, 2.88, 4.46, 3.31, true);
  c.rooftop = true;
  c.box(0, 4.13, 3.31, 8.89, 0.84, 2, trim);
  c.rooftop = false;
  c.sign("德 贞 楼", 0, 4.14, 4.34, 3.97, 0.77, "transparent", umber);
  steps(c, 0, 3.12, 5.99, 3);
}

export function nanguangColleges(c: Campus) {
  lianxing(c);
  journalism(c);
  education(c);
  foreignLanguages(c);
}
