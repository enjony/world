import * as T from "three";
import { Campus, post, disk } from "./campus";
import { arcade, hipRoof, granite, sill } from "./living-kit";
import { flowers, canopy, leaf } from "./plants";

// One front on the original 156122784 footprint. The western and eastern
// classroom wings are linked by narrow bridges, inset from the arcade.
const ashlar = "#d7cbb6",
  tile = "#357461",
  timber = "#783525",
  shutter = "#973b30",
  shade = "#322b28";
const roundel = new T.CylinderGeometry(1, 1, 1, 28).rotateX(Math.PI / 2);

function shutters(c: Campus, x: number, y: number, z: number, w: number, h: number) {
  c.box(x, y, z, w + 0.22, h + 0.22, 0.21, shade);
  c.box(x, y - 0.21, z + 0.102, w, h - 0.42, 0.114, shutter);
  c.box(x, y, z + 0.19, 0.084, h, 0.071, sill);
  c.box(x, y + h / 2 - 0.42, z + 0.191, w, 0.096, 0.073, sill);
  for (const s of [-1, 1]) {
    c.box(x, y + s * (h / 2 + 0.11), z + 0.12, w + 0.53, 0.17, 0.32, sill);
    c.box(x + s * (w / 2 + 0.1), y, z + 0.12, 0.14, h + 0.2, 0.23, granite);
  }
  if (c.high)
    for (let j = 1; j <= 10; j++)
      c.box(x, y - h / 2 + (j * (h - 0.42)) / 11, z + 0.163, w, 0.044, 0.067, timber);
}

function palm(c: Campus, x: number, z: number, h: number) {
  c.add(post, x, h / 2, z, 0.177, h, 0.177, "#6d5542");
  for (let j = 0; j < 17; j++) {
    c.add(
      leaf,
      x,
      h,
      z,
      x > 49 ? 0.63 : 1.12,
      x > 49 ? 0.94 : 1.41,
      (x > 49 ? 0.42 : 0.77) + 0.09 * Math.cos(x + j),
      ["#72893d", "#49652b", "#8d9b48"][j % 3]!,
      x + j * 2.4,
      0,
      0.054 * j - 0.16,
    );
  }
}

