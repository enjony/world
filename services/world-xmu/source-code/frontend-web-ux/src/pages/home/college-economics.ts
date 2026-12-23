import { ExtrudeGeometry, Shape, SphereGeometry } from "three";
import { Campus, disk } from "./campus";
import { terrainHeight } from "./relief";
import { collegeFrames } from "./college-scenes";
import { pave, entrancePlinth, placeCollege, doors, jade, steps, tripleArch } from "./college-kit";
import { arcade, windowBay } from "./living-kit";

const pale = "#f4e9d9",
  brick = "#ab6852",
  dark = "#513b2f",
  frame = "#2e383b";
const crest = new Shape();
crest.moveTo(-5.18, 0);
crest.lineTo(-5.18, 1.49);
crest.quadraticCurveTo(-3.78, 1.7, -2.84, 3.71);
crest.lineTo(-2.09, 3.71);
crest.lineTo(-2.09, 4.21);
crest.lineTo(0, 5.76);
crest.lineTo(2.09, 4.21);
crest.lineTo(2.09, 3.71);
crest.lineTo(2.84, 3.71);
crest.quadraticCurveTo(3.78, 1.7, 5.18, 1.49);
crest.lineTo(5.18, 0);
crest.closePath();
const relief = new ExtrudeGeometry(crest, { depth: 0.58, bevelEnabled: false });
const oval = new SphereGeometry(1, 14, 10);

function pediment(c: Campus) {
  c.rooftop = true;
  c.add(relief, 0, 15.16, 1.18, 1, 1, 1, pale);
  c.box(0, 10.56, 0.78, 10.41, 9.28, 1.83, pale);
  for (const s of [-1, 1]) {
    c.box(s * 1.09, 20.24, 1.76, 2.82, 0.146, 0.36, pale, 0, -s * 0.637);
    c.box(s * 4.89, 11.45, 1.42, 0.58, 10.86, 0.81, brick);
    c.box(s * 4.89, 16.94, 1.58, 0.97, 0.26, 0.78, pale);
  }
  c.rooftop = false;
  c.add(disk, 0, 18.38, 1.84, 0.77, 0.12, 0.77, "#a68962", 0, 0, Math.PI / 2);
  c.add(disk, 0, 18.38, 1.93, 0.59, 0.16, 0.59, dark, 0, 0, Math.PI / 2);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    c.box(Math.sin(a) * 0.358, 18.38 + Math.cos(a) * 0.358, 2.026, 0.125, 0.26, 0.066, pale, 0, -a);
  }
  c.sign("经济楼", 0, 16.81, 1.83, 4.14, 1.17, "transparent", dark);
  for (let j = 0; j < 3; j++) {
    const y = 7.29 + j * 3.28;
    c.box(0, y - 1.59, 1.79, 9.28, 1.07, 0.21, brick);
    for (const s of [-1, 0, 1]) windowBay(c, s * 3.17, y, 1.83, s ? 1.82 : 2.14, 2.17, pale);
  }
  for (const s of [-1, 1]) {
    for (const u of [1.41, 1.88, 4.52]) c.box(s * u, 10.94, 1.99, 0.24, 9.24, 0.38, pale);
    if (c.high)
      for (let j = 0; j < 28; j++)
        c.box(s * 4.86, 6.44 + 0.37 * j, 1.895, j % 2 ? 0.27 : 0.48, 0.145, 0.16, pale);
  }
}

function bronze(c: Campus) {
  const patina = "#51483e",
    lit = "#6b5d4a";
  c.box(0, 0.17, 9.35, 2.08, 0.38, 1.87, "#ac9c86");
  c.support(0, 1.02, 9.35, 1.58, 1.71, 1.42, "#d7c9ae");
  c.box(0, 1.93, 9.35, 1.67, 0.12, 1.49, "#ead8bc");
  c.solid(0, 9.35, 1.84, 1.67, 3.95);
  c.add(oval, 0, 2.42, 9.35, 0.93, 0.62, 0.48, patina);
  c.add(oval, 0, 2.91, 9.34, 0.208, 0.45, 0.217, lit);
  c.add(oval, 0, 3.27, 9.38, 0.329, 0.436, 0.33, patina);
  c.add(oval, 0, 3.49, 9.33, 0.334, 0.246, 0.328, "#443a31");
  c.add(oval, 0, 3.22, 9.71, 0.07, 0.101, 0.095, lit);
  for (const s of [-1, 1]) {
    c.add(oval, s * 0.323, 3.24, 9.388, 0.058, 0.102, 0.067, lit);
    c.box(s * 0.17, 2.53, 9.79, 0.177, 0.85, 0.062, lit, 0, -s * 0.436);
  }
  c.box(0, 2.62, 9.81, 0.087, 0.47, 0.079, "#3c3029");
}

