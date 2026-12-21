import { Campus, disk, post, round } from "./campus";
import { canopy, flowers } from "./plants";

// Near the geotagged 2026 photo at (−751, −77.65). The short side path
// frames the statue from the north. The photographed subject is carved stone.
export function luxun(c: Campus) {
  c.place(-752, -71, -3.04);
  c.add(disk, 0, 0.016, 0, 9.68, 0.052, 6.1, "#72974e");
  c.solid(0, 0, 3.06, 2.46, 4.6);
  // Low terraced garden, then two dense rows of conifers on the bank.
  for (let k = 0; k < 2; k++) {
    for (let i = -28; i <= 28; i++) {
      const x = i * 0.48,
        z = -4.9 - k * 1.32 + 0.019 * x * x;
      const y = 0.38 + k * 0.35 + 0.037 * Math.sin(i * 3.1);
      for (let j = 0; j < 3; j++)
        c.add(
          canopy,
          x,
          y,
          z + 0.21 * j,
          2.04,
          y * 2.21,
          1,
          j % 2 ? "#94af36" : "#83a532",
          i * 0.47 + j * 1.04,
        );
      if (k && Math.abs(i) > 11 && i % 2)
        c.add(flowers, x, y + 0.29, z + 0.51, 1.8, 0.8, 1, i % 3 ? "#ea99d0" : "#fff8ef", i * 0.41);
    }
  }
  for (let i = -11; i <= 11; i++) {
    const x = i * 1.23,
      z = -8.17 + Math.sin(i * 3.8) * 0.47;
    const h = 3.26 + Math.cos(8.51 * i) * 0.71 + Math.cos(3.19 * i) * 0.52;
    for (let j = 0; j < 9; j++) {
      const t = j / 9;
      c.add(
        canopy,
        x,
        0.96 + h * t,
        z,
        2.1 - 1.38 * t,
        2.48 - t,
        1,
        i % 2 ? "#346331" : "#376634",
        j * 1.15 + 0.17 * i,
      );
    }
  }
  for (let i = -6; i <= 6; i++) {
    const x = i * 2.91 + Math.sin(i * 4.873),
      z = -11.85 + 1.23 * Math.sin(i * 2.71);
    const h = 10.8 + 2.52 * Math.cos(i * 3.93) + 1.45 * Math.sin(9.82 * i);
    c.add(post, x, h * 0.44, z, 0.131, 0.88 * h, 0.131, "#594c31");
    for (let j = 0; j < 21; j++) {
      const t = j / 21;
      const w = (5.6 + 0.72 * Math.sin(2.43 * j)) * (1 - t) ** 0.72;
      for (let k = 0; k < 2; k++) {
        c.add(
          canopy,
          x + 0.14 * Math.sin(9 * j),
          2.93 + (h - 2.3) * t,
          z + 0.17 * k,
          w,
          2.51 - t,
          1,
          j % 2 ? "#264f35" : "#24452c",
          i + 1.48 * k + j * 0.65,
        );
      }
    }
  }
  // The taller broadleaf canopy is layered behind the narrow island pines.
  const seed = c.seed;
  for (const [x, z, scale] of [
    [-19, -10, 1.91],
    [-11, -17, 1.95],
    [-5, -17, 1.74],
    [6, -18, 1.36],
    [15, -12, 1.97],
    [18, -4, 1.49],
  ] as const) {
    c.tree(x, z, false, scale);
  }
  c.tree(-18, -3.5, true, 1.55);
  c.tree(-20, -4.6, true, 1.73);
  // Oval forecourt visible in the newer approach photographs.
  const lot = c.lot;
  c.lot = "";
  c.add(disk, 0, 0.04, 2.21, 2.54, 0.037, 3.3, "#bab5a0");
  for (let j = 0; j < 980; j++) {
    const a = 2.39996 * j,
      r = Math.sqrt((j + 0.5) / 980);
    const x = 2.37 * r * Math.cos(a),
      z = 2.21 + 3.1 * r * Math.sin(a);
    const k = 0.035 + 0.04 * (1 + Math.sin(j * 8.12));
    c.add(
      round,
      x,
      0.059,
      z,
      k,
      0.017,
      k * 0.79,
      j % 4 === 0 ? "#736e66" : j % 2 ? "#bbb79f" : "#969483",
      a,
    );
  }
  c.lot = lot;
  c.seed = seed;
  c.place();
}
