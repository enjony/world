import { Campus, post, round } from "./campus";
import { canopy, flowers, leaf } from "./plants";
import { road, terrainHeight } from "./relief";
import { sidePath, trailLevels, fork, watersideWalk } from "./reservoir-path";
import { segments } from "./terrain";

function shrub(c: Campus, x: number, z: number, size: number, petals = false) {
  const root = c.project(x, z);
  const level = c.base;
  c.base = terrainHeight(root.x, root.z);
  const turn = x * 3.73 + z;
  const green = ["#526c2c", "#657d36", "#507640", "#375837", "#788633"];
  for (let j = 0; j < 4; j++) {
    const a = turn + j * 1.79;
    const px = x + 0.32 * size * Math.sin(a),
      pz = z + 0.32 * size * Math.cos(a);
    const y = size * (0.51 + 0.09 * Math.cos(j + turn));
    c.add(
      canopy,
      px,
      y,
      pz,
      1.86 * size,
      1.5 * size,
      1,
      green[(j + Math.floor(Math.abs(turn))) % green.length]!,
      a,
      0.17 * Math.sin(a),
      j === 2 ? 1 : 0.2,
    );
    if (petals)
      c.add(
        flowers,
        px,
        y + size * 0.32,
        pz,
        1.63 * size,
        1.42 * size,
        1,
        ["#c243e5", "#d934e6", "#af2fad", "#d965ec"][j]!,
        a,
        0.25 * Math.sin(a),
        j === 2 ? 1.12 : 0,
      );
  }
  if (c.high)
    for (let j = 0; j < 4; j++)
      c.add(
        leaf,
        x,
        0.09,
        z,
        0.21 * size,
        0.15 * size,
        0.234 * size,
        green[j]!,
        turn + j * 1.6,
        0,
        -0.38,
      );
  c.base = level;
}

function forkGarden(c: Campus) {
  const levels = trailLevels(terrainHeight);
  const path = sidePath(1.5);
  c.place(path.x, path.z, fork.yaw);
  for (let j = 0; j < fork.count; j++) {
    c.base = levels[j]!;
    const u = (j + 0.5) * fork.run;
    c.box(u, -0.229, 0, fork.run - 0.005, 0.458, fork.width, j % 2 ? "#aa9f88" : "#c2b19b");
    c.box(u - fork.run * 0.5 + 0.029, -0.023, 0, 0.058, 0.049, fork.width + 0.014, "#d8c8a8");
    for (const side of [-1, 1]) {
      c.box(u, -0.162, side * (fork.width / 2 + 0.093), fork.run, 0.464, 0.194, "#908575");
      const r = u + side * 7;
      shrub(c, u, side * (1.88 + 0.15 * Math.cos(j)), 0.54 + 0.19 * Math.sin(r * 2.8));
      shrub(
        c,
        u,
        side * (3.12 + 0.25 * Math.cos(j)),
        (side > 0 ? 1.65 : 1.04) + 0.35 * Math.cos(j * 2.23),
        j % 5 !== 3,
      );
    }
  }
  c.base = undefined;
  c.place();
}

// Place each flagstone between two stations. Use the slope in the long
// direction to avoid a row of horizontal slabs protruding through the hill.
function avenue(c: Campus) {
  const path = road(152570609).slice(13, 19);
  segments(path, (x, z, len, yaw) => {
    c.place(x, z, yaw);
    const n = Math.ceil(len / 0.47),
      dx = len / n;
    const sample = (u: number) => {
      const p = c.project(u, 0);
      return terrainHeight(p.x, p.z);
    };
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * dx - len / 2,
        a = sample(u - dx / 2),
        b = sample(u + dx / 2);
      c.base = (a + b) / 2;
      for (let k = -1; k <= 1; k++)
        c.box(
          u,
          -0.059,
          k * 0.554,
          Math.hypot(dx, b - a) - 0.016,
          0.178,
          0.542,
          ["#c3baa3", "#b3ac9b", "#cebfac"][Math.abs(i + 3 + k) % 3]!,
          0,
          Math.atan2(b - a, dx),
        );
      if (i % 2 === 0)
        for (const s of [-1, 1]) {
          const h = 0.63 + 0.39 * Math.sin(u * 5 + s * 3);
          shrub(c, u, s * (1.7 + 0.16 * Math.sin(i)), h * 0.84);
          shrub(c, u, s * 2.8, h * 1.58, i === 6 && s === 1);
        }
    }
    c.base = undefined;
  });
  c.place();
  for (let j = 0; j < 12; j++) {
    const x = -107.9 - j * 1.17,
      z = -614.7 - j * 2.1;
    const side = j % 2 ? 1 : -1;
    c.tree(x + side * 2.7, z - side * 1.35, true, 1.37 + 0.36 * Math.sin(j * 5));
  }
}

// A low seat by the water and a shaded, planted bank on the opposite side.
function boardwalkGarden(c: Campus) {
  let n = 0;
  segments(watersideWalk, (x, z, len, yaw) => {
    c.place(x, z, yaw);
    for (let i = 0.4; i < len; i += 1.28) {
      const u = i - len / 2;
      const h = 1 + 0.46 * Math.sin(n * 3.73);
      shrub(c, u, 2.45 + 0.33 * Math.sin(n), h);
      if (n % 2 === 0) shrub(c, u, 3.85, 1.66 * h, n % 13 === 6);
      if (n % 6 === 0)
        c.tree(u, 4.15 + 0.62 * Math.cos(n), n % 24 === 0, 1.46 + 0.12 * Math.sin(n));
      if (n % 4 === 1) {
        const p = c.project(u, 1.76);
        c.base = terrainHeight(p.x, p.z);
        for (let j = 0; j < 6; j++)
          c.add(
            leaf,
            u,
            0.09,
            1.78,
            0.21,
            0.29,
            0.218,
            j % 2 ? "#6d933e" : "#598934",
            j * 2.4,
            0,
            -0.38,
          );
        c.base = undefined;
      }
      n++;
    }
  });
  c.place();
  // Shade around the two forecourts. Keep the sightline to the dam clear.
  for (const s of [-1, 1]) {
    c.tree(-101 + 6.48 * s, -331.36, false, 1.64);
    c.tree(-99 + 5.28 * s, -352.46, false, 1.63);
    for (let j = 0; j < 6; j++) {
      const x = -101 + 6.48 * s,
        z = -331.36;
      c.base = terrainHeight(x, z);
      const a = j * 1.047;
      c.add(
        post,
        x + 0.46 * Math.cos(a),
        0.19,
        z + 0.46 * Math.sin(a),
        0.14,
        1.28,
        0.19,
        "#70604c",
        -a,
        0.93,
      );
      c.add(
        round,
        x + 0.79 * Math.cos(a),
        0.075,
        z + 0.79 * Math.sin(a),
        0.37,
        0.14,
        0.12,
        "#74624f",
        -a,
      );
    }
    c.base = undefined;
  }
}

export function reservoirGarden(c: Campus) {
  forkGarden(c);
  avenue(c);
  boardwalkGarden(c);
}
