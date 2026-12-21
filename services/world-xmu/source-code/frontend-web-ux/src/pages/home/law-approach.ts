import type { Campus } from "./campus";
import { GradedPaving } from "./graded-paving";
import { terrainHeight } from "./relief";

// The western lane descends beside the planted podium and disappears beneath
// it in the university's completion photographs. End at the last mapped bay.
// The route beyond it and public access through the garage are unconfirmed.
export function lawApproach(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { lot, base, seed, rooftop } = c;
  c.lot = "";
  c.place();
  const podium = terrainHeight(266, 294);
  const floor = terrainHeight(208.1, 309.9);
  const stone = "#cfc7b9",
    cap = "#ebe7dc",
    metal = "#575e60";
  c.base = 0;
  const path = new GradedPaving(c);
  // Pavement follows the slope. The retaining wall and its coping stay
  // horizontal with the entrance plaza while the exposed face grows taller.
  // Join the slightly higher road to the rigid stair apron.
  path.box(245, 0.009, 237.9, 14.03, 0.078, 7.92, "#c2b9ad");
  for (let j = 0; j < 4; j++) path.box(245, 0.049, 235 + j * 1.9, 14, 0.007, 0.033, "#9e968a");
  path.box(202.67, 0.015, 267.1, 3.72, 0.073, 72.4, "#bdb2a2");
  path.box(212.3, 0.014, 267.1, 1.32, 0.071, 72.4, "#bdb2a2");
  path.box(208.1, 0.005, 307.4, 8.31, 0.055, 9.1, "#777979");
  path.finish();
  const wall = (x: number, z: number, w: number, d: number, top: number) => {
    const bottom = floor - 0.85;
    c.box(x, (bottom + top) / 2, z, w, top - bottom, d, stone);
    c.solid(x, z, w, d, top - bottom);
  };
  // The planted edge returns to street level just past the crossing path.
  const low = terrainHeight(213, 233) + 0.2;
  for (let j = 0; j < 8; j++) {
    const top = low + ((podium - low) * (j + 0.5)) / 8;
    wall(215.05, 233 + j, 4.22, 1.01, top);
  }
  c.box(
    215.05,
    (low + podium) / 2 + 0.13,
    236.5,
    4.34,
    0.33,
    Math.hypot(8, podium - low),
    cap,
    0,
    0,
    -Math.atan2(podium - low, 8),
  );
  wall(215.05, 276.65, 4.22, 72.3, podium);
  c.box(215.05, podium + 0.12, 276.65, 4.34, 0.24, 72.38, "#728654");
  c.box(213.04, podium + 0.22, 276.65, 0.43, 0.44, 72.38, cap);
  // White coping above the recessed brick bays visible from the lane.
  for (let j = 0; j < 13; j++) {
    const z = 242.92 + j * 4.72,
      h = terrainHeight(213, z) - 0.54;
    c.box(212.92, (podium + h) / 2 - 0.19, z, 0.08, podium - h - 0.38, 4.37, "#a86650");
    if (podium - h > 3.5) {
      c.box(212.86, podium - 1.94, z, 0.11, 1.92, 3.68, "#364245");
      for (let k = 0; k < 5; k++)
        c.box(212.77, podium - 1.18 - k * 0.39, z, 0.18, 0.09, 3.7, metal);
    }
  }
  for (const y of [podium - 0.35, podium - 3.7]) c.box(212.88, y, 278, 0.18, 0.22, 67, cap);
  c.base = undefined;
  for (let j = 0; j < 10; j++) c.tree(202.37, 235 + j * 6.77, true, 0.81);
  // The approach is open for its full 7 m width, including the underside
  // of the apron. Only the side supports and the far shutter stop travel.
  c.base = 0;
  wall(203.66, 307.65, 0.49, 10.3, podium);
  wall(208.23, 312.18, 9.15, 0.53, podium);
  c.rooftop = true;
  c.box(208.18, podium - 0.42, 307.47, 9.61, 0.84, 10.68, stone);
  c.rooftop = rooftop;
  c.box(208.18, podium - 0.31, 302.08, 9.74, 0.74, 0.28, cap);
  c.box(208.18, podium + 0.06, 307.47, 9.62, 0.12, 10.65, "#7a8c50");
  for (const x of [204.12, 212.56]) {
    wall(x, 307.37, 0.49, 10.43, podium - 0.67);
    c.box(x, podium + 0.27, 307.47, 0.29, 0.54, 10.65, cap);
  }
  const ceiling = podium - 0.86;
  c.box(208.32, (ceiling + floor) / 2 - 0.15, 311.79, 8.19, ceiling - floor + 0.3, 0.25, metal);
  for (let j = 0; floor + j * 0.22 < ceiling; j++)
    c.box(208.32, floor + j * 0.22, 311.63, 8.19, 0.031, 0.084, "#727777");
  for (const z of [303.35, 306.6, 309.85])
    c.box(208.32, ceiling - 0.045, z, 2.12, 0.09, 0.29, "#fbf4d6");
  c.lot = lot;
  c.base = base;
  c.seed = seed;
}
