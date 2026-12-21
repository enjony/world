import { livingDistrict } from "./living";
import { Campus, disk, post, ridge, round } from "./campus";
import { canopy, flowers } from "./plants";

function seat(c: Campus, x: number, z: number, r: number) {
  for (const side of [-1, 1]) {
    const a = x + side * 0.85 * Math.cos(r),
      b = z - side * 0.85 * Math.sin(r);
    c.box(a, 0.22, b, 0.081, 0.44, 0.57, "#333b3e", r);
    c.box(a + 0.21 * Math.sin(r), 0.58, b + 0.21 * Math.cos(r), 0.07, 0.68, 0.075, "#393e3f", r);
  }
  for (let i = -2; i < 3; i++) {
    c.box(
      x + 0.096 * i * Math.sin(r),
      0.46,
      z + 0.096 * i * Math.cos(r),
      2.13,
      0.07,
      0.082,
      "#945635",
      r,
    );
    if (i >= 0)
      c.box(
        x + 0.22 * Math.sin(r),
        0.64 + i * 0.12,
        z + 0.22 * Math.cos(r),
        2.13,
        0.11,
        0.053,
        "#884c2e",
        r,
      );
  }
}
export function square(c: Campus) {
  // Student plaza at OSM node 3196515465. The roundabout is 317 m west.
  c.place(-493.5, -98.7, 0.18);
  c.add(disk, 0, 0.016, 0, 13.25, 0.022, 10.17, "#a39d97");
  for (let j = 6; j > 0; j--) {
    const r = j * 1.47;
    c.add(disk, 0, 0.027 + j * -0.002, 0, r, 0.018, r, "#827970");
    c.add(disk, 0, 0.028 + j * -0.002, 0, r - 0.106, 0.018, r - 0.106, "#bcb4af");
  }
  for (let i = -2; i <= 2; i++) seat(c, i * 3.68, 7.22 + 0.32 * Math.cos(i), 0);
  // Stone, pebbles and campus notice boards occupy the plaza edge.
  c.place(-484.6, -100.8, -1.49);
  c.add(disk, 0, 0.056, 0, 3.13, 0.12, 2.12, "#968b7a");
  c.add(ridge, 0, 0.72, 0, 1.82, 1.11, 0.92, "#978f83");
  c.solid(0, 0, 3.42, 1.68, 1.83);
  c.sign("三家村学生广场", 0, 1.01, 0.95, 2.73, 0.45, "#00000000", "#971f1b");
  for (let i = 0; i < 78; i++) {
    const angle = i * 2.4,
      r = 1.76 + 0.95 * Math.abs(Math.sin(i * 4));
    c.add(
      round,
      r * Math.sin(angle),
      0.14,
      r * 0.63 * Math.cos(angle),
      0.21,
      0.13,
      0.15,
      i % 2 ? "#b8ae9d" : "#73675c",
      angle,
    );
  }
  c.place(-493.5, -98.7, 0.18);
  // The north footpath passes between the two sets of boards.
  for (const k of [-4, -3, -2, -1, 0, 3, 4]) {
    const a = k * 0.18,
      z = -9.6 * Math.cos(a),
      x = 9.6 * Math.sin(a);
    c.box(x, 1.45, z, 1.64, 2.81, 0.32, "#af725c", -a);
    c.solid(x, z, 1.57, 0.44, 2.93);
    c.box(x, 1.45, z + 0.17, 1.51, 1.49, 0.18, "#6b6e6c", -a);
    for (const side of [-1, 1]) {
      c.box(
        x + 0.34 * side * Math.cos(a),
        1.45,
        z + 0.31 + 0.34 * side * Math.sin(a),
        0.62,
        1.25,
        0.04,
        "#e5e2d8",
        -a,
      );
      const margin = 0.34 * side;
      for (let i = 0; i < 6; i++) {
        c.box(
          x + margin * Math.cos(a) - 0.06 * Math.sin(a),
          1.91 - 0.158 * i,
          z + 0.31 + margin * Math.sin(a) + 0.06 * Math.cos(a),
          i === 0 ? 0.47 : 0.42,
          i === 0 ? 0.067 : 0.022,
          0.018,
          i === 0 ? "#ae5951" : "#959388",
          -a,
        );
      }
    }
    c.box(x, 2.42, z + 0.26, 1.66, 0.1, 0.73, "#74888a", -a);
    c.box(x, 2.89, z, 1.89, 0.12, 0.47, "#dad0bc", -a);
  }
  c.place();
}
function border(c: Campus, x: number, z: number, n: number, a: number) {
  for (let i = 0; i < n; i++) {
    const u = x + i * 0.83 * Math.cos(a),
      v = z - i * 0.83 * Math.sin(a);
    for (let j = 0; j < 2; j++)
      c.add(
        canopy,
        u,
        0.45,
        v,
        2.63,
        1.52,
        1,
        i % 4 ? "#6a813d" : "#8a9a4f",
        a + j * 1.53,
        0.06,
        0.21,
      );
    if (i % 6 === 1) c.add(flowers, u, 0.83, v, 1.33, 0.73, 1, "#e88c9d", a);
  }
}
export function gateGardens(c: Campus) {
  c.place(-745.8, -510, -1.972);
  for (const s of [-1, 1]) {
    border(c, s * 12.2, 1.8, 18, s > 0 ? 0 : Math.PI);
    border(c, s * 6.63, -5, 38, Math.PI / 2);
    border(c, s * 6.76, 11.8, 14, -Math.PI / 2);
    for (const z of [-9, -33, 16.8]) {
      c.lamp(s * 6, z, -s);
      seat(c, s * 7.81, z - 2, Math.PI * 0.5);
    }
    c.box(s * 5.29, 0.067, 16.7, 0.17, 0.157, 13.9, "#c3b7a9");
    for (let j = 0; j < 14; j++) {
      const x = s * (5.57 + j * 0.4);
      c.box(x, 0.036, 14.25, 0.392, 0.092, 10.56, j % 4 ? "#b2a79b" : "#aba099");
    }
  }
  c.place();
}
function teachingGardens(c: Campus) {
  gateGardens(c);
  c.place(-977, -250, -0.437);
  for (const s of [-1, 1]) {
    border(c, s * 6.3, 16.4, 29, s > 0 ? 0 : Math.PI);
    seat(c, s * 10.4, 18.43, Math.PI);
  }
  c.place();
}
function templeGarden(c: Campus) {
  c.place(-853, -703, -0.37);
  for (const s of [-1, 1]) {
    border(c, s * 19.78, 9.45, 26, -Math.PI / 2);
    for (let j = 0; j < 15; j++) {
      const x = s * (4.67 + j * 1.57);
      c.add(post, x, 0.59, 17, 0.128, 1.18, 0.128, "#d2c7b7");
      c.add(post, x, 1.14, 17, 0.177, 0.18, 0.177, "#d8caba");
      c.box(x, 0.887, 17, 1.66, 0.112, 0.18, "#d2c9b7");
      c.box(x, 0.374, 17, 1.66, 0.215, 0.21, "#aea495");
    }
  }
  for (let j = 0; j < 5; j++)
    c.box(0, 0.052 + j * 0.082, 10.52 - j * 0.5, 34 - j * 0.5, 0.108 + j * 0.164, 0.57, "#a49989");
  c.place();
}
export function districts(c: Campus) {
  teachingGardens(c);
  templeGarden(c);
  square(c);
  livingDistrict(c);
  c.place(-1160.8, -308.2, -2.026);
  for (const s of [-1, 1]) {
    border(c, s * 7.9, 14.6, 10, s > 0 ? 0 : Math.PI);
    for (let j = 0; j < 3; j++) {
      const x = s * (6.42 + j * 0.79);
      c.box(x, 1.03, 2.49, 0.646, 1.98, 0.93, "#343b3f");
      c.box(x, 1.29, 2.98, 0.463, 0.68, 0.094, "#8c9294");
      c.box(x, 1.46, 3.03, 0.264, 0.072, 0.046, "#539b57");
    }
  }
  c.place(-283.3, 155, 0.113);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 8; j++)
      c.box(s * (6.88 + j * 1.215), 2.52, 2.13, 0.087, 4.87, 0.26, "#ede9de");
    for (let j = 0; j < 5; j++) c.box(5 * s, 2.78 + j * 2.18, 2.029, 0.044, 2.16, 0.033, "#9c8c7e");
    c.box(s * 4.22, 1.26, 2.64, 0.71, 2.52, 1.02, "#983523");
    c.box(s * 4.22, 1.46, 3.16, 0.48, 0.52, 0.07, "#2d3c42");
    border(c, s * 6.12, 4.06, 12, s > 0 ? 0 : Math.PI);
  }
  c.place();
}
