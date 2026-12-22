import { frame, type Batch } from "../mesh";
import type { Point } from "../geography";
import { gate, localPlan, onSite, quay, worldRing } from "./gate-plan";
import { hallHalf, westEntry } from "./gate-axis";

// Each approach has its own pedestrian polygon. The western promenade is
// between the curved mall facade and Xingyang Street. The lakeside park
// narrows around the water. Leave the two Xinggang Street carriageways open.
const courts = localPlan.forecourts.map(({ way, outline }) => ({ way, path: worldRing(outline) }));
export const courtsPaths = courts.map(({ path }) => path);
// Benoy site plan. The landscaped approaches extend beyond the two mapped
// pedestrian polygons. Do not grow generic infill over these paths or lawns.
// This mask affects estimated boxes only. All surveyed buildings are retained.
export const openSpace = [
  ...courtsPaths,
  worldRing([
    [-104, -142],
    [86, -142],
    [70, -215],
    [25, -285],
    [-97, -289],
  ]),
  worldRing([
    [-154, 207],
    [154, 207],
    [140, 305],
    [-138, 305],
  ]),
];
export function paving(b: Batch, white: boolean, detail: boolean) {
  const start = b.surface;
  const { at } = frame(b, gate.x, gate.z, gate.angle);
  b.surface = 40;
  for (const { way, path } of courts) {
    const mall = way === 539348184;
    // The western plaza also has three OSM pedestrian centre lines.
    // The waterfront paving sits beneath the water and all road meshes.
    b.patch(path, [], mall ? 0.092 : 0.023, white ? 0xe5e3dc : mall ? 0xc5bead : 0xc9bea9);
  }
  const fill = (u: number, v: number, w: number, d: number, h: number, c: number) => {
    b.quad(
      at(u - w / 2, h, v - d / 2),
      at(u - w / 2, h, v + d / 2),
      at(u + w / 2, h, v + d / 2),
      at(u + w / 2, h, v - d / 2),
      white ? 0xdedcd4 : c,
    );
  };
  fill(0, -72, 194, 50, 0.024, 0xb4b3a9);
  fill(0, 0, 58.8, 104, 0.024, 0xadafa7);
  fill(0, 54, 168, 12, 0.024, 0xbcb6aa);
  fill(0, (westEntry + 215.6) / 2, 2 * hallHalf, 215.6 - westEntry, 0.025, 0xc6ba9f);
  fill(0, 211, 78, 10, 0.024, 0xc6ba9f);
  fill(0, 86.5, 124, 14, 0.026, 0xb3ad9e);
  if (!white) {
    // Lawn insets flanking the lake-facing axis and the inner western plaza.
    for (const [u, w] of [
      [-56, 31],
      [16.9, 15.6],
    ] as const)
      fill(u, 260, w, 74, 0.096, 0x8a9d5c);
    for (const [u, w] of [
      [-75, 32],
      [24, 14],
    ] as const)
      fill(u, -214, w, 109, 0.025, 0x8b9c5a);
    for (const x of [-34, -10, 0, 7]) {
      fill(x, 259, 0.61, 87, 0.097, 0x787b75);
      fill(x + 0.55, 259, 0.091, 87, 0.098, 0xeee2cb);
    }
    for (const x of [-50, -44, -36, -18, -9, 9]) fill(x, -221, 0.38, 147, 0.026, 0x81827b);
    for (const x of [-90, -68, -31, -28, 28, 31, 68, 90]) fill(x, -73, 0.51, 45, 0.026, 0x797b75);
    if (detail) {
      for (let i = 0; i < 15; i++) {
        fill(-19, -150 - i * 10, 73, 0.229, 0.028, i % 3 === 0 ? 0x7b817c : 0x9a968a);
        fill(-15, 217 + i * 6, 46, 0.23, 0.099, 0x868377);
      }
      for (let i = 0; i < 8; i++) fill(0, -55 - i * 5.35, 179, 0.171, 0.027, 0x8d8f84);
      for (let j = 0; j < 4; j++)
        fill(0, westEntry + 3 + j * 6, 2 * hallHalf, 0.15, 0.029, 0x807f73);
    }
  }
  b.surface = start;
}

type Feature = [u: number, v: number];
export const planting: Feature[] = [],
  lights: Feature[] = [],
  tubs: Feature[] = [];
for (let i = 0; i < 6; i++) {
  const v = 228 + i * 12.4;
  planting.push([-21.4, v], [14.6, v], [-49, v - 2.4], [-62, v + 2.1]);
  if (i < 5) lights.push([-17.2, v + 4.2], [8.24, v + 4.2]);
}
for (let i = 0; i < 8; i++) {
  const v = -164 - i * 14.5;
  planting.push([-60, v], [22.3, v], [-88, v - 1.9]);
  lights.push([-44.6, v - 3], [10.4, v - 3]);
}
for (const sign of [-1, 1]) {
  for (let i = 0; i < 5; i++) planting.push([sign * (44 + i * 12), -86.4]);
  for (let j = 0; j < 6; j++) tubs.push([sign * 17.8, -26 + 14.6 * j]);
  lights.push([sign * 32.5, -89.7], [sign * 23, -60.6], [sign * 23, 53.8]);
}
// The tree line follows the lakeside shops and breaks for the transverse
// path. Leave a continuous strip between the planted row and the water.
// The northern park has paths radiating out to the water. These are the
// gaps between them, in site coordinates. See the walking test in region.
for (let j = 0; j <= 22; j++) {
  if (j !== 14) planting.push(quay(-51, 229 + 11.5 * j));
}
const grove: [number, number[]][] = [
  [-230, [-172, -194, -216, -260, -282, -304, -370, -392]],
  [-215, [-172, -194, -216, -238, -260, -282, -304, -326, -348, -370, -392, -414]],
  [-200, [-172, -194, -216, -238, -282, -304, -348, -370, -392, -414]],
  [-185, [-172, -194, -216, -238, -282, -304, -326, -348, -370, -392, -414]],
  [-170, [-172, -194, -216, -238, -260, -282, -304, -326, -348, -414]],
  [-155, [-172, -194, -216, -260, -326, -348, -370, -414]],
  [-140, [-172, -194, -282, -304, -326]],
];
for (const [u, row] of grove) for (const v of row) planting.push([u, v]);
export const trees: Point[] = planting.map(([u, v]) => onSite(u, v));
export const fixtures = [...planting, ...lights, ...tubs].map(([u, v], i) => {
  const r = i < planting.length ? 1.18 : i < planting.length + lights.length ? 0.43 : 0.83;
  return worldRing([
    [u - r, v - r],
    [u - r, v + r],
    [u + r, v + r],
    [u + r, v - r],
  ]);
});
