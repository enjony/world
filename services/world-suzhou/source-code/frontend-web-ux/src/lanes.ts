import { sample, transform, bridges, type Vec } from "./geography";
import { tree, shrub, type Leaves } from "./foliage";
import { approachTrees, terraceFrame } from "./walking";
import { frame } from "./mesh";
import { Lime, Rock, Tile, Wood } from "./finishes";
import { courtyard } from "./courts";
import { laneGate, laneGates } from "./lane-gates";
import { lanePanel } from "./lane-plan";
import type { Work } from "./workshop";

function parasol(b: Work, o: Vec, r: number, seed: number) {
  const [x, y, z] = o;
  b.surface = Wood;
  b.pole(x, y, z, 0.041, 2.566, 0x512c22, 9);
  b.pole(x, y + 2.59, z, 0.051, 0.108, 0x3b1e16, 9);
  const p = (i: number, w: number, h: number): Vec => [
    x + w * r * Math.cos((i * Math.PI) / 4),
    y + h,
    z + w * r * Math.sin((i * Math.PI) / 4),
  ];
  for (let i = 0; i < 8; i++) {
    const fabric = i % 2 ? 0x872038 : 0x9d2c40;
    b.tri(p(i, 0, 2.662), p(i + 1, 0.34, 2.512), p(i, 0.34, 2.512), fabric);
    b.quad(p(i, 0.34, 2.512), p(i + 1, 0.34, 2.512), p(i + 1, 1, 2.18), p(i, 1, 2.18), fabric);
    b.quad(p(i, 1, 2.18), p(i + 1, 1, 2.18), p(i + 1, 1, 2.102), p(i, 1, 2.102), 0x6c2233);
    b.beam(p(i, 0, 2.593), p(i, 1, 2.151), 0.034, 0.035, 0x543229);
  }
  b.pole(x, y + 0.7, z, 0.604, 0.08, 0x94613b, 14);
  for (let i = 0; i < 4; i++) {
    const [u, v] = transform(x, z, seed + (i * Math.PI) / 2, 0.882, 0);
    b.pole(u, y, v, 0.119, 0.38, 0x66402d, 8, 0.083);
    b.pole(u, y + 0.377, v, 0.222, 0.085, 0x976235, 12);
  }
}

export const terrace = [
  [-77.52, -232.33],
  [-77.99, -229.37],
] as const;
export function riverTerrace(b: Work, leaves: Leaves) {
  const { at, box } = frame(b, terraceFrame.x, terraceFrame.z, terraceFrame.angle);
  b.surface = Rock;
  box(0, 0.08, 0.531, 7.35, 0.152, 2.456, 0x9b9991);
  for (const s of [-1, 1]) {
    b.surface = Lime;
    box(s * 3.52, 0.55, 0.321, 0.233, 1.1, 2.959, 0xe8dece);
    b.surface = Tile;
    box(s * 3.52, 1.155, 0.321, 0.271, 0.137, 3.02, 0x383a3a);
  }
  for (let i = 0; i < 7; i++) {
    b.surface = Rock;
    box(i * 1.125 - 3.376, 0.524, 1.55, 0.141, 0.825, 0.141, 0x888883);
    shrub(leaves, at(i * 1.125 - 3.376, 0.324, 1.448), 0.709, 105 + i);
    leaves.spray(at(i * 1.125 - 3.376, 0.617, 1.607), i * 0.27, 2.736, 0.8, 1.155, 0x8b9e43, true);
  }
  for (const h of [0.38, 0.716]) box(0, h, 1.55, 6.829, 0.092, 0.102, 0x776b59);
  for (const [x, z] of terrace) parasol(b, [x, 0.156, z], 1.253, 3);
  b.plaque("茶楼", at(3.137, 2.099, -0.213), terraceFrame.angle, 0.425, 1.253, false);
}

export function lanes(b: Work, leaves: Leaves, start: number, detail: boolean, plant = tree) {
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const u = start + k * 8;
      const { x, a, id, rear } = lanePanel(u, side);
      const wall = (t: number, y: number): Vec => [x + (a - x) * t, y, u + 8 * t];
      const gate = side < 0 && laneGates.find((g) => g.z === u + 4);
      if (gate) laneGate(b, gate, detail);
      else {
        b.surface = Lime;
        b.quad(wall(0, 0), wall(1, 0), wall(1, 2.605), wall(0, 2.605), 0xe3e0cd, 0x858478);
        b.surface = Tile;
        b.beam(wall(0, 2.63), wall(1, 2.63), 0.536, 0.21, 0x42474a);
        b.surface = Rock;
        b.beam(wall(0, 0.162), wall(1, 0.162), 0.32, 0.339, 0x777268);
      }
      courtyard(b, rear, detail);
      if (k === 1 || bridges.some((q) => Math.abs(q.z - u - 4) < 4)) {
        plant(b, leaves, x + side * 2.315, u + 3.23, id, 0.96 + 0.44 * sample(id + 3), false, true);
      }
      if (detail) {
        for (let n = 1; n <= 5; n++) {
          if (gate && n >= 2 && n <= 4) continue;
          const r = wall(n / 6, 0.013);
          r[0] -= 0.5 * side;
          shrub(leaves, r, 0.74 + sample(n + id) * 0.614, n + id);
        }
      }
    }
  }
  // Plant a garden tree behind each bridge approach. It remains outside
  // the clear width of the walkway, including the parapet returns.
  for (const { x, z, id, bridgeZ, size, lean } of approachTrees) {
    if (bridgeZ < start || bridgeZ >= start + 32) continue;
    plant(b, leaves, x, z, id, size, false, !detail, lean);
    for (let k = 0; k < 6; k++)
      shrub(leaves, [x + Math.cos(k) * 0.692, 0.02, z + Math.sin(k) * 0.758], 0.94, k + id);
  }
}
