import { songenStairs } from "./landmark-stairs";
import * as T from "three";
import { Campus, post, roof } from "./campus";
import { arcade, granite, sill } from "./living-kit";
import { canopy } from "./plants";

// The three stepped towers face the lake. Their centreline and the stair
// approach use local metres, with the public road crossing the axis at z=44.
const ivory = "#e6dfd1",
  stone = "#c9bcaa",
  red = "#914838",
  terra = "#c15b33";
const glass = "#39666b",
  teal = "#4e9891",
  dark = "#243c43";
const medallion = new T.CylinderGeometry(1, 1, 1, 32).rotateX(Math.PI / 2);
const oval = new T.SphereGeometry(1, 14, 10);
const urn = new T.CylinderGeometry(1, 0.61, 1, 20);

function cap(c: Campus, x: number, y: number, z: number, w: number, d: number, h: number) {
  c.box(x, y - 0.29, z, w - 0.52, 0.53, d - 0.52, "#784b39");
  c.box(x, y, z, w + 0.23, 0.23, d + 0.23, sill);
  c.add(roof, x, y + 0.5 * h, z, w / 2, h, d / 2, terra);
  c.box(x, y + h, z, w * 0.34, 0.192, d * 0.34, "#b5654a");
  for (const s of [-1, 1]) {
    c.box(x + s * 0.163 * w, y + h + 0.21, z, 0.8, 0.45, d * 0.37, granite);
    c.box(x, y + h + 0.21, z + s * 0.163 * d, w * 0.36, 0.45, 0.78, granite);
  }
}

// Each screen is bounded by two limestone piers, a shallow arched lintel
// and two tiers of crown windows. The central green bay is twice as wide.
function screen(c: Campus, front: boolean) {
  c.box(0, 37.44, 14.37, 18.16, 48.31, 0.26, glass);
  c.box(0, 39.21, 14.58, 2.74, 47.31, 0.21, teal);
  for (let j = 0; j < 11; j++) {
    const y = 16.39 + 3.86 * j;
    c.box(0, y - 0.49, 14.57, 18.14, 1.09, 0.15, ivory);
    c.box(0, y + 0.17, 14.72, 18.16, 0.21, 0.39, stone);
    c.box(0, y + 2.51, 14.6, 18.18, 0.12, 0.25, granite);
    c.box(0, y + 1.52, 14.75, 2.66, 0.094, 0.18, dark);
    if (j < 9) c.box(0, y - 0.37, 14.94, 2.68, 0.62, 0.77, stone);
    for (const s of [-1, 1]) {
      const x = 12.15 * s;
      c.box(x, y + 1.41, 15.68, 0.89, 1.44, 0.19, dark);
      c.box(x, y + 0.64, 15.72, 1.11, 0.14, 0.39, stone);
      if (j >= 8) c.box(x, y + 2.28, 15.87, 1.04, 0.16, 0.61, sill);
    }
  }
  c.box(0, 38.13, 14.85, 0.101, 47.13, 0.19, dark);
  for (const s of [-1, 1]) {
    const x = s * 12.13;
    c.box(x, 39.97, 14.81, 6.21, 48.77, 1.67, ivory);
    c.box(x, 7.91, 14.95, 6.41, 15.82, 1.82, granite);
    c.box(x, 15.66, 14.97, 6.98, 0.49, 2.47, sill);
    for (let i = 0; i < 9; i++) c.box(x, 6.13 + 1.06 * i, 15.91, 6.39, 0.04, 0.087, "#a99f8d");
    for (let j = 0; j < 6; j++) {
      c.box(s * (1.41 + 1.51 * j), 36.77, 14.97, 0.236, 44.76, 0.62, ivory);
      c.box(s * (1.41 + 1.51 * j), 14.57, 14.88, 0.49, 0.58, 0.83, granite);
      if (c.high) c.box(s * (2.17 + 1.51 * j), 37.51, 14.7, 0.065, 44.35, 0.126, dark);
    }
    c.box(x, 63.31, 14.23, 6.48, 0.68, 3.46, granite);
    c.box(x, 63.81, 14.18, 6.72, 0.26, 3.84, sill);
    c.box(x, 66.58, 12.77, 5.56, 5.47, 4.83, stone);
    c.box(x, 66.51, 15.19, 3.99, 4.72, 0.124, "#968e83");
    c.add(medallion, x, 66.91, 15.27, 0.91, 0.91, 0.16, sill);
    c.add(medallion, x, 66.91, 15.39, 0.69, 0.69, 0.15, dark);
    for (const a of [0, Math.PI / 2]) c.box(x, 66.91, 15.5, 0.066, 1.36, 0.08, granite, 0, a);
    // The adjacent façade shares the same corner roof.
    if (s > 0) cap(c, 12.31, 69.59, 12.31, 6.87, 6.87, 1.87);
  }
  // Segmental opening in the spandrel at the head of the window grid.
  arcade(c, 0, 55.29, 15.25, 19.49, 7.76, ivory, false, 0.292);
  for (const y of [63.28, 68.47, 71.48]) c.box(0, y, 13.97, 20.55, 0.53, 1.82, sill);
  c.box(0, 67.36, 13.29, 20.14, 8.38, 1.54, glass);
  c.box(0, 68.14, 14.35, 7.22, 8.85, 0.74, teal);
  c.add(medallion, 0, 69.12, 14.83, 4.12, 4.12, 0.46, granite);
  c.add(medallion, 0, 69.12, 15, 3.59, 3.6, 0.25, teal);
  c.box(0, 66.63, 15, 7.18, 5.1, 0.24, teal);
  for (let i = -3; i <= 3; i++) {
    const h = 5 + Math.sqrt(12.85 - i * i);
    c.box(i, 64.11 + h / 2, 15.22, 0.098, h, 0.22, dark);
    for (const s of [-1, 1]) c.box(s * 6.78 + 0.66 * i, 67.29, 14.12, 0.084, 7.74, 0.21, dark);
  }
  for (const y of [65.54, 67.38, 69.15, 70.61])
    c.box(0, y, 15.25, y > 70 ? 6.51 : 7.17, 0.108, 0.27, dark);
  for (const s of [-1, 1]) {
    c.box(s * 3.88, 66.67, 15.02, 0.56, 5.35, 0.67, granite);
    for (let j = 0; j < 4; j++) c.box(s * (4.79 + j * 0.84), 72.96, 14.22, 0.36, 0.86, 0.92, stone);
  }
  c.box(0, 64.22, 15.31, 8.11, 0.47, 1.78, sill);
  if (front) {
    c.box(0, 15.74, 15.16, 6.44, 1.46, 1.19, ivory);
    c.sign("颂 恩 楼", 0, 15.74, 15.8, 5.49, 1.29, "#00000000", "#976b29");
  }
}

