import { walks } from "./walk-surfaces";
import { entranceArea, gradeAt } from "./campus-approaches";
import * as T from "three";
import { Campus, disk, post } from "./campus";

const ivory = "#d7c9af",
  red = "#b96754",
  metal = "#1c2936";
const roundWindow = new T.CylinderGeometry(1, 1, 1, 32).rotateX(Math.PI / 2);
const lantern = new T.SphereGeometry(1, 12, 8);

// February 2026 view of 自钦楼. The entrance faces the plaza across the road.
// Its stone pillars carry a canopy above the cylindrical glass lobby.
export function ziqin(c: Campus) {
  c.place(-492, -141, 0.25);
  if (!c.scene.userData.recordLot) entranceArea(c, "自钦楼", "Ziqin Hall", 0, 7, 30, 18);
  c.box(0, 6.18, -8.71, 31.1, 12.36, 17.44, ivory);
  c.box(-1.5, 7.79, -3.49, 22.4, 15.57, 9.21, red);
  c.add(disk, 0, 9.58, 0.66, 6.69, 9.81, 5.41, "#304661");
  c.add(disk, 0, 9.32, 0.66, 6.77, 0.61, 5.48, ivory);
  c.add(disk, 0, 14.56, 0.66, 6.81, 0.22, 5.49, metal);
  for (let j = -13; j <= 13; j++) {
    const a = j * 0.092;
    c.box(6.7 * Math.sin(a), 9.71, 0.68 + 5.45 * Math.cos(a), 0.125, 10.14, 0.162, metal, a);
  }
  // Keep the five elliptical nosings centred on the rounded lobby. Two
  // lower rings meet the falling plaza. The original disks stay in the GLB.
  for (let i = -2; i < 5; i++) {
    if (i < 0 && c.scene.userData.recordLot) continue;
    const rx = 11.42 - i * 0.4,
      rz = 5.82 - i * 0.38;
    if (i >= 0) c.add(disk, 0, 0.051 + i * 0.086, 4, rx, 0.106, rz, "#b2a99d");
    else {
      const lot = c.lot;
      c.lot = "";
      const top = c.base! + 0.104;
      const low = Math.min(gradeAt(c, 0, 10.58), gradeAt(c, 4, 10.58), gradeAt(c, -4, 10.58));
      const y = top + (i * (top - low)) / 3;
      c.add(disk, 0, y - c.base! - 0.24, 4, rx, 0.48, rz, "#aa9f91");
      walks(c).oval(c, 0, 4, rx, rz, y);
      c.lot = lot;
    }
    if (i >= 0 && !c.scene.userData.recordLot)
      walks(c).oval(c, 0, 4, rx, rz, c.base! + 0.104 + i * 0.086);
  }
  c.add(disk, 0, 4.57, 2.1, 9.42, 0.58, 6.24, ivory);
  c.add(disk, 0, 4.89, 2.1, 9.48, 0.087, 6.27, "#504938");
  c.box(0, 2.42, 2.3, 15.76, 4.75, 4.61, "#1d2327");
  for (let i = -5; i <= 5; i++) {
    c.box(i * 1.25, 2.28, 4.615, 1.16, 3.17, 0.105, "#192430");
    c.box(i * 1.25 + 0.53, 1.96, 4.682, 0.041, 1.17, 0.064, "#d2c4b0");
  }
  c.sign("自 钦 楼", 0, 3.96, 4.76, 2.4, 0.52, "#432f28", "#f2db9b");
  c.solid(0, 2.32, 15.81, 4.62, 14);
  for (const side of [-1, 1]) ziqinWing(c, side);
  canopy(c);
  frontage(c);
  c.place();
}
function ziqinWing(c: Campus, s: number) {
  c.add(disk, 9.39 * s, 8.12, -0.3, 3.93, 16.25, 4.14, red);
  c.add(disk, 9.39 * s, 1.44, -0.3, 4.06, 2.89, 4.21, "#b3b0ac");
  c.box(12.16 * s, 8.85, 0.97, 2.74, 17.71, 6.21, ivory);
  c.box(s * 6.8, 9.19, 5.16, 1.97, 18.39, 2.31, ivory);
  c.add(post, s * 5.16, 9.51, 7, 0.67, 18.78, 0.67, ivory);
  c.add(post, s * 5.16, 1.08, 7, 0.738, 2.14, 0.738, "#b4afae");
  c.solid(5.16 * s, 7, 1.39, 1.39, 19);
  c.solid(6.8 * s, 5.16, 1.99, 2.31, 18);
  for (const y of [2.29, 4.39, 9.01, 14.01, 18.43])
    c.add(disk, 5.16 * s, y, 7, 0.653, 0.047, 0.653, "#837962");
  for (let j = 0; j < 21; j++)
    c.add(disk, s * 9.39, 3.23 + 0.627 * j, -0.3, 3.943, 0.032, 4.157, "#864839");
  for (const x of [5.15, 10.43]) {
    c.box(x * s, 4.53, 5.21, 0.067, 0.067, 5.05, metal);
    c.add(post, x * s, 4.26, 7.73, 0.027, 0.548, 0.027, metal);
    c.add(lantern, x * s, 3.76, 7.73, 0.48, 0.369, 0.48, "#c32a20");
    c.add(post, x * s, 3.32, 7.73, 0.047, 0.37, 0.047, "#e4961a");
  }
  c.add(roundWindow, s * 9.51, 12.57, 3.79, 0.88, 0.88, 0.28, "#732d22");
  c.add(roundWindow, s * 9.51, 12.57, 3.945, 0.725, 0.725, 0.072, metal);
  for (const a of [0, Math.PI / 2])
    c.box(s * 9.51, 12.57, 4.002, 0.048, 1.43, 0.06, "#99a4b0", 0, a);
  if (s > 0)
    for (const [i, label] of [..."自钦楼"].entries())
      c.sign(label, 12 * s, 16.97 - i * 0.86, 4.097, 0.84, 0.94, "#00000000", "#383735");
}
function canopy(c: Campus) {
  const outline = new T.Shape();
  outline.moveTo(-9.1, 0);
  outline.bezierCurveTo(-7.6, -7.24, 7.6, -7.24, 9.1, 0);
  outline.quadraticCurveTo(0, 3.08, -9.1, 0);
  const slab = new T.ExtrudeGeometry(outline, {
    depth: 0.318,
    curveSegments: 34,
    bevelEnabled: false,
  }).rotateX(-Math.PI / 2);
  c.add(slab, 0, 18.91, 5, 1, 1, 1, "#ac9f93");
  c.add(slab, 0, 19.23, 5, 1.004, 0.34, 1.006, "#eeeade");
  for (let i = -4; i <= 4; i++)
    c.add(disk, i * 1.57, 18.89, 8.78 - 0.063 * i * i, 0.136, 0.052, 0.136, "#fff8e7");
  c.box(0, 0.012, 8.24, 34, 0.014, 14.4, "#b5aea5");
  for (let j = 0; j < 4; j++) {
    const r = 4.34 - 0.99 * j;
    c.add(disk, 0, 0.021 + j * 0.002, 11.11, r, 0.004, r, "#79726a");
    c.add(disk, 0, 0.022 + j * 0.002, 11.11, r - 0.108, 0.004, r - 0.108, "#b8afa2");
  }
}

