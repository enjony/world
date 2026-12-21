import { type Campus, disk, post, round } from "./campus";
import { canopy } from "./plants";
import { branch, hedge, palm, shadeTree } from "./postcard-garden";
import { Paving } from "./postcard-paving";

// Along OSM 151338226 the existing roadside trees are 14 m apart.
// Insert royal palms halfway between them, keeping the statue's approach open.
function avenue(c: Campus, p: Paving) {
  const middle = (x: number) => 30.895 + 0.04004 * x;
  const courses = c.high ? 10 : 6;
  const width = 10 / courses;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = (side < 0 ? -18.56 : 23.42) + side * i * 13.99;
      for (const edge of [-1, 1]) {
        const z = middle(x) + edge * 7.24;
        palm(c, x, z, 11.53 + 1.07 * Math.sin(x + edge), true);
      }
    }
    for (let i = 0; i < 8 * courses; i++) {
      const u = side * (11.96 + i * width);
      const v = u + side * (width - 0.024);
      for (let j = 0; j < courses; j++) {
        const a = j * width - 5;
        const b = a + width - 0.024;
        p.quad(
          [u, 0.04, middle(u) + a],
          [u, 0.04, middle(u) + b],
          [v, 0.04, middle(v) + b],
          [v, 0.04, middle(v) + a],
          ["#bab5ae", "#b0a99f", "#c8c3b8", "#bcb5a4", "#bdb6ab"][(i * 7 + j * 3) % 5]!,
        );
      }
    }
  }
}

function forecourt(c: Campus) {
  c.place(-977, -250, -0.437);
  const p = new Paving();
  avenue(c, p);
  // Fine granite grid through the original court, with pale granite
  // edging and a brass-coloured line level with the south walk.
  const columns = c.high ? 26 : 14;
  const size = 23.92 / columns;
  for (let i = -columns / 2; i < columns / 2; i++) {
    for (let j = 0; j < 43.44 / size; j++) {
      const x = i * size,
        z = 1.06 + j * size;
      p.slab(x, x + size, z, Math.min(44.5, z + size), 0.064, "#938676");
      p.slab(
        x + 0.014,
        x + size - 0.014,
        z + 0.012,
        Math.min(44.5, z + size) - 0.012,
        0.078,
        ["#cabfad", "#beb5a7", "#c1b4a2", "#cbc1b2", "#cfc5b8"][Math.abs(i * 81 + j * 47) % 5]!,
      );
    }
  }
  p.slab(-11.96, 11.96, 34.9, 35.37, 0.085, "#d2b561");
  for (const s of [-1, 1]) {
    p.slab(s * 11.88, s * 11.93, 1.06, 44.51, 0.086, "#f7e8d5");
    hedge(c, s * 12.83, 35.9, s * 16, 0.54, 0.57, "#8a9e4d");
    shadeTree(c, s * 17.88, 42, 1.64);
    shadeTree(c, s * 25.1, 41.26, 1.61);
  }
  // Two rounded stone reveals and a dark green, tightly clipped outer ring.
  for (const [r0, r1, y0, y1, color] of [
    [4.32, 4.69, 0.42, 0.41, "#ddd0b6"],
    [4.69, 4.8, 0.41, 0.33, "#dacdb1"],
    [4.8, 4.8, 0.33, 0.19, "#b6ad9c"],
    [4.8, 5.08, 0.19, 0.185, "#bcb5aa"],
    [5.08, 5.08, 0.185, 0.064, "#837d70"],
    [2.6, 3.39, 0.69, 0.78, "#396230"],
    [3.39, 3.97, 0.78, 0.714, "#496635"],
    [3.97, 4.35, 0.714, 0.52, "#3d6334"],
    [4.35, 4.38, 0.52, 0.392, "#324824"],
  ] as const)
    p.ring(0, 21.4, r0, r1, y0, color, 0, Math.PI * 2, y1);
  for (let i = 0; i < 24; i++) {
    const a = (Math.PI * i) / 12;
    p.ring(0, 21.4, 4.37, 4.71, 0.425, "#8d8273", a, a + 0.005);
  }
  p.finish(c);
}

// Broken ring of narrow setts around the existing bulletin boards.
function square(c: Campus) {
  c.place(-493.5, -98.7, 0.18);
  const p = new Paving();
  const n = c.high ? 10 : 6;
  for (let j = 0; j < n; j++) {
    const r = 8.04 + j * (1.93 / n);
    p.ring(0, 0, r, r + 0.17, 0.047, j % 2 ? "#736e67" : "#b3aaa2");
  }
  p.finish(c);
  shadeTree(c, -11.38, -2.8, 1.61);
  // Black gooseneck lamps beside the seating and the notice boards.
  for (const s of [-1, 1]) {
    const x = s * 8.94,
      z = 5.82;
    c.solid(x, z, 0.225, 0.225, 4.16);
    c.add(post, x, 1.89, z, 0.068, 4, 0.068, "#333938");
    c.add(post, x, 0.28, z, 0.128, 0.68, 0.128, "#374342");
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * i) / 10,
        b = a + Math.PI / 10;
      branch(
        c,
        x + s * (Math.cos(a) - 1) * 0.46,
        3.81 + Math.sin(a) * 0.46,
        z,
        s * 0.46 * (Math.cos(b) - Math.cos(a)),
        0.46 * (Math.sin(b) - Math.sin(a)),
        0,
        0.044,
        "#333938",
      );
    }
    c.add(round, x - s * 0.92, 3.72, z, 0.27, 0.153, 0.27, "#fff2dc");
    c.add(disk, x - s * 0.92, 3.81, z, 0.347, 0.066, 0.347, "#374342");
  }
  c.place(-484.6, -100.8, -1.49);
  c.add(post, -1.17, 0.55, -1.14, 0.39, 1.27, 0.39, "#ece4d4");
  c.add(post, -1.17, 2.38, -1.14, 0.349, 2.52, 0.349, "#68503c");
  c.solid(-1.17, -1.14, 0.72, 0.72, 4.39);
  for (let j = 0; j < 7; j++) {
    const a = j * 2.4;
    const dx = 3.38 * Math.sin(a),
      dz = 3.07 * Math.cos(a);
    branch(c, -1.17, 2.43, -1.14, dx, 3.13, dz, 0.177, "#695341");
    for (let k = 0; k < 3; k++)
      c.add(
        canopy,
        dx - 1.17,
        5.89 + 0.32 * k,
        dz - 1.14,
        6.44,
        5.63,
        1,
        "#587b3b",
        a + 1.07 * k,
        0,
        (k - 1) * 0.77,
      );
    for (let k = 0; k < 5; k++)
      c.add(
        round,
        -1.17 + Math.sin(a) * (0.71 + 0.171 * k),
        0.144,
        -1.14 + 0.7 * Math.cos(a),
        0.21,
        0.163,
        0.174,
        k % 2 ? "#c2b298" : "#998671",
        k,
      );
  }
}

export function centralCourts(c: Campus) {
  forecourt(c);
  square(c);
  c.place();
}