// Recess the doors and upper gallery 2.4 m behind the granite piers.
// The museum uses the first bay east of the covered connecting bridge.
function arcadeWing(
  c: Campus,
  from: number,
  to: number,
  front: number,
  bays: number,
  depth: number,
) {
  const width = to - from,
    center = (from + to) / 2,
    pitch = width / bays;
  const back = front - depth;
  c.box(center, 5.08, (front + back) / 2 - 1.22, width, 10.16, depth - 2.44, ashlar);
  hipRoof(c, center, 10.28, (front + back) / 2, width + 1.65, depth + 2.15, 3.13, tile);
  for (const y of [0.13, 5.02, 10.08])
    c.box(center, y, front - 1.06, width, 0.25, 3.01, y > 9 ? timber : granite);
  c.box(center, 5.13, front - 0.19, width, 1.18, 0.65, ashlar);
  c.box(center, 9.82, front - 0.19, width, 0.5, 0.71, sill);
  for (let i = 0; i < bays; i++) {
    const x = from + pitch * (i + 0.5);
    arcade(c, x, 0.15, front, pitch, 4.68, ashlar, false, 0.88);
    c.box(x, 2.17, front - 2.42, 2.08, 4.07, 0.13, shade);
    c.box(x, 7.61, front - 2.42, 2.2, 3.18, 0.13, "#5c4334");
    c.add(post, x, 7.65, front - 0.14, 0.143, 4.16, 0.143, sill);
    for (const y of [5.78, 9.52]) c.add(disk, x, y, front - 0.14, 0.214, 0.19, 0.214, granite);
    for (const s of [-1, 1]) {
      c.box(x + s * 1.04, 1.95, front - 2.29, 0.13, 3.51, 0.34, shutter);
      c.box(x + 0.52 * s, 7.58, front - 2.31, 0.94, 2.93, 0.15, timber);
    }
    c.box(x, 3.47, front - 2.26, 2.15, 0.16, 0.29, timber);
    for (const y of [2.59, 7.43]) {
      c.box(x, y, back, 1.89, 2.77, 0.16, shutter);
      c.box(x, y - 1.39, back, 2.14, 0.16, 0.41, sill);
      c.box(x, y, back - 0.093, 0.092, 2.76, 0.11, ashlar);
    }
    if (Math.abs(x - 57.6) > 3.5) palm(c, x + 0.51, front + 3.02, 4.74 + 0.57 * Math.cos(x));
  }
  for (let k = 0; k <= bays; k++) {
    const x = from + k * pitch;
    c.box(x, 4.93, front - 0.41, 0.74, 9.77, 0.94, ashlar);
    c.box(x, 0.42, front - 0.39, 0.84, 0.74, 1.01, granite);
    c.box(x, 3.08, front - 0.39, 0.86, 0.17, 1.06, sill);
    c.box(x, 9.91, front + 0.23, 0.2, 0.34, 1.83, timber);
    if (c.high)
      for (let j = 1; j <= 22; j++)
        c.box(x, j * 0.431, front + 0.079, 0.73, 0.022, 0.041, "#b4a995");
  }
  for (const end of [from, to]) {
    c.box(end, 5, front - 1.47, 0.45, 10, 2.62, ashlar);
    for (let k = 0; k < 3; k++) {
      const z = front - 4.09 - k * 3.66;
      for (const y of [2.58, 7.36]) {
        c.box(end, y, z, 0.18, 2.77, 1.9, shutter);
        c.box(end, y - 1.43, z, 0.36, 0.19, 2.19, granite);
      }
    }
  }
}