function crown(c: Campus) {
  c.box(0, 31.67, 0, 28.56, 63.34, 28.56, ivory);
  c.box(0, 66.2, 0, 25.77, 7.54, 25.77, ivory);
  c.box(0, 72.87, 0, 22.33, 5.47, 22.33, sill);
  c.box(0, 73.34, 0, 27.96, 3.58, 27.96, ivory);
  c.box(0, 76.11, 0, 20.93, 2.86, 20.93, "#704338");
  for (let k = 0; k < 4; k++) {
    c.place(-757, -337, 1.16 + (k * Math.PI) / 2);
    screen(c, k === 0);
    for (let j = -6; j <= 6; j++) c.box(j * 1.51, 76.36, 10.54, 0.917, 1.64, 0.196, "#442f2d");
    c.box(0, 75.12, 11.8, 24.52, 0.46, 4.78, sill);
    c.box(0, 77.55, 11.96, 26.34, 0.43, 3.39, granite);
  }
  c.place(-757, -337, 1.16);
  cap(c, 0, 77.91, 0, 27.47, 27.47, 6.33);
  c.box(0, 84.68, 0, 5.94, 0.91, 5.73, stone);
  c.add(post, 0, 86.34, 0, 0.151, 3.71, 0.151, "#847968");
}

function sideTower(c: Campus, s: number) {
  const x = s < 0 ? -47 : 49;
  c.box(x, 13.84, 1, 21, 27.68, 62, ivory);
  c.solid(x, 1, 21, 62, 29);
  for (const t of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const z = -27.38 + i * 4.37;
      for (let j = 0; j < 6; j++) {
        const y = 6.52 + j * 3.69;
        c.box(x + 10.54 * t, y, z, 0.16, 2.04, 2.17, dark);
        c.box(x + 10.61 * t, y - 1.1, z, 0.42, 0.17, 2.39, granite);
        c.box(x + 10.62 * t, y, z, 0.16, 2.12, 0.089, stone);
      }
      c.box(x + 10.62 * t, 2.07, z, 0.38, 4.14, 2.5, shade);
    }
    for (const z of [-30.09, 32.09]) {
      c.box(x + 7.29 * t, 14.74, z, 5.21, 29.48, 1.46, ivory);
      c.box(x + 7.29 * t, 29.51, z, 5.86, 0.28, 1.88, stone);
      for (let j = 0; j < 7; j++) {
        c.box(x + 7.29 * t, 2.76 + j * 3.8, z + Math.sign(z) * 0.783, 1.15, 1.93, 0.126, dark);
      }
    }
    for (let j = 0; j < 3; j++)
      c.box(x + (1.26 + j * 2.02) * t, 31.58 - j * 1.17, 31.16, 2.12, 5.65, 2.56, red);
    c.box(x + t * 10.6, 15.25, 8, 1.31, 30.5, 7.15, red);
    c.box(x + t * 11.28, 13.41, 8, 0.17, 26.82, 4.64, glass);
  }
  c.box(x, 15.94, 32.26, 9.35, 31.88, 0.94, red);
  arcade(c, x, 0, 33.41, 7.12, 29.1, red, true, 1);
  for (let j = -2; j <= 2; j++) c.box(x + j * 1.05, 14.23, 33.07, 0.075, 27.29, 0.1, granite);
  for (let j = 0; j < 7; j++) c.box(x, 4.09 + j * 3.62, 33.07, 6.54, 0.63, 0.19, ivory);
  cap(c, x, 27.91, 0.91, 21.93, 63.41, 3.19);
}