function frontage(c: Campus) {
  for (const s of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const z = -2 - j * 3.4;
      for (const y of [2.66, 6.47, 10.28]) {
        c.box(s * 15.57, y, z, 0.27, 2.78, 2.63, "#283844");
        c.box(s * 15.7, y - 1.48, z, 0.43, 0.16, 2.85, ivory);
        c.box(s * 15.69, y, z, 0.15, 2.77, 0.069, ivory);
      }
      c.box(s * 15.63, 6.21, z + 1.53, 0.47, 12.67, 0.32, ivory);
    }
    for (let j = 0; j < 9; j++)
      c.box(s * (1.15 + 1.59 * j), 6.4, -17.45, 1.14, 9.66, 0.36, "#3d525e");
    for (const y of [4.42, 8.38, 12.34]) {
      if (s > 0) c.box(0, y, -17.49, 31.42, 0.83, 0.76, red);
      c.box(s * 15.56, y, -8.67, 0.61, 0.43, 17.63, red);
    }
    c.box(s * 14.48, 6.16, 0.11, 1.72, 10.4, 0.45, metal);
    c.box(s * 14.63, 1.12, 3.6, 0.08, 2.19, 0.08, "#4d5a52");
    c.box(s * 14.63, 2.19, 3.6, 0.93, 0.167, 0.12, ivory);
  }
}
