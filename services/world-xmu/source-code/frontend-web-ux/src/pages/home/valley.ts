import { nearReservoirLink } from "./reservoir-loop";
import { mitres, paveReservoir } from "./reservoir-paving";
import { inscriptionStones } from "./reservoir-stones";
import { gazebo, timberLevel, watersideWalk, stepsAtDam } from "./reservoir-path";
import { dockPoint, nearBoatYard } from "./training-dock";
import * as T from "three";
import { Campus, disk, post } from "./campus";
import { flowers, canopy } from "./plants";
import { distanceToSegment, inside, map } from "./geography";
import { west, east, road, reservoir, terrainHeight, lakeLevel } from "./relief";
import { segments } from "./terrain";

function plaza(c: Campus) {
  c.place(-101, -329);
  c.base = lakeLevel - 1.4;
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
  inscriptionStones(c);
  c.solid(0, 0, 2.8, 2, 2.1);
  // Curved granite tiers face the circular forecourt.
  for (let j = 0; j < stepsAtDam.count; j++) {
    const r = stepsAtDam.first + j * stepsAtDam.run;
    for (let i = -12; i <= 12; i++) {
      const a = i * 0.066;
      c.box(
        Math.sin(a) * r,
        (j + 1) * stepsAtDam.rise - 0.34,
        -Math.cos(a) * r,
        r * 0.068,
        0.68,
        0.9,
        j % 2 ? "#c4c3b9" : "#b6b4a9",
        -a,
      );
    }
  }
  c.base = lakeLevel;
  for (let i = -12; i <= 12; i++) {
    const a = i * 0.066;
    c.box(Math.sin(a) * 15.65, -0.18, -Math.cos(a) * 15.65, 1.2, 0.36, 2.75, "#c5bdac", -a);
  }
  c.box(0, -0.067, -21, 23, 0.16, 14, "#cabca5");
  c.solid(2.05, -20.4, 2.15, 1.52, 2.85);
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
  c.place(gazebo.x, gazebo.z);
  c.base = lakeLevel;
  const roof = new T.ConeGeometry(1, 1, 8);
  c.add(disk, 0, 0.1, 0, gazebo.radius, 0.41, gazebo.radius, "#bca58d");
  if (!c.scene.userData.recordLot) {
    // Add one low course below the original slab, clear of the loop.
    c.lot = "";
    c.add(disk, 0, gazebo.tread - 0.13, 0, gazebo.edge, 0.26, gazebo.edge, "#b8ad98");
    c.lot = "情人谷亭廊";
  }
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4;
    c.solid(3 * Math.sin(a), 3 * Math.cos(a), 0.33, 0.33, 3.88);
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
  c.base = timberLevel;
  segments(watersideWalk, (x, z, len, a) => {
    c.place(x, z, a);
    c.box(0, -0.104, 0, len + 0.42, 0.19, 2.58, "#886950");
    const planks = Math.ceil(len / (c.high ? 0.2 : 0.34));
    const width = len / planks;
    for (let k = 0; k < planks; k++) {
      const u = (k + 0.5) * width - len / 2;
      c.box(
        u,
        -0.021,
        0,
        width - 0.009,
        0.042,
        2.56,
        ["#b6997b", "#ad9075", "#b1977c", "#baa289"][k % 4]!,
      );
    }
    c.box(0, -0.094, -1.285, len + 0.28, 0.195, 0.07, "#a18567");
  });
  const joins = mitres(watersideWalk);
  const seat = watersideWalk.map(([x, z], i): [number, number] => {
    const [nx, nz] = joins[i]!;
    return [x - 1.08 * nx, z - 1.08 * nz];
  });
  segments(seat, (x, z, len, yaw) => {
    c.place(x, z, yaw);
    c.solid(0, 0, len, 0.35, 0.56);
    const posts = Math.ceil(len / 1.65);
    for (let i = 0; i < posts; i++) {
      const u = (i * len) / posts - len / 2;
      c.box(u, 0.203, 0, 0.092, 0.41, 0.185, "#796c55");
      c.box(u, 0.394, 0, 0.092, 0.072, 0.403, "#977756");
      c.box(u, -0.35, -0.07, 0.172, 0.62, 0.184, "#726a5e");
    }
    for (const side of [-0.094, 0.094]) c.box(0, 0.46, side, len + 0.11, 0.063, 0.174, "#bc9976");
  });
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
    if (nearBoatYard(x, z, 6.8) || nearReservoirLink(x, z, 3.2) || c.clearPlanting?.(x, z))
      continue;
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
export function* valley(c: Campus) {
  plaza(c);
  yield;
  c.lot = "情人谷亭廊";
  pavilion(c);
  c.lot = "";
  boardwalk(c);
  if (!c.scene.userData.recordLot) paveReservoir(c);
  forest(c);
  yield;
  // Cluster vegetation around the reservoir. Keep the plaza sightline open.
  for (let i = 0; i < 640; i++) {
    const x = c.rnd() * 298 - 153,
      z = -348 - c.rnd() * 190;
    if (inside(reservoir, x, z) || c.game.solid(x, z, 2) || Math.hypot(x + 101, z + 354) < 23)
      continue;
    if (road(152570609).some(([a, b]) => Math.hypot(x - a, z - b) < 4.8)) continue;
    const h = 2 + c.rnd() * 6;
    if (nearBoatYard(x, z, 6.8) || nearReservoirLink(x, z, 3.2) || c.clearPlanting?.(x, z))
      continue;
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
          const hedge = c.project(dx + 2, s * 5.74);
          if (nearReservoirLink(hedge.x, hedge.z, 3.65) || c.clearPlanting?.(hedge.x, hedge.z))
            continue;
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
    [-23.8, -5.4, 1.01],
    [-19.2, -11.8, 1.31],
    [-19.9, -16.6, 1.2],
    [-19.6, -21.7, 1.51],
    [-18.5, -28, 1.14],
    [16.5, -9.7, 1.24],
    [13.94, -12.4, 1.45],
    [11.6, -18.55, 1.2],
    [9.7, -24.4, 1.17],
    [7.93, -30.1, 1.39],
    [-13.8, -34.4, 1.5],
    [-6.6, -37.21, 1.1],
    [1.23, -36.64, 1.43],
  ] as const) {
    const { x, z } = dockPoint(u, v);
    if (inside(reservoir, x, z) || nearReservoirLink(x, z, 3.1) || c.game.solid(x, z, 0.7))
      continue;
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