const shade = "#333636";
function gallery(c: Campus, s: number) {
  const extent = s < 0 ? 36.53 : 38.48;
  const pitch = (extent - 10.49) / 7;
  for (let i = 0; i < 7; i++) {
    const x = s * (10.49 + pitch * (i + 0.5));
    for (const z of [20.77, 24.63]) {
      arcade(c, x, 4.14, z, pitch, 3.79, ivory, false, 0.49);
      c.box(x - s * pitch * 0.5, 5.98, z - 0.16, 0.58, 3.74, 0.69, ivory);
      c.box(x - s * pitch * 0.5, 5.02, z - 0.16, 0.72, 1.71, 0.77, stone);
    }
    if (i % 2 === 1) {
      c.box(x, 4.54, 27.39, 3.38, 0.82, 2.64, stone);
      for (const angle of [0, Math.PI / 2])
        c.add(canopy, x, 5.23, 27.39, 4.24, 2.24, 1, "#567539", angle);
    }
  }
  const mid = (s * (extent + 10.49)) / 2;
  c.box(mid, 7.86, 22.62, extent - 10.49, 0.27, 4.88, sill);
  for (const t of [-1, 1])
    c.box(mid, 8.23, 22.62 + 1.21 * t, extent - 10.49, 0.23, 2.73, terra, 0, 0, 0.31 * t);
}

function lion(c: Campus, s: number) {
  const p = c.project(s * 13.77, 36.36);
  c.place(p.x, p.z, 1.16 - 0.09 * s);
  const jade = "#8c876a",
    warm = "#a7a286",
    deep = "#645e4b";
  c.solid(0, 0, 1.56, 1.81, 3.11);
  c.box(0, 0.54, 0, 1.36, 1.08, 1.55, deep);
  c.box(0, 1.13, 0, 1.58, 0.19, 1.81, "#4c493f");
  c.box(0, 1.29, 0, 1.29, 0.18, 1.42, jade);
  c.add(oval, 0, 1.91, -0.15, 0.51, 0.71, 0.57, jade, 0, 0, 0.36);
  c.add(oval, 0, 2.47, 0.133, 0.54, 0.57, 0.53, jade);
  c.add(oval, 0, 2.55, 0.524, 0.35, 0.22, 0.23, warm);
  c.add(oval, 0, 2.57, 0.725, 0.154, 0.088, 0.067, deep);
  c.add(oval, 0, 2.35, 0.581, 0.277, 0.126, 0.114, deep);
  c.add(oval, 0, 2.26, 0.546, 0.295, 0.116, 0.136, warm);
  for (const t of [-1, 1]) {
    c.add(oval, t * 0.378, 1.66, -0.226, 0.241, 0.344, 0.423, jade);
    c.add(oval, t * 0.313, 1.82, 0.298, 0.158, 0.461, 0.146, jade, 0, -0.044 * t, -0.17);
    c.add(oval, t * 0.314, 1.46, 0.441, 0.199, 0.109, 0.237, warm);
    c.add(oval, t * 0.196, 2.69, 0.604, 0.083, 0.041, 0.06, deep, 0, -0.34 * t);
    c.add(oval, t * 0.388, 2.87, 0.14, 0.174, 0.21, 0.084, jade, 0, -0.66 * t);
    for (let j = -1; j <= 1; j++)
      c.add(oval, t * 0.32 + j * 0.092, 1.43, 0.633, 0.063, 0.056, 0.068, jade);
  }
  for (let i = 0; i < 18; i++) {
    const a = (2 * Math.PI * i) / 18;
    c.add(
      oval,
      Math.sin(a) * 0.508,
      2.49 + 0.54 * Math.cos(a),
      0.174,
      0.118,
      0.113,
      0.146,
      i % 2 ? jade : warm,
    );
  }
  c.add(oval, 0, 1.578, 0.566, 0.208, 0.208, 0.208, deep);
  c.place(-757, -337, 1.16);
}

