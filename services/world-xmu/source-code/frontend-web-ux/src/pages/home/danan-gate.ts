import * as T from "three";
import { terrainHeight } from "./relief";
import { gateStone } from "./gate-stone";
import { flowers } from "./plants";
import { Campus, post, round } from "./campus";

export const cream = "#ede4cf";
const rose = "#d9c1b6",
  stone = "#baafa4",
  brass = "#ffca4c";

// The arch profiles have real openings. Fit a separate foot to each jamb
// so the original curvature and the entire clear span survive the grade.
export function jamb(c: Campus, x: number, w: number, d: number, color: string) {
  if (c.scene.userData.recordLot) return;
  const { lot, base } = c;
  c.lot = "";
  c.base = terrainHeight(c.ox, c.oz);
  c.support(x, -0.07, 0, w, 0.16, d, color);
  c.base = base;
  c.lot = lot;
}

function passage(c: Campus, x: number, r: number, shoulder: number, h: number, w: number) {
  // Recorded lots already contain the arch mesh. Keep its footings and
  // collision openings even when the GLB supplies the masonry.
  if (!c.lot || c.scene.userData.recordLot) {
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
  }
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
export function dananGate(c: Campus) {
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

export function lantern(c: Campus, top: number, size: number) {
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
