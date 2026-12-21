import * as T from "three";
import { terrainHeight } from "./relief";
import { gateStone } from "./gate-stone";
import { canopy, flowers } from "./plants";
import { Campus, post, round } from "./campus";
const cream = "#ede4cf",
  rose = "#d9c1b6",
  stone = "#baafa4",
  brass = "#ffca4c";

// The arch profiles have real openings. Fit a separate foot to each jamb
// so the original curvature and the entire clear span survive the grade.
function jamb(c: Campus, x: number, w: number, d: number, color: string) {
  if (c.scene.userData.recordLot) return;
  const { lot, base } = c;
  c.lot = "";
  c.base = terrainHeight(c.ox, c.oz);
  c.support(x, -0.07, 0, w, 0.16, d, color);
  c.base = base;
  c.lot = lot;
}

function passage(c: Campus, x: number, r: number, shoulder: number, h: number, w: number) {
  const g = new T.Shape();
  g.moveTo(-w / 2, 0);
  g.lineTo(-r, 0);
  g.lineTo(-r, shoulder);
  g.absarc(0, shoulder, r, Math.PI, 0, true);
  g.lineTo(r, 0);
  g.lineTo(w / 2, 0);
  g.lineTo(w / 2, h);
  g.lineTo(-w / 2, h);
  g.closePath();
  const geometry = new T.ExtrudeGeometry(g, {
    depth: 1.58,
    bevelEnabled: false,
    curveSegments: 16,
  }).translate(0, 0, -0.79);
  c.add(geometry, x, 0, 0, 1, 1, 1, rose);
  for (const side of [-1, 1]) {
    const pier = (w / 2 - r) / 2;
    jamb(c, x + side * (r + pier), 2 * pier, 1.58, rose);
    c.solid(x + side * (r + pier), 0, 2 * pier, 2, h);
    for (const dir of [-1, 1]) {
      c.box(x + side * (r + 0.13), shoulder / 2, dir * 0.8, 0.26, shoulder, 0.18, cream);
      if (side > 0)
        for (let j = 0; j < 3; j++)
          c.box(
            x,
            h - 0.08 + j * 0.15,
            dir * 0.81,
            w + 0.17 + j * 0.17,
            0.136,
            0.39 + j * 0.14,
            j === 1 ? stone : cream,
          );
    }
  }
  frame(c, x, r, shoulder);
}
function frame(c: Campus, x: number, r: number, shoulder: number) {
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 32; i++) {
      const a = ((i + 0.5) * Math.PI) / 32;
      c.box(
        x + Math.cos(a) * (r + 0.135),
        shoulder + Math.sin(a) * (r + 0.135),
        dir * 0.816,
        (r + 0.14) * 0.102,
        0.27,
        0.2,
        i % 2 ? cream : "#d3c5b5",
        0,
        a - Math.PI / 2,
      );
    }
    c.box(x, shoulder + r + 0.15, dir * 0.875, 0.38, 0.52, 0.31, stone);
  }
}
function pediment(c: Campus, dir: number) {
  for (const [w, y, h] of [
    [10.9, 9.88, 0.59],
    [9.31, 10.77, 1.24],
    [6.36, 11.95, 1.23],
    [4.44, 12.65, 0.98],
  ] as const) {
    if (dir > 0) c.box(0, y, 0, w, h, 1.64, rose);
    for (const s of [-1, 1]) {
      c.box((s * w) / 2, y, dir * 0.78, 0.19, h, 0.21, cream);
      if (w > 4.5) c.box(s * (w / 2 - 0.69), y + h / 2, dir * 0.8, 1.77, 0.15, 0.32, cream);
    }
  }
  for (const s of [-1, 1]) {
    if (dir > 0)
      for (let j = 0; j < 3; j++)
        c.box(
          s * 1.16,
          13.2 + j * 0.145,
          0,
          2.53 + j * 0.18,
          0.146,
          1.96 + j * 0.2,
          j === 1 ? stone : cream,
          0,
          -s * 0.34,
        );
    for (let j = 0; j < 4; j++)
      c.box(s * (3.6 + j * 0.31), 10.94, dir * 0.84, 0.16, 0.7, 0.13, stone);
  }
  c.box(0, 11.1, dir * 0.843, 6.16, 1.6, 0.14, "#b09f91");
  if (dir > 0)
    c.sign(
      "厦 门 大 学",
      0,
      11.13,
      dir * 1.005,
      4.77,
      1.01,
      "#00000000",
      brass,
      dir > 0 ? 0 : Math.PI,
    );
}
function columns(c: Campus) {
  for (const s of [-1, 1]) {
    for (const d of [-1, 1]) {
      for (const offset of [4.38, 5.58]) {
        const x = s * offset;
        c.add(post, x, 4.63, d * 0.98, 0.486, 8.16, 0.486, cream);
        for (const [y, w] of [
          [0.5, 1.06],
          [1, 0.22],
          [8.59, 0.18],
          [8.86, 0.29],
          [9.05, 0.17],
        ] as const)
          c.box(x, y, d * 0.99, 1.175, w, 1.16, y < 1 ? "#927565" : cream);
      }
      c.add(post, s * 10.49, 3.95, d * 0.74, 0.331, 7.83, 0.331, cream);
      c.box(s * 10.49, 0.5, d * 0.74, 0.846, 1, 0.85, stone);
    }
    c.box(s * 19, 0.64, 0, 16, 1.28, 0.45, rose);
    for (let j = 0; j < 38; j++) c.box(s * (11 + j * 0.42), 1.75, 0, 0.061, 1.22, 0.061, "#303f3f");
    c.solid(s * 19, 0, 16, 0.5, 1.75);
  }
}
export function entrances(c: Campus, onlyDanan = false) {
  gateStone(
    c,
    (c) => {
      passage(c, 0, 3.88, 4.45, 9.24, 12.34);
      for (const s of [-1, 1]) {
        passage(c, s * 8.56, 1.905, 4.06, 7.87, 4.78);
        pediment(c, s);
      }
      columns(c);
      // The entablature projects past the arch and finishes with a double drip.
      for (const d of [-1, 1]) {
        for (const [h, w] of [
          [8.99, 12.9],
          [9.47, 13.4],
          [9.72, 12.68],
        ] as const)
          c.box(0, h, d * 1.1, w, 0.16, 0.85, h === 9.47 ? stone : cream);
        for (const side of [-1, 1]) {
          for (const y of [7.69, 7.97, 8.14])
            c.box(side * 8.65, y, d * 0.78, 5.21, 0.19, 0.94, y === 7.97 ? stone : cream);
          for (let j = 0; j < 4; j++)
            c.box(side * (3.49 + j * 0.39), 11.02, d * 1.01, 0.27, 0.88, 0.21, stone);
          for (const [h, w] of [
            [10.12, 11.01],
            [11.58, 9.11],
            [12.27, 6.93],
          ] as const)
            c.box(side * (w - 1.43) * 0.5, h, d * 0.96, 1.73, 0.105, 0.39, cream);
        }
        c.box(0, 11.09, d * 0.952, 6.15, 1.43, 0.054, "#ab9280");
      }
      lantern(c, 8.28, 0.44);
    },
    -745.8,
    -510,
    -1.972,
    0,
  );
  c.place(-745.8, -510, -1.972);
  floweringTrees(c);
  for (const s of [-1, 1]) {
    for (const z of [2.1, 5.7, 9.3]) flowerBed(c, s * 8.46, z);
    gateRail(c, s);
  }
  if (onlyDanan) {
    c.place();
    return;
  }
  c.lot = "群贤校门";
  gateStone(c, westernGate, -1160.8, -308.2, -2.026, 1);
  c.place(-1160.8, -308.2, -2.026);
  for (const s of [-1, 1]) porters(c, s);
  c.lot = "白城校门";
  gateStone(c, baichengGate, -283.3, 155, 0.113, 2);
  c.place();
}
function westernGate(c: Campus) {
  const granite = "#dbc6ab";
  // Pale stone plaza and the darker, winged granite lintel in the October 2026 view.
  c.box(0, 0.014, 12, 32, 0.019, 32, "#cdc5b4");
  for (let j = -14; j <= 14; j++) {
    c.box(j, 0.025, 12, 0.014, 0.003, 32, "#806f64");
    c.box(0, 0.025, j + 12, 30, 0.003, 0.014, "#806f64");
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const start = side * (7.6 + j * 1.14),
        y = 7.12 + j * 0.142;
      c.box(start, y, j * 0.17, 1.17, 2.54 + j * 0.27, 3.4, granite, -side * 0.15);
      c.box(start, y + 1.33 + j * 0.132, j * 0.17, 1.22, 0.13, 3.5, "#544644", -side * 0.15);
    }
    c.box(side * 7.61, 3.1, 0, 3.61, 6.2, 3.42, granite);
    c.solid(side * 7.61, 0, 3.61, 3.42, 7);
    c.box(side * 13, 2.16, 1.03, 1.04, 4.34, 3.35, granite);
    c.solid(side * 13, 1.03, 1.04, 3.35, 5);
    c.box(10.96 * side, 4.1, 0.48, 4.3, 0.54, 3.64, granite, -side * 0.15);
    c.box(10.96 * side, 4.42, 0.48, 4.3, 0.13, 3.86, "#eee4d3", -side * 0.15);
    c.box(13 * side, 5.61, 1.03, 1.04, 3.62, 3.35, granite);
    // Routed relief follows the splay at the ends of the beam.
    for (let j = 0; j < 11; j++) {
      const x = 3.6 + j * 0.87,
        z = 1.737 + Math.max(x - 7.08, 0) * 0.151;
      const y = 6.54 + Math.max(x - 6, 0) * 0.23;
      c.box(side * x, y, z, 0.93, 0.067, 0.21, "#86786a", -side * 0.15, j > 2 ? side * 0.23 : 0);
      if (j % 3 === 0)
        c.box(side * x, y + 0.63, z, 0.069, 1.23, 0.22, "#998774", -side * 0.15, side * 0.38);
    }
    c.box(10.8 * side, 3.8, 2.42, 3.11, 0.15, 0.97, "#655950", -side * 0.15);
    for (let j = 0; j < 5; j++) {
      c.box(side * (5.16 - j * 1.07), 5.83, 0.45, 0.41, 0.08, 0.38, "#fff6c9");
      c.add(post, side * (3.91 + j * 0.47), 0.63, 3.3, 0.046, 1.24, 0.046, "#7d817c");
    }
    for (let j = 0; j < 10; j++) {
      const x = side * (5.73 - j * 0.13);
      c.add(post, x, 1.07, 0.43, 0.036, 2.14, 0.036, "#364148");
      c.box(x, 1.43, 0.51, 0.036, 1.52, 0.041, "#dbdbce", 0, 0.16);
      c.box(x, 1.43, 0.51, 0.036, 1.52, 0.041, "#bfb9af", 0, -0.16);
    }
    for (let j = 0; j < 5; j++) {
      c.box(side * 7.58, 0.54 + j * 1.19, 1.72, 3.62, 0.038, 0.04, "#54443d");
      c.box(side * (7.16 + (j % 2)), 1.14 + j * 1.19, 1.72, 0.04, 1.18, 0.04, "#54443d");
    }
    for (let j = 0; j < 8; j++)
      c.box(side * (6.6 + j * 0.38), 0.56, 2.34, 0.066, 1.12, 0.077, "#bcb2a4");
  }
  c.box(0, 7.12, 0, 14.14, 2.54, 3.4, granite);
  c.box(0, 8.48, 0, 14.22, 0.15, 3.5, "#544644");
  c.box(0, 4.91, -1.51, 12.74, 0.38, 1.4, "#d2c6b2");
  c.box(0, 5.56, 0, 11.62, 0.72, 2.83, "#d8c7ab");
  c.box(0, 5.49, 1.5, 11.62, 0.12, 0.29, "#a29585");
  for (let j = -3; j <= 3; j++) c.box(j * 1.51, 5.17, 0.8, 0.39, 0.058, 0.34, "#fff9e1");
  c.box(0, 5.04, -1.48, 11.3, 0.49, 0.84, "#726055");
  c.sign("厦 门 大 学", 0, 6.98, 1.767, 5.39, 1.23, "transparent", "#63452d");
  c.sign("厦 门 大 学", -0.039, 7.04, 1.785, 5.39, 1.23, "transparent", "#f0d176");
  c.place();
}