function economics(c: Campus) {
  placeCollege(c, collegeFrames.economics);
  c.rooftop = true;
  c.box(0, 7.49, 0.45, 73.3, 14.98, 1.01, pale);
  c.box(0, 14.99, 0.84, 73.65, 0.43, 1.43, pale);
  c.rooftop = false;
  c.solid(0, 0.62, 73.3, 1.31, 15);
  for (const s of [-1, 1]) {
    const u = s * 20.89;
    c.box(u, 0.61, 1.01, 31.34, 1.22, 0.37, brick);
    for (let j = 0; j < 3; j++) {
      const y = 5.61 + j * 3.43;
      c.box(u, y + 1.63, 1.07, 31.33, 1.04, 0.37, j === 2 ? pale : brick);
      c.box(u, y + 1.13, 1.17, 31.37, 0.16, 0.56, pale);
      c.box(u, y, 1.05, 31.32, 2.27, 0.16, jade);
      for (let i = 0; i <= 15; i++) {
        const x = s * (5.26 + i * 2.08);
        c.box(x, y, 1.168, i % 3 ? 0.114 : 0.36, 2.26, 0.132, pale);
      }
      c.box(u, y + 0.42, 1.16, 31.3, 0.076, 0.13, pale);
    }
    for (let k = 0; k < 10; k++) {
      const x = s * (6.8 + 3.125 * k);
      arcade(c, x, 1.19, 1.61, 2.44, 2.98, pale, true, 0.83);
      c.box(x, 1.12, 1.32, 2.62, 0.125, 0.57, pale);
    }
  }
  pediment(c);
  c.support(0, 2.86, 1.58, 11.87, 5.73, 1.44, "#93745b");
  c.solid(0, 1.62, 11.86, 1.48, 6.4);
  for (const s of [-1, 0, 1]) doors(c, s * 4.47, 0.6, 2.41, s ? 2.53 : 3.91, 3.42, true);
  entrancePlinth(c, 0, 3.62, 16.64, 3.42, 0.6, "#b6a591");
  tripleArch(c, 5.01, 15.48, 5.59, pale);
  c.rooftop = true;
  c.box(0, 6.19, 3.11, 15.91, 1.29, 4.08, pale);
  c.box(0, 6.91, 3.22, 16.57, 0.25, 4.67, pale);
  c.box(0, 5.65, 3.24, 16.14, 0.21, 4.34, pale);
  c.rooftop = false;
  c.sign("厦门大学经济学院", 0, 6.38, 5.17, 6.84, 0.68, "transparent", dark);
  c.sign("SCHOOL OF ECONOMICS", 0, 5.97, 5.17, 6.16, 0.332, "transparent", dark);
  steps(c, 0, 5.29, 16.43, 4, "#aa7766");
  c.box(0, 4.71, 2.52, 3.61, 0.91, 0.15, "#5c3423");
  c.sign("院 學 濟 經", 0, 4.71, 2.603, 3.11, 0.68, "transparent", "#d7ab57");
  pave(c, 0, 10.99, 24.62, 14.91, "#c8bda9", true);
  const at = c.project(0, 9.35);
  c.base = terrainHeight(at.x, at.z);
  bronze(c);
}

function chow(c: Campus) {
  placeCollege(c, collegeFrames.chow);
  c.box(0, 4.08, 0.78, 9.46, 8.16, 1.53, pale);
  c.solid(0, 0.91, 9.48, 1.81, 8.13);
  c.box(0, 2.31, 1.57, 6.61, 3.86, 0.31, frame);
  doors(c, 0, 0.45, 1.81, 3.28, 3.48);
  for (const s of [-1, 1]) {
    c.box(s * 2.53, 2.2, 1.76, 1.49, 3.47, 0.16, jade);
    c.support(s * 3.55, 2.32, 2.01, 0.56, 4.64, 1.02, frame);
    c.box(s * 3.56, 2.17, 2.54, 0.37, 3.35, 0.08, "#764126");
    c.solid(s * 3.55, 1.98, 0.56, 1.05, 4.64);
  }
  c.rooftop = true;
  c.box(0, 4.43, 2.16, 8.45, 0.23, 2.86, frame);
  c.box(0, 6.26, 2.15, 7.17, 3.52, 2.23, frame);
  c.box(0, 4.94, 3.25, 7.17, 0.92, 0.24, pale);
  c.rooftop = false;
  c.sign("CHOW INSTITUTE", 0, 4.94, 3.39, 5.65, 0.81, "transparent", "#911d1d");
  for (let i = -2; i <= 2; i++)
    c.box(i * 1.37, 6.88, 3.29, 1.286, 2.03, 0.112, i % 2 ? "#45667a" : "#39627a");
  entrancePlinth(c, 0, 2.46, 7.48, 1.37, 0.45, "#b9ab97");
  steps(c, 0, 3.11, 7.56, 3);
  for (let i = 0; i <= 3; i++)
    c.box(0, 0.474 - Math.max(0, i - 1) * 0.15, 2.992 + i * 0.41, 1.69, 0.046, 0.49, "#93231e");
}

export function economicsColleges(c: Campus) {
  economics(c);
  chow(c);
}
