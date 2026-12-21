import { dockPoint, nearBoatYard } from "./training-dock";
import * as T from "three";
import { Campus, disk, post, ridge } from "./campus";
import { flowers, canopy } from "./plants";
import { distanceToSegment, inside, map } from "./geography";
import { west, east, road, reservoir, terrainHeight, lakeLevel } from "./relief";
import { segments } from "./terrain";

function plaza(c: Campus) {
  c.place(-101, -329);
  c.base = 39.6;
  c.add(disk, 0, -0.08, 0, 10, 0.2, 10, "#c2bbaa");
  for (let i = 0; i < 3; i++)
    c.add(
      disk,
      0,
      0.025 + i * 0.015,
      0,
      4 - i * 0.39,
      0.054,
      4 - i * 0.39,
      i === 1 ? "#82746b" : "#b5a28c",
    );
  c.add(ridge, 0, 0.89, 0, 1.6, 1.22, 1.17, "#695e50", 0.12, 0.17);
  c.solid(0, 0, 2.8, 2, 2.1);
  for (let i = -3; i <= 3; i++) {
    c.sign(
      "厦大水库题记石".charAt(i + 3),
      i * 0.249,
      1.15,
      1.24 - 0.11 * Math.abs(i / 3),
      0.2,
      0.25,
      "transparent",
      "#ba6245",
    );
  }
  // Curved granite tiers face the circular forecourt.
  for (let j = 0; j < 8; j++) {
    const r = 7.8 + j * 0.87;
    for (let i = -12; i <= 12; i++) {
      const a = i * 0.066;
      c.box(
        Math.sin(a) * r,
        0.09 + j * 0.175,
        -Math.cos(a) * r,
        r * 0.068,
        0.21,
        0.9,
        j % 2 ? "#c4c3b9" : "#b6b4a9",
        -a,
      );
    }
  }
  c.base = lakeLevel;
  c.box(0, -0.05, -21, 23, 0.16, 14, "#cabca5");
  c.add(ridge, 2.05, 1.32, -20.4, 1.07, 1.83, 0.83, "#9a9280", 0.23, 0.12);
  c.solid(2.05, -20.4, 2, 1.52, 3);
  for (let i = 0; i < 3; i++)
    c.sign(
      "思源谷"[i]!,
      2.05,
      2.2 - i * 0.67,
      -19.46 - (i === 1 ? 0 : 0.038),
      0.55,
      0.6,
      "transparent",
      "#ac301e",
    );
  for (let j = -9; j <= 9; j++) {
    c.add(post, j * 1.6, 0.54, -31, 0.098, 1.1, 0.098, "#ebe6db");
    if (j !== 9)
      for (const y of [0.34, 0.89]) c.box(j * 1.6 + 0.8, y, -31, 1.64, 0.125, 0.13, "#efe8d8");
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 24; j++) {
      const x = side * (10.6 + 1.1 * c.rnd()),
        z = -6 - j * 0.78;
      c.add(canopy, x, 0.47, z, 3.85, 1.94, 1, "#638133", j * 2.43);
      if (j % 3 === 0) c.add(flowers, x, 0.92, z, 2.2, 1, 1, "#df8284", 0.1);
    }
  }
  for (const x of [-9.4, 7.1]) c.tree(x, -19, false, 2.55);
  c.place();
  c.base = undefined;
}
function pavilion(c: Campus) {
  c.place(-9, -391);
  c.base = lakeLevel;
  const roof = new T.ConeGeometry(1, 1, 8);
  c.add(disk, 0, 0.1, 0, 4.8, 0.41, 4.8, "#bca58d");
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4;
    c.add(post, 3 * Math.sin(a), 2, 3 * Math.cos(a), 0.176, 3.76, 0.176, "#b36031");
    c.box(3 * Math.sin(a), 3.85, 3 * Math.cos(a), 2.62, 0.51, 0.27, "#a35227", a);
  }
  c.add(roof, 0, 5.12, 0, 5.46, 2.18, 5.46, "#925633");
  c.add(roof, 0, 6.07, 0, 2.85, 1.88, 2.85, "#bb6839");
  c.add(post, 0, 7.1, 0, 0.17, 0.81, 0.17, "#714126");
  c.place();
  c.base = undefined;
}
function boardwalk(c: Campus) {
  const path = road(152570609);
  c.base = lakeLevel;
  segments(path, (x, z, len, a) => {
    if (z < -524 || z > -374) return;
    c.place(x, z, a);
    c.box(0, 0.022, 0, len + 0.5, 0.16, 2.58, "#936548");
    const steps = Math.ceil(len / 2.5);
    for (let i = 0; i < steps; i++)
      c.box((i * len) / steps - len / 2, 0.62, 1.22, 0.11, 1.24, 0.11, "#734d38");
    for (const y of [0.47, 1.17]) c.box(0, y, 1.22, len + 0.36, 0.1, 0.124, "#8e6545");
  });
  c.place(-57, -489, -1.34);
  for (let i = -10; i <= 10; i++) {
    const u = i * 0.86,
      y = 0.06 + 1.25 * (1 - (i / 10) ** 2);
    c.box(u, y, 0, 0.9, 0.23, 2.85, "#ad6940", 0, -i * 0.028);
    for (const s of [-1, 1]) {
      c.box(u, y + 0.54, s * 1.27, 0.135, 1.17, 0.12, "#9e4e27");
      c.box(u, y + 1.09, s * 1.27, 0.95, 0.154, 0.2, "#b65e2c", 0, -i * 0.028);
    }
  }
  c.place();
  c.base = undefined;
}
function forest(c: Campus) {
  const trails = [west, east, road(152570609), road(1240889779)];
  for (let i = 0; i < (c.high ? 2400 : 1280); i++) {
    const x = c.rnd() * 805 - 388,
      z = c.rnd() * 665 - 882;
    if (inside(reservoir, x, z) || c.game.solid(x, z, 3) || Math.hypot(x + 101, z + 337) < 29)
      continue;
    if (trails.some((p) => p.some((a, k) => k > 0 && distanceToSegment(x, z, p[k - 1]!, a) < 8)))
      continue;
    const h = 4.5 + c.rnd() * 7,
      a = c.rnd() * 6;
    // Draw height and orientation before pruning so moving the dock does not reseed distant trees.
    if (nearBoatYard(x, z, 6.8)) continue;
    const tint = ["#49703e", "#5b773b", "#668849", "#375736", "#7f9249"][i % 5]!;
    c.base = terrainHeight(x, z);
    c.add(post, x, h * 0.41, z, 0.236, h * 0.97, 0.28, "#534836");
    for (let j = 0; j < 4; j++)
      c.add(
        canopy,
        x + Math.cos(j * 2.4) * 2,
        h - j * 0.57,
        z + Math.sin(j * 2.4) * 2,
        14,
        12,
        1,
        tint,
        a + j * 2.4,
        0.02,
        0.18,
      );
  }
  c.base = undefined;
}
export function valley(c: Campus) {
  plaza(c);
  c.lot = "情人谷亭廊";
  pavilion(c);
  c.lot = "";
  boardwalk(c);
  forest(c);
  // Cluster vegetation around the reservoir. Keep the plaza sightline open.
  for (let i = 0; i < 640; i++) {
    const x = c.rnd() * 298 - 153,
      z = -348 - c.rnd() * 190;
    if (inside(reservoir, x, z) || c.game.solid(x, z, 2) || Math.hypot(x + 101, z + 354) < 23)
      continue;
    if (road(152570609).some(([a, b]) => Math.hypot(x - a, z - b) < 4.8)) continue;
    const h = 2 + c.rnd() * 6;
    if (nearBoatYard(x, z, 6.8)) continue;
    c.base = terrainHeight(x, z);
    c.add(post, x, h * 0.44, z, 0.15, h, 0.18, "#493a28");
    for (let j = 0; j < 3; j++)
      c.add(
        canopy,
        x,
        h,
        z,
        7 + h,
        5 + h,
        1,
        ["#345c2d", "#7c913a", "#437644", "#648436"][i % 4]!,
        j * 2.4 + i,
        0.05,
        0.15,
      );
    c.base = undefined;
  }
  for (const p of [west, east.slice(0, 24)]) {
    segments(p, (x, z, len, a) => {
      if (Math.hypot(x + 102, z + 319) < 28 || Math.hypot(x - 189, z + 111) < 68) return;
      c.place(x, z, a);
      for (const s of [-1, 1]) {
        for (let u = 6; u < len - 2; u += 12) {
          const dx = u - len / 2,
            at = c.project(dx, s * 6.5);
          if (
            c.game.solid(at.x, at.z, 1.45) ||
            map.roads.some(([, w, , path]) =>
              path.some(
                (q, k) => k > 0 && distanceToSegment(at.x, at.z, path[k - 1]!, q) < w / 2 + 1.5,
              ),
            )
          )
            continue;
          c.tree(dx, s * 6.5, false, 1.43);
          for (const r of [0, 1.57, 2.4]) {
            c.add(canopy, dx + 2, 0.45, s * 5.74, 4.16, 1.82, 1, "#69814c", r);
            c.add(flowers, dx + 2, 0.79, s * 5.69, 2.73, 1.33, 1, "#dd6474", r + 0.2);
          }
        }
      }
      c.place();
    });
  }
  for (const [x, z, a] of [
    [-382, -284, -2.25],
    [-231, -299, 0.55],
    [215, 210, -0.3],
  ] as const) {
    c.place(x, z, a);
    c.add(post, 0, 1.58, 0, 0.064, 3.14, 0.064, "#334449");
    c.sign("↑ 凌云路 · 思源谷", 0, 2.84, 0, 4.22, 0.76, "#234c43", "#fff6ec");
  }
  c.place();
  // In the lakeside views the canopy frames the short facade. The
  // boathouse, the stairs beside it and the central plank stay in the open.
  const oldSeed = c.seed;
  c.seed = 218;
  for (const [u, v, scale] of [
    [-16.9, -6.9, 1.01],
    [-19.2, -11.8, 1.31],
    [-15.4, -16.6, 1.2],
    [-17.6, -21.7, 1.51],
    [-15.75, -28, 1.14],
    [12.5, -5.7, 1.24],
    [11.32, -11.7, 1.45],
    [9.4, -17.85, 1.2],
    [6.7, -23.4, 1.17],
    [5.93, -29, 1.39],
    [-10.8, -32.4, 1.5],
    [-6.6, -34.21, 1.1],
    [1.23, -33.64, 1.43],
  ] as const) {
    const { x, z } = dockPoint(u, v);
    if (inside(reservoir, x, z) || c.game.solid(x, z, 0.7)) continue;
    c.tree(x, z, false, scale);
    for (let k = 0; k < 5; k++)
      c.add(
        canopy,
        x + 0.92 * Math.cos(k * 2.4),
        0.68,
        z + 1.15 * Math.sin(k * 2.4),
        2.74,
        1.94,
        1,
        k % 2 ? "#678343" : "#497343",
        k * 2.4,
      );
  }
  c.seed = oldSeed;
}