function porters(c: Campus, s: number) {
  c.box(11 * s, 2.91, 5.32, 3.34, 0.21, 11.2, "#ba2632", 0, -s * 0.11);
  for (let j = 1; j <= 5; j++) {
    const x = 9.63 * s,
      z = j * 2;
    c.add(post, x, 1.46, z, 0.044, 2.92, 0.044, "#eee2c9");
    c.box(x, 2.32, z - 0.5, 0.043, 1.38, 0.04, cream, 0, 0, 0.81);
    c.box(x, 2.32, z - 0.5, 0.043, 1.38, 0.04, cream, 0, 0, -0.81);
  }
  for (let i = 0; i < 12; i++) {
    const x = s * (9.14 + Math.sin(i * 1.7) * 0.38),
      z = 12.4 + i * 0.38;
    c.add(post, x, 0.24, z, 0.32, 0.51, 0.32, "#a84828");
    for (let j = 0; j < 3; j++) c.add(flowers, x, 0.86, z, 1.28, 1.13, 1, "#ffebdf", j * 1.05 + i);
  }
  for (let j = 0; j < 3; j++) {
    const x = s * (10.37 + j * 0.97),
      z = 12.5 + j * 1.56;
    c.add(post, x, 2.45, z, 0.16, 4.91, 0.16, "#5b4636");
    for (let k = 0; k < 13; k++) {
      const px = x + Math.cos(k * 2.4) * (1.42 - k * 0.084),
        pz = z + Math.sin(k * 2.4);
      for (let i = 0; i < 3; i++)
        c.add(
          canopy,
          px,
          2.27 + k * 0.342,
          pz,
          3.35,
          2.48,
          1,
          k % 2 ? "#6d885f" : "#849c65",
          i * 1.05 + k,
          0.14,
          0.46,
        );
    }
  }
}