function mainHall(c: Campus) {
  c.box(0, 7.51, -8.68, 21.4, 15.02, 11.6, ashlar);
  c.box(1.1, 6.09, -16.42, 22.07, 12.18, 4.24, ashlar);
  c.box(1.13, 6.23, -24.81, 14.09, 12.46, 13.52, ashlar);
  for (const s of [-1, 1]) {
    const x = 1.13 + s * 7.05;
    for (const y of [2.94, 8.54]) {
      for (const z of [-21.21, -24.93, -28.65]) {
        c.box(x, y, z, 0.17, 3.09, 2.42, shutter);
        c.box(x + 0.13 * s, y, z, 0.138, 3.09, 0.086, timber);
        c.box(x + 0.14 * s, y + 1.33, z, 0.14, 0.39, 2.37, shade);
        for (const k of [-1, 1]) c.box(x, y + k * 1.57, z, 0.38, 0.21, 2.75, sill);
      }
    }
    for (const y of [5.46, 11.42, 12.35]) c.box(x, y, -24.81, 0.47, 0.22, 14.01, granite);
    for (const z of [-19.42, -23.04, -26.76, -30.38]) c.box(x, 5.92, z, 0.32, 11.84, 0.47, granite);
    for (let j = 0; j < 23; j++)
      c.box(x + s * 0.03, 0.51 * j, -24.81, 0.051, 0.037, 13.47, "#a99d8c");
  }
  hipRoof(c, 1.13, 12.53, -24.26, 15.33, 16.52, 3.19, "#ab5535");
  c.box(0, 9.98, -1.6, 21.4, 10.03, 3.14, ashlar);
  for (const s of [-1, 1]) {
    c.box(8.66 * s, 2.58, -1.72, 4.09, 5.16, 3.37, ashlar);
    c.add(roundel, s * 9.13, 12.13, 0.044, 0.67, 0.67, 0.12, "#a59a8b");
    c.add(roundel, s * 9.13, 12.13, 0.122, 0.54, 0.54, 0.13, "#342e2b");
    for (let j = 0; j < 31; j++)
      c.box(8.72 * s, 0.43 * j + 0.42, 0.015, 3.78, 0.024, 0.1, "#b8ab93");
  }
  for (const x of [-4.51, 0, 4.51]) {
    arcade(c, x, 0, 0.16, 4.45, 5.21, ashlar, false, 0.93);
    c.box(x, 2.28, -2.81, 4.46, 4.56, 0.174, "#282423");
    c.box(x, 5.09, 0.23, 0.42, 0.57, 0.44, granite);
    shutters(c, x, 7.54, 0.015, 2.08, 2.92);
    shutters(c, x, 12.64, 0.02, 3.57, 2.35);
  }
  for (const x of [-6.765, -2.255, 2.255, 6.765]) {
    c.box(x, 5.13, -0.81, 0.92, 10.26, 2.14, ashlar);
    c.box(x, 0.512, 0.27, 1.03, 1.02, 0.59, granite);
    c.box(x, 5.41, 0.39, 0.47, 8.95, 0.27, sill);
    c.box(x, 9.75, 0.34, 1.22, 0.37, 0.84, granite);
  }
  for (const [y, w] of [
    [9.96, 14.91],
    [10.43, 21.94],
    [10.68, 22.04],
    [14.38, 21.87],
  ] as const)
    c.box(0, y, 0.18, w, 0.26, 0.86, sill);
  for (let j = -14; j <= 14; j++) c.box(0.48 * j, 10.16, 0.42, 0.178, 0.25, 0.27, granite);
  for (const s of [-1, 1]) {
    palm(c, s * 9.87, 3.18, 4.36);
    palm(c, s * 13.03, 4.18, 4.97);
    palm(c, s * 7.68, 3.42, 3.86);
  }
  // Curved tile ends, crown finials, ceramic ridge and rafters.
  for (const [y, w, front, crest] of [
    [14.87, 24.23, 1.52, 18.36],
    [17.23, 17.11, 0.355, 20.81],
  ] as const) {
    const n = Math.floor(w / 0.22);
    for (let j = -n; j <= n; j += 2) {
      const x = (w * 0.5 * j) / n;
      const up = (crest - y) * 0.35 * (Math.abs(j) / n) ** 6;
      c.add(roundel, x, y + up + 0.21, front - 0.09, 0.074, 0.077, 0.71, "#568275", 0, 0, 0.42);
      c.add(roundel, x, y + up + 0.086, front + 0.26, 0.072, 0.074, 0.048, "#c7a558");
      if (j % 3 === 0) c.box(x, y + up - 0.235, front - 0.3, 0.131, 0.19, 0.71, "#81352b");
    }
    for (const side of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const t = j / 5;
        c.add(
          post,
          side * w * (0.21 + 0.147 * t),
          crest + 0.39 + 0.54 * t ** 3,
          -7.4,
          0.11,
          0.54 + 0.91 * t ** 4,
          0.11,
          "#958775",
          0,
          -side * (0.17 + t * 0.18),
        );
      }
    }
  }
  c.box(0, 15.53, -7.31, 15.19, 3.28, 12.29, timber);
  hipRoof(c, 0, 14.87, -7.39, 24.23, 17.82, 3.49, tile);
  hipRoof(c, 0, 17.23, -7.41, 17.11, 15.53, 3.58, "#536f61");
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const z = -2.28 - j * 3.28;
      c.box(side * 10.72, 12.39, z, 0.22, 2.66, 2.18, shutter);
      c.box(side * 10.72, 10.74, z, 0.51, 0.28, 3.42, granite);
    }
    for (let j = 0; j < 11; j++) {
      c.box(side * 7.46, 17.21 + j * 0.27, -7.41, 0.23, 0.29, 13.78 - 1.23 * j, shutter);
    }
  }
}

