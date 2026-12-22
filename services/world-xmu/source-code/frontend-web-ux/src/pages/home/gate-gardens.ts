import type { Campus } from "./campus";
import { canopy, flowers } from "./plants";

export function seat(c: Campus, x: number, z: number, r: number) {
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
export function border(c: Campus, x: number, z: number, n: number, a: number) {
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
