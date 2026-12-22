import { frame } from "./mesh";
import { Wood, Glass, Lime, Rock } from "./finishes";
import { crown, skirt, ivory, glazed, vermilion, walnut, gilt } from "./eaves";
import { Work } from "./workshop";
import { batchBlock, ringOf } from "./blocks";
import type { Block } from "./district-data";
import { lerp, local } from "./geography";
import { galleries } from "./site";

// The gallery enters the north wall off centre. Project its final run
// into the wall frame and divide the space on either side of the door
// into three western bays and two eastern bays.
function northPosts(span: number, origin: { x: number; z: number }, angle: number) {
  const path = galleries[0]!;
  const [a, b] = local(...path.at(-2)!, origin, angle);
  const [u, v] = local(...path.at(-1)!, origin, angle);
  const centre = u - (v * (u - a)) / (v - b);
  const left = centre + span / 12,
    right = centre - span / 12,
    half = span / 2;
  return [
    half,
    lerp(half, left, 1 / 3),
    lerp(half, left, 2 / 3),
    left,
    right,
    (right - half) / 2,
    -half,
  ];
}

// The two-storey timber wing beside the river is visible in DuPuJiangGe1.
// Fit two crossing tiled roofs to the actual T-shaped wall line. Door
// subdivisions, inaccessible elevations and trim are interpretations.
export function southHall([id, , method, flat]: Block) {
  const b = new Work();
  const ring = ringOf(flat);
  b.surface = Lime;
  batchBlock(b, [id, 7.54, method, flat], ivory, 0xd6c8ae);
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i]!,
      [u, v] = ring[(i + 1) % ring.length]!;
    const span = Math.hypot(x - u, z - v);
    const angle = Math.atan2(z - v, x - u);
    const origin = { x: (x + u) * 0.5, z: (z + v) * 0.5 };
    const { box, at } = frame(b, origin.x, origin.z, angle);
    b.surface = Rock;
    box(0, 0.207, 0.04, span + 0.168, 0.414, 0.29, 0x8c8377);
    b.surface = Wood;
    const bays = Math.max(1, Math.round(span / 3.59));
    const posts =
      i === 0
        ? northPosts(span, origin, angle)
        : Array.from({ length: bays + 1 }, (_, k) => span * (0.5 - k / bays));
    for (const h of [3.35, 3.58, 4.67, 6.38, 6.72]) {
      box(0, h, 0.04, span + 0.238, 0.168, 0.212, h === 3.35 ? walnut : vermilion);
    }
    for (const [k, p] of posts.entries()) {
      box(p, 3.71, 0.07, 0.273, 6.808, 0.278, vermilion);
      box(p, 0.406, 0.106, 0.355, 0.246, 0.329, 0xa19a8b);
      box(p, 6.402, 0.173, 0.477, 0.153, 0.432, walnut);
      box(p, 6.578, 0.251, 0.518, 0.16, 0.617, vermilion);
      box(p, 6.715, 0.405, 0.675, 0.083, 0.368, gilt);
      if (k === posts.length - 1) continue;
      const bay = p - posts[k + 1]!;
      const mid = p - bay / 2;
      const door = (i === 0 && k === 3) || (i === 3 && k === 1);
      for (const upper of [false, true]) {
        const w = upper ? bay - 0.43 : door ? bay - 0.52 : bay * 0.53;
        const y = upper ? 5.53 : door ? 1.68 : 2.167;
        const h = upper ? 1.474 : door ? 3.28 : 1.144;
        b.surface = Glass;
        box(mid, y, 0.049, w, h, 0.129, upper ? 0x342122 : 0x442522);
        b.surface = Wood;
        for (const s of [-1, 1]) {
          box(mid, y + (s * h) / 2, 0.112, w + 0.165, 0.103, 0.109, walnut);
          box(mid + (s * w) / 2, y, 0.113, 0.104, h, 0.12, vermilion);
        }
        const divs = Math.ceil(w / (upper ? 0.385 : 0.493));
        for (let j = 1; j < divs; j++)
          box(mid + w * (j / divs - 0.5), y, 0.132, 0.056, h, 0.052, walnut);
        box(mid, y + h * 0.206, 0.128, w, 0.062, 0.07, vermilion);
        if (door && !upper) {
          box(mid, 0.537, 0.131, w, 0.754, 0.099, walnut);
          b.surface = Rock;
          box(mid, 0.115, 0.19, w + 0.384, 0.198, 0.38, 0xaba191);
          b.surface = Wood;
          for (const s of [-1, 1]) box(mid + s * 0.091, 1.4, 0.167, 0.055, 0.307, 0.088, gilt);
        }
        if (upper) {
          for (let j = 0; j < divs; j++) {
            const m = mid + w * ((j + 0.5) / divs - 0.5);
            for (const s of [-1, 1])
              b.beam(
                at(m - (w / divs) * 0.49, y - 0.571, 0.161),
                at(m, y - 0.571 + s * 0.16, 0.161),
                0.047,
                0.041,
                vermilion,
              );
          }
        }
      }
    }
  }
  const [a, c] = ring[0]!,
    [d, e] = ring[1]!;
  const angle = Math.atan2(e - c, d - a);
  // Terminate the lower hip inside the main wing so daylight cannot leak
  // through the valley shared by the two roofs.
  for (const [x, z, rotation, w, r, v, depth, rise, base] of [
    [-3.55, 85.87, angle, 11.38, 8.883, 8.53, 4.46, 3.29, 7.03],
    [-2.78, 100.06, angle + Math.PI / 2, 13.18, 10.594, 6.78, 3.41, 2.88, 6.908],
  ] as const) {
    const { box } = frame(b, x, z, rotation);
    skirt(b, x, z, base, rotation, w, v, r, depth, 1.294, 0.938, "hall");
    box(0, base + 0.622, 0, r * 2, 1.296, depth * 2, glazed);
    crown(b, x, z, base + 1.263, rotation, r + 0.038, depth + 0.052, rise);
  }
  return b;
}