function baichengGate(c: Campus) {
  const stone = "#f8f3ed";
  const arch = new T.Shape();
  arch.moveTo(-6.3, 0);
  arch.lineTo(-3.71, 0);
  arch.lineTo(-3.71, 10.24);
  arch.quadraticCurveTo(0, 12.65, 3.71, 10.24);
  arch.lineTo(3.71, 0);
  arch.lineTo(6.3, 0);
  arch.lineTo(6.3, 15.06);
  arch.lineTo(-6.3, 15.06);
  arch.closePath();
  const upright = new T.ExtrudeGeometry(arch, { depth: 4, bevelEnabled: false }).translate(
    0,
    0,
    -2,
  );
  c.add(upright, 0, 0, 0, 1, 1, 1, stone);
  for (let k = 0; k < 3; k++) {
    c.box(0, 15.22 + k * 0.72, 0, 12.58 - k * 1.88, 0.75, 4.01, stone);
    c.box(0, 15.62 + k * 0.72, 0, 12.77 - k * 1.88, 0.113, 4.29, "#faf1e4");
  }
  for (const s of [-1, 1]) {
    jamb(c, 5.005 * s, 2.59, 4, stone);
    c.solid(5 * s, 0, 2.61, 4, 16);
    for (let k = 0; k < 15; k++) c.box(5 * s, k * 0.72, 2.013, 2.61, 0.026, 0.023, "#706556");
    for (let k = 0; k < 6; k++)
      c.add(round, s * 3.69, 2.67, -1.72 + 0.676 * k, 0.224, 0.294, 0.235, "#b5201a");
    c.box(s * 11.23, 2.81, 0, 10, 5.66, 3.94, stone);
    c.box(s * 11.23, 5.69, 0, 10.24, 0.18, 4.31, "#fff4e3");
    c.solid(s * 11.23, 0, 10, 4, 6);
    for (let k = 0; k < 7; k++)
      c.box(s * (7.46 + k * 1.27), 1.63, 2.1, 1.07, 3.25, 0.32, "#37535e");
  }
  for (const side of [-1, 1]) {
    for (const d of [-1, 1]) {
      c.box(5 * side, 5.08, d * 1.93, 2.85, 0.3, 0.62, "#e9dfcb");
      c.box(14.3 * side, 3.22, d * 2.25, 2.07, 6.45, 0.93, stone);
      c.box(14.3 * side, 6.49, d * 2.27, 2.34, 0.23, 1.25, "#fffbef");
      c.box(14.3 * side, 6.09, d * 2.3, 1.98, 0.15, 0.91, "#998673");
      c.box(14.32 * side, 3.39, d * 2.73, 1.42, 4.92, 0.124, "#c3b9ad");
    }
    c.add(post, 0, 14.77, side * 2.04, 0.13, 0.95, 0.13, "#554942");
    c.sign(
      "厦 门 大 学",
      0,
      12.64,
      side * 2.046,
      4.41,
      0.86,
      "transparent",
      "#63513b",
      side === 1 ? 0 : Math.PI,
    );
  }
  lantern(c, 11.39, 0.95);
  for (let j = -6; j <= 6; j++) {
    const x = j * 0.58,
      y = 11.47 - 0.087 * x * x;
    for (const d of [-1, 1])
      c.box(x, y + 0.24, d * 2.041, 0.568, 0.49, 0.134, "#ebdfce", 0, -Math.atan(0.174 * x));
  }
  c.place();
}
function floweringTrees(c: Campus) {
  for (const s of [-1, 1])
    for (const z of [4, -4, 11, -12]) {
      const x = s * (15.2 + c.rnd() * 2);
      c.tree(x, z, false, 1.66);
      for (let j = 0; j < 11; j++) {
        const px = x + c.rnd() * 8 - 4,
          y = 7 + c.rnd() * 4,
          pz = z + c.rnd() * 8 - 4;
        c.add(flowers, px, y, pz, 1.26, 0.94, 1, "#ffa064", j);
      }
    }
}
function flowerBed(c: Campus, x: number, z: number) {
  c.box(x, 0.16, z, 5.97, 0.32, 1.41, "#887164");
  c.box(x, 0.327, z, 6.07, 0.083, 1.52, "#d8cebf");
  c.box(x, 0.377, z, 5.88, 0.04, 1.37, "#382d22");
  for (let i = 0; i < 21; i++) {
    const px = x + i * 0.27 - 2.7;
    for (let j = 0; j < 3; j++) {
      const pz = z + (j - 1) * 0.43;
      c.add(
        flowers,
        px,
        0.63 + 0.11 * Math.sin(i + z) + 0.134 * (j % 2),
        pz,
        1.04,
        1.08,
        1,
        i % 3 ? "#ffcfbf" : "#fff2db",
        i * 0.5 + j * 0.89,
        0.14,
        0.22,
      );
    }
  }
}
function gateRail(c: Campus, s: number) {
  for (let i = 0; i < 11; i++) {
    const x = (3.24 + i * 0.123) * s;
    c.add(post, x, 0.81, 1.54, 0.037, 1.47, 0.037, "#485052");
    c.add(round, x, 1.57, 1.54, 0.061, 0.073, 0.061, "#dfd5ba");
    for (const d of [-1, 1]) c.box(x, 0.82, 1.59, 0.047, 1.24, 0.038, "#bec4c6", 0, d * 0.28);
  }
  for (const y of [0.2, 1.48]) c.box(s * 3.84, y, 1.54, 1.32, 0.063, 0.07, "#484842");
  c.add(post, 3.16 * s, 0.87, 1.6, 0.11, 1.71, 0.11, "#534849");
  for (const y of [0.32, 0.86, 1.44]) c.add(post, 3.16 * s, y, 1.6, 0.113, 0.071, 0.113, "#eadbbb");
}

function lantern(c: Campus, top: number, size: number) {
  c.add(post, 0, top - size * 0.35, 0, 0.034, size * 0.74, 0.034, "#343b3c");
  c.box(0, top - size * 1.26, 0, size * 0.71, size * 1.16, size * 0.71, "#ecdca9");
  for (const y of [0.65, 1.82])
    c.box(0, top - y * size, 0, size * 0.85, size * 0.096, size * 0.85, "#333633");
  for (const s of [-1, 1])
    for (const z of [-1, 1])
      c.box(
        s * size * 0.349,
        top - 1.26 * size,
        z * size * 0.349,
        size * 0.056,
        size * 1.18,
        size * 0.056,
        "#283634",
      );
}
