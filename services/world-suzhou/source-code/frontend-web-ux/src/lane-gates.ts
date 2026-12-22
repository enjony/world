import { Lime, Rock, Tile, Wood } from "./finishes";
import { bank, bridges, type Bridge } from "./geography";
import { frame, tone } from "./mesh";
import { gable } from "./roofs";
import type { Work } from "./workshop";

// The two residential ends of the walking route. Use the same eight-metre
// spans as the boundary wall. These are inferred, closed courtyard doors.
function plan(q: Bridge) {
  const z = 8 * Math.floor((q.z + Math.tan(q.axis) * (bank(q.z).west - 18.49 - q.x)) / 8);
  const a = bank(z).west - 18.49;
  const b = bank(z + 8).west - 18.49;
  const tall = q.id === 838938432;
  return {
    id: q.id,
    x: (a + b) / 2,
    z: z + 4,
    angle: Math.atan2(-8, a - b),
    width: Math.hypot(a - b, 8),
    eaves: tall ? 3.44 : 3.18,
    wood: tall ? 0x653023 : 0x462922,
  };
}
export const laneGates = [plan(bridges[0]!), plan(bridges[2]!)];

export function laneGate(b: Work, gate: (typeof laneGates)[number], detail: boolean) {
  const { x, z, angle, width, eaves, wood, id } = gate;
  const { box, at } = frame(b, x, z, angle);
  const stone = 0x72736b;
  const half = width / 2;
  const plaster = 0xe3e0d1;
  // No backing quad under the joinery. The narrow window reveals go
  // through both faces, so the rear court remains visible from the lane.
  for (const side of [-1, 1]) {
    const panel = (a: number, c: number, low: number, high: number) =>
      box(side * (a + c) * 0.5, (low + high) * 0.5, 0, c - a, high - low, 0.26, plaster);
    b.surface = Lime;
    panel(1.4, 2.04, 0.31, 2.61);
    panel(3.22, half, 0.31, 2.61);
    panel(2.04, 3.22, 0.31, 0.94);
    panel(2.04, 3.22, 2.12, 2.61);
    b.surface = Tile;
    box((side * (half + 1.4)) / 2, 2.63, 0, half - 1.4, 0.21, 0.536, 0x42474a);
    b.surface = Rock;
    box((side * (half + 1.4)) / 2, 0.151, 0, half - 1.4, 0.338, 0.32, stone);
    const centre = 2.63 * side;
    for (const k of [-1, 1]) {
      box(centre, 1.53 + k * 0.59, 0, 1.42, 0.101, 0.355, stone);
      box(centre + k * 0.59, 1.53, 0, 0.109, 1.084, 0.306, stone);
    }
    // Small diamonds at Zhong'an, broader openings at Daru Lane.
    const grid = id === 838938432 ? 3 : 2;
    const cell = 1.088 / grid;
    for (let i = 0; i < grid; i++) {
      const u = centre + (i + 0.5) * cell - 0.544;
      if (i) box(u - cell / 2, 1.53, 0, 0.042, 1.09, 0.112, stone);
      if (!detail) continue;
      for (let j = 0; j < grid; j++) {
        const y = 1.53 + (j + 0.5) * cell - 0.544;
        for (const sign of [-1, 1]) {
          const tip = at(u, y + sign * 0.5 * cell, 0);
          for (const k of [-1, 1]) b.beam(tip, at(u + k * 0.5 * cell, y, 0), 0.085, 0.036, stone);
        }
      }
    }
    // Projecting stone jambs, timber lining and recessed door leaves.
    box(1.16 * side, 0.204, 0, 0.58, 0.432, 0.406, stone);
    box(1.16 * side, 1.453, -0.018, 0.48, 2.074, 0.377, 0x949389);
    b.surface = Wood;
    box(0.898 * side, 1.302, 0.018, 0.147, 2.316, 0.219, 0x38251d);
    box(0.414 * side, 1.31, -0.079, 0.828, 2.31, 0.092, wood);
    if (detail) {
      for (let i = 0; i < 5; i++)
        box(
          (i + 0.5) * side * 0.165,
          1.295,
          -0.014,
          0.159,
          2.241,
          0.052,
          tone(wood, 0.87 + (i % 3) * 0.11),
        );
      for (const y of [0.36, 1.15, 2.17])
        box(0.411 * side, y, 0.034, 0.831, 0.088, 0.054, 0x3a241c);
      const u = 0.142 * side;
      box(u, 1.163, 0.075, 0.122, 0.153, 0.04, 0x84633a);
      const ring = (i: number) =>
        at(
          u + 0.072 * Math.cos((i * Math.PI) / 6),
          1.101 + 0.079 * Math.sin((i * Math.PI) / 6),
          0.103,
        );
      for (let i = 0; i < 12; i++) b.beam(ring(i), ring(i + 1), 0.021, 0.023, 0xbb8c4a);
    }
  }
  b.surface = Rock;
  box(0, 0.086, 0, 1.762, 0.19, 0.398, stone);
  box(0, 2.466, 0, 2.927, 0.215, 0.415, 0x777974);
  box(0, (2.56 + eaves) / 2, -0.026, 2.8, eaves - 2.56, 0.303, 0xa5a398);
  b.surface = Wood;
  box(0, eaves - 0.307, 0, 3.05, 0.179, 0.503, 0x3e2b22);
  if (detail) {
    for (const side of [-1, 1]) {
      const u = side * 1.216;
      box(u, eaves - 0.304, 0.295, 0.101, 0.124, 0.662, wood);
      b.lantern(at(u, eaves - 0.36, 0.53), 0.66);
    }
    b.surface = Rock;
    const y = (2.56 + eaves - 0.396) / 2;
    const n = Math.floor(1.232 / (eaves - 2.56 - 0.396));
    for (let i = -n; i <= n; i++) {
      const mid = (i * 2.42) / (2 * n + 1);
      for (const sign of [-1, 1])
        for (const k of [-1, 1])
          b.beam(
            at(mid, y + k * (y - 2.56) * 0.81, 0.144),
            at(mid + (sign * 1.21) / (2 * n + 1), y, 0.144),
            0.062,
            0.037,
            stone,
          );
    }
  }
  gable(b, { x, z, angle, width: 3.46, height: eaves, depth: 1.14, id }, detail, "awning");
}