// Curved green glazing spans the entire space between the vestibule
// and the tower. Each rib follows the same curve as the entrance arch.
function portico(c: Campus) {
  c.box(0, 8.23, 15.01, 18.68, 12.46, 1.15, glass);
  for (let i = -4; i <= 4; i++) c.box(i * 1.95, 9.41, 15.66, 0.132, 9.88, 0.12, granite);
  c.box(0, 7.02, 17.09, 7.25, 5.76, 3.87, "#bcb079");
  c.box(0, 6.07, 19.1, 5.29, 4.42, 0.22, dark);
  for (let i = -2; i <= 2; i++) c.box(i * 1.22, 6.09, 19.31, 0.089, 4.37, 0.16, sill);
  const rise = (x: number) => 9.66 + 1.93 * (1 - (x / 6.19) ** 2);
  for (let j = 0; j < 20; j++) {
    const x = -6.19 + j * 0.619;
    const a = rise(x),
      b = rise(x + 0.619),
      y = (a + b) / 2;
    const angle = Math.atan2(b - a, 0.619),
      w = Math.hypot(b - a, 0.619);
    c.box(x + 0.3095, y, 20.23, w + 0.038, 0.172, 9.11, "#74c67b", 0, angle);
    for (const z of [15.76, 18.41, 21.06, 23.71])
      c.box(x + 0.3095, y - 0.104, z, w + 0.019, 0.143, 0.073, "#35625b", 0, angle);
    if (j % 2 === 0) c.box(x, a - 0.118, 20.23, 0.055, 0.107, 9.21, "#37594c");
  }
  arcade(c, 0, 4.11, 25.16, 13.18, 8.26, red, false, 0.32);
  c.box(0, 13.04, 24.77, 21.91, 1.62, 0.94, red);
  c.box(0, 13.88, 24.79, 22.46, 0.36, 1.26, ivory);
  c.box(0, 12.6, 25.33, 0.53, 2.04, 0.31, granite);
  for (const s of [-1, 1]) {
    c.box(s * 8.81, 8.31, 24.68, 4.78, 8.78, 0.97, red);
    c.box(s * 10.99, 8.42, 20.33, 0.58, 8.76, 8.03, red);
    for (const k of [6.59, 10.81]) {
      c.add(post, s * k, 6.68, 25.17, 0.31, 5.16, 0.31, granite);
      c.box(s * k, 4.45, 25.13, 0.81, 0.88, 0.79, sill);
      c.box(s * k, 9.16, 25.12, 0.82, 0.27, 0.84, sill);
    }
    c.box(s * 8.71, 9.42, 25.11, 4.67, 0.33, 1.12, sill);
    for (let j = 0; j < 3; j++) c.box(s * 10.42, 10.4 + j, 25.21, 1.58, 0.172, 0.28, ivory);
    for (const x of [15.64, 28.75]) {
      c.box(s * x, 2.66, 31.43, 2.46, 5.32, 2.44, stone);
      c.box(s * x, 5.43, 31.43, 2.67, 0.19, 2.76, granite);
      c.add(urn, s * x, 5.96, 31.43, 1.33, 0.91, 1.33, sill);
      c.add(oval, s * x, 6.53, 31.43, 1.29, 0.37, 1.29, "#59703c");
    }
  }
}

export function songen(c: Campus) {
  c.place(-757, -337, 1.16);
  crown(c);
  c.solid(0, 0, 29, 29, 86);
  if (!c.scene.userData.recordLot) songenStairs(c);
  c.box(0, 2.07, 21.68, 76.69, 4.14, 13.61, "#a39986");
  for (let j = 0; j < 24; j++) {
    const h = 4.14 - j * 0.1725;
    c.box(0, h / 2, 28.66 + j * 0.332, 74.88, h, 0.352, "#b4a894");
    c.box(0, h - 0.024, 28.83 + j * 0.332, 74.92, 0.054, 0.066, "#d6cab8");
  }
  c.box(0, 0.01, 59.55, 66.77, 0.026, 19.75, "#b4a990");
  for (let j = -11; j <= 11; j++) c.box(j * 2.94, 0.026, 59.55, 0.029, 0.013, 19.75, "#8d877a");
  for (let j = 0; j < 7; j++) c.box(0, 0.026, 50.27 + j * 2.92, 66.77, 0.013, 0.021, "#8d877a");
  for (const s of [-1, 1]) {
    sideTower(c, s);
    gallery(c, s);
    lion(c, s);
  }
  portico(c);
  c.place();
}