// The founder stands with a cane in his right hand, a hat in his left hand.
// Model and plinth share a local origin in the middle of the flower bed.
function founder(c: Campus) {
  const p = c.project(0, 21.4);
  c.place(p.x, p.z, -0.437);
  c.solid(0, 0, 2.34, 2.35, 6.73);
  // Follow the clipped hedge. Keep its low edge separate from the tall plinth
  // so a camera or a flyer can pass above the planting.
  const ring = (radius: number) =>
    Array.from({ length: 36 }, (_, i): [number, number] => {
      const a = (i * Math.PI) / 18;
      return [p.x + radius * Math.cos(a), p.z + radius * Math.sin(a)];
    });
  const hedge = 4.35;
  c.game.obstacles.push({ ...p, w: 2 * hedge, d: 2 * hedge, height: 0.82, outline: ring(hedge) });
  // Include the reach of a parked car's front and rear collision discs.
  c.game.areas.push({
    name: "陈嘉庚雕像",
    en: "Tan Kah Kee Statue",
    outline: ring(hedge + 2.35),
    rebuilt: true,
  });
  c.add(disk, 0, 0.12, 0, 4.9, 0.24, 4.88, "#8e887e");
  c.add(disk, 0, 0.266, 0, 4.7, 0.24, 4.7, "#425430");
  // The four-sided inscribed base and bronze share a separate Blender model.
  // A dark clipped border surrounds the scarlet planting at the bronze.
  for (let j = 0; j < 410; j++) {
    const a = j * 2.39996,
      r = Math.sqrt(1.64 ** 2 + ((4.19 ** 2 - 1.64 ** 2) * j) / 410);
    const x = r * Math.cos(a),
      z = r * Math.sin(a);
    const h = 0.82 - 0.16 * Math.max(0, r - 3.55) + 0.012 * Math.sin(32 * a);
    c.add(canopy, x, h * 0.65, z, 0.94, 0.78 * h, 1, j % 3 ? "#476639" : "#50773e", a * 3.4);
    if (r < 2.91)
      c.add(
        flowers,
        x,
        h + 0.067,
        z,
        0.84,
        0.44,
        1,
        j % 3 ? "#ed5631" : "#f18352",
        a * 3,
        0.17,
        0.38,
      );
  }
}

function museum(c: Campus) {
  const x = 57.72;
  c.box(x, 5.29, 0.146, 5.63, 1.44, 0.32, "#292a27");
  c.sign("鲁 迅 纪 念 馆", x, 5.29, 0.317, 5.62, 1.43, "#292a27", "#ddc286");
  palm(c, 53.68, 2.49, 4.23);
  for (const s of [-1, 1]) {
    c.sign(
      s < 0 ? "集美楼" : "鲁迅纪念馆",
      x + 2.05 * s,
      2.45,
      -0.068,
      0.73,
      0.42,
      "#d6dad1",
      "#29465a",
    );
    c.box(x + 2.05 * s, 2.19, -0.109, 0.72, 0.107, 0.093, "#368793");
  }
  c.box(x, 0.032, 4.61, 3.79, 0.067, 10.13, "#bdb4a0");
}

export function historic(c: Campus) {
  c.place(-977, -250, -0.437);
  mainHall(c);
  arcadeWing(c, -38.1, -10.7, -1.54, 7, 12.57);
  arcadeWing(c, 10.7, 37.98, -0.92, 7, 13.15);
  arcadeWing(c, -106.31, -52.89, -1.64, 13, 13.16);
  arcadeWing(c, 55.67, 108.8, -0.26, 13, 13.34);
  for (const [x, w] of [
    [-45.45, 14.98],
    [46.82, 17.72],
  ] as const) {
    c.box(x, 2.54, -6.61, w, 5.08, 4.06, ashlar);
    hipRoof(c, x, 5.13, -6.61, w + 0.32, 5.25, 1.48, tile);
    for (let j = -1; j <= 1; j++) c.box(x + j * 4.06, 2.14, -4.51, 2.93, 3.87, 0.21, shade);
  }
  museum(c);
  c.box(0, 0.018, 14.26, 24, 0.05, 28.63, "#c4bca9");
  c.box(0, 0.013, 5.85, 214, 0.035, 5.12, "#aea99c");
  founder(c);
  c.place();
}
