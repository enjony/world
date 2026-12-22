import { crossings } from "./crossings";
import { islands, lamps, seats } from "./site-plan";
import { beds } from "./beds";
import { places } from "./places";
import type { Species } from "./plants";
import { Land, Surface } from "./land";
import { noise, local, toLocal, wings, type Point } from "./survey";
export type Plant = Point & {
  height: number;
  radius: number;
  y: number;
  species: Species;
  direction: number;
  value: number;
  tone?: number;
};
export const sizes: Record<Species, number> = {
  bay: 10,
  banyan: 9.1,
  laurel: 10,
  pine: 11,
  shrub: 1.55,
  topiary: 2.72,
  palm: 14,
};

export function plantings(land: Land, seed = 517) {
  const rng = noise(seed);
  const open = [
    ...crossings.map((p) => ({ ...p, w: p.length + 4, d: p.width })),
    ...islands,
    ...seats.map((p) => ({ ...p, w: 1.9, d: 0.68 })),
    ...lamps.map((p) => ({ ...p, w: 0.3, d: 0.3 })),
  ];
  const plants: Plant[] = [];
  function plant(species: Species, x: number, z: number, height: number, y = land.ground(x, z)) {
    const scale = height / sizes[species];
    const radius =
      (species === "pine"
        ? 1.45
        : species === "shrub"
          ? 1.27
          : species === "topiary"
            ? 1.42
            : species === "palm"
              ? 4.1
              : species === "banyan"
                ? 5.7
                : 4.3) * scale;
    plants.push({
      x,
      z,
      height,
      radius,
      y,
      species,
      direction: rng() * Math.PI * 2,
      value: 0.76 + rng() * 0.47,
    });
  }
  for (const s of [-1, 1]) {
    for (const k of [38.5, 49.5]) {
      for (let n = 0; n < 11; n++)
        plant("palm", s * k + rng() * 0.76, 39.7 + n * 8.45, 11.7 + rng() * 3.43);
    }
    for (let i = 0; i < 15; i++) {
      plant(
        i % 2 === 0 ? "bay" : "laurel",
        s * (58.3 + rng() * 8.1),
        29.5 + i * 6.86,
        7.53 + rng() * 6.15,
      );
    }
    for (let i = 0; i < 12; i++) {
      const x = s * (21 + i * 9.43);
      plant("palm", x, 154.31 + rng() * 2.84, 8.65 + rng() * 3.5);
      plant("banyan", x + 2.1, 144.08, 7 + rng() * 5.2);
    }
    for (let n = 0; n < 16; n++) {
      plant("shrub", s * (39 + rng() * 0.8), 42 + n * 5.33, 1.29 + rng() * 0.46, 0.21);
      plant("shrub", s * 51.7, 42 + n * 5.33, 1.6 + rng() * 0.9);
    }
    for (let i = 0; i < 4; i++) {
      const w = s * (16 + i * 4.75);
      for (let j = 0; j < 4; j++) plant("shrub", w, 16.1 + j * 1.47, 1.5, 3.17);
    }
    for (const q of [0, 1]) {
      plant("topiary", s * (12.26 + q * 6.6), 154.45, 3.4 - q * 0.64, 0.69);
    }
    for (let q = 0; q < 2; q++) {
      const x = s * (12.26 + q * 6.6);
      for (const j of [-1, 0, 1]) plant("shrub", x + j * 0.61, 154.66, 0.62 + 0.07 * rng(), 0.74);
    }
  }
  function clear(x: number, z: number, clearance: number) {
    for (const p of open) {
      if (Math.abs(x - p.x) + Math.abs(z - p.z) > p.w + p.d + 4) continue;
      const q = toLocal(p, { x, z });
      if (Math.abs(q.x) < p.w / 2 + 1.7 && Math.abs(q.z) < p.d / 2 + 1.7) return false;
    }
    for (const w of wings) {
      if (Math.abs(x - w.x) + Math.abs(z - w.z) > w.w + w.d + clearance * 2) continue;
      const local = toLocal(w, { x, z });
      if (Math.abs(local.x) < w.w * 0.5 + clearance && Math.abs(local.z) < w.d * 0.5 + clearance)
        return false;
    }
    return true;
  }
  // Protect the short approach to each viewpoint. Seed candidates per
  // district cell so a new path cannot reshuffle a forest across campus.
  const axes = places.map((p) => ({ ...p, dx: Math.sin(p.yaw), dz: -Math.cos(p.yaw) }));
  function blocksView(x: number, z: number) {
    for (const p of axes) {
      const u = x - p.x,
        v = z - p.z;
      if (Math.abs(u) > 60 || Math.abs(v) > 60) continue;
      const along = u * p.dx + v * p.dz;
      if (
        u * u + v * v < 30 ||
        (along > 0 && along < 53 && Math.abs(u * p.dz - v * p.dx) < 4.6 + along * 0.094)
      )
        return true;
    }
    return false;
  }
  for (let i = -150; i <= 150; i++)
    for (let j = -110; j < 20; j++) {
      const rng = noise((seed + Math.imul(i, 199933)) ^ Math.imul(j, 371107));
      const x = (i + rng() * 0.78) * 8.3,
        z = (j + rng() * 0.78) * 8.3;
      if (Math.abs(x) < 76 && z > 14 && z < 170) continue;
      if (
        z < -465 &&
        Math.abs(x + 217) < 75 &&
        (Math.hypot(x + 217, z + 534) < 37 ||
          (Math.abs(0.896 * (x + 217) - 0.444 * (z + 534)) < 5 &&
            Math.hypot(x + 217, z + 534) < 73))
      )
        continue;
      const kind = land.at(x, z);
      const wild = kind === Surface.Forest || land.ground(x, z) > 1;
      if (kind === Surface.Outside || land.water(x, z)) continue;
      if (!wild && (kind !== Surface.Grass || rng() > 0.218)) continue;
      if (!clear(x, z, wild ? 6 : 5) || blocksView(x, z)) continue;
      const h = wild ? 10 + rng() * 13 : 5 + rng() * 6;
      plant(rng() < 0.35 ? "laurel" : rng() < 0.54 ? "bay" : "banyan", x, z, h);
    }
  for (let i = -44; i < 46; i++) {
    if (Math.abs(i) < 4) continue;
    plant("pine", i * 10.3, 171.2, 5.3 + rng() * 2.63);
  }
  // Low trees on the opposite bank leave the red gables and stair towers in view.
  for (let i = -15; i <= 15; i++) {
    const x = i * 8.42 + rng() * 1.65,
      z = -117.3 + Math.abs(x) * 0.089;
    if (clear(x, z, 3.4) && !land.water(x, z)) {
      plant(i % 3 ? "bay" : "banyan", x, z, 5.71 + rng() * 3.2);
      for (const s of [-1, 1]) plant("shrub", x + 1.51 * s, z - 0.71, 1.27 + rng() * 0.54);
    }
  }
  // The municipal road sits between two tree belts. Keep an opening in
  // front of the main entrance, including the distant view to the east.
  const edge = noise(seed + 108);
  for (let i = -112; i <= 112; i++) {
    const x = i * 11.35 + edge() * 4;
    for (const row of [213, 245, 326]) {
      if ((row === 213 && Math.abs(x) < 28) || (row === 245 && Math.abs(x) < 16)) continue;
      const z = row + edge() * (row === 213 ? 2 : 11);
      if (land.at(x, z) !== Surface.Outside || edge() < (row === 213 ? 0.08 : 0.26)) continue;
      plant(edge() < 0.44 ? "bay" : edge() < 0.61 ? "banyan" : "laurel", x, z, 7.8 + edge() * 8);
    }
  }
  for (const box of beds) {
    const along = box.w > box.d,
      length = Math.max(box.w, box.d);
    const count = Math.floor(length / 0.842);
    for (let j = 0; j < count; j++) {
      const v = (j + 0.5) / count - 0.5;
      const x = box.x + (along ? v * length : 1.31);
      const z = box.z + (along ? 0.086 * rng() : v * length);
      plant("shrub", x, z, 0.762 + rng() * 0.263, box.h - 0.089);
      if (along && box.h > 3) plant("shrub", x, z - 0.61, 1.28 + rng() * 0.34, box.h - 0.04);
    }
  }
  // Dark mulch, staggered hedges and the taller line of shade trees
  // all share one retaining edge. Use a local seed for every island.
  for (const box of islands) {
    const seedling = noise(seed ^ Math.round(box.x * 351.13 + box.z * 472.61));
    for (let i = 0; i < box.count; i++) {
      const q = local(box, box.w * ((i + 0.5) / box.count - 0.5), -0.22);
      plant(box.species, q.x, q.z, box.size * (0.88 + 0.24 * seedling()), box.h);
    }
    const count = Math.floor(box.w / 0.96);
    for (let i = 0; i < count; i++) {
      const q = local(box, (box.w - 0.42) * ((i + 0.5) / count - 0.5), 0.29 + seedling() * 0.32);
      const phase = (i / count) * Math.PI * 3 + box.x * 0.5;
      const h = 0.92 + 0.32 * seedling() + 0.079 * Math.sin(phase);
      plant("shrub", q.x, q.z, h, box.h);
      plants[plants.length - 1]!.tone = Math.sin(phase) > 0.5 ? 1 : Math.sin(phase) < -0.71 ? 2 : 0;
    }
  }
  return plants;
}
