import { beachPromenade } from "./baicheng-coast";
import { distanceToSegment } from "./geography";
import { tunnelYaw, tunnelZ } from "./relief";

// The visual deck is not a wall for players. Keep visitors on the sand
// outside its rails and supports, even if a bicycle makes them step aside.
export function besidePromenade(x: number, z: number, margin: number) {
  for (let i = 1; i < beachPromenade.length; i++) {
    const a = beachPromenade[i - 1]!,
      b = beachPromenade[i]!;
    if (x < a[0] - margin - 2.3 || x > b[0] + margin + 2.3) continue;
    if (distanceToSegment(x, z, a, b) < 2.3 + margin) return true;
  }
  return false;
}

// The two sides of a walk meet in a half-circle. Distance is measured
// along that curve, so a change of direction never reflects a whole body.
type Place = "avenue" | "sand" | "campus" | "qunxian" | "tunnel";
function walk(
  place: Place,
  x: number,
  z: number,
  yaw: number,
  span: number,
  radius: number,
  count: number,
) {
  return {
    place,
    x,
    z,
    dx: Math.sin(yaw),
    dz: -Math.cos(yaw),
    span,
    radius,
    count,
    half: span + Math.PI * radius,
  };
}

export type Walk = ReturnType<typeof walk>;

// Ground coordinates in metres. In particular, the outer arches at Danan
// have planters, and the retractable fence narrows the central opening.
export const routes = [
  walk("avenue", -704.8, -488.0, 1.968, 67, 0.61, 6),
  walk("avenue", -701.7, -495.4, 1.968, 67, 0.61, 6),
  walk("avenue", -618.68, -449.12, 2.025, 55, 0.64, 6),
  walk("avenue", -618.1, -458.3, 2.025, 67, 0.64, 6),
  // The shore bends sharply beyond the eastern end. Keep visitors on the
  // dry side and vary walk lengths, orientations and group sizes.
  walk("sand", -217, 294.2, 1.79, 52, 1.8, 12),
  walk("sand", -223.66, 269.95, 2.04, 42, 1.32, 11),
  walk("sand", -200, 277, 2.01, 33, 1.7, 9),
  walk("sand", -166, 290, 1.89, 48, 1.58, 12),
  walk("sand", -160.56, 314.91, 1.94, 51, 1.75, 12),
  walk("sand", -121, 316.06, 2.27, 47, 1.7, 12),
  walk("sand", -94.81, 329.41, 2.09, 37.72, 1.62, 10),
  walk("sand", -91.68, 353.31, 2.05, 40, 2.25, 10),
  walk("sand", -211, 301, 1.78, 42, 1.39, 10),
  walk("sand", -113.23, 350.78, 2.22, 20.24, 1.26, 7),
  walk("sand", -293.16, 270.56, 1.71, 40, 1.47, 11),
  walk("sand", -334, 259, 1.81, 46, 1.53, 10),
  walk("campus", -745.8 - 2.12 * 0.39, -510 + 2.12 * 0.92, 1.972, 20, 0.44, 6),
  walk("campus", -745.8 + 2.12 * 0.39, -510 - 2.12 * 0.92, 1.972, 20, 0.44, 5),
  walk("campus", -1162, -303.76, 2.026, 10, 0.86, 6),
  walk("campus", -1160.61, -313.12, 2.026, 8, 0.82, 5),
  walk("campus", -277.16, 145.27, 3.026, 10, 0.86, 5),
  walk("campus", -289, 145, 3.026, 9, 0.86, 4),
  walk("campus", -725, 57.2, 1.765, 26, 0.93, 7),
  walk("campus", -713, 52, 1.765, 17, 0.93, 5),
  walk("campus", -706.26, -314.77, -1.15, 13, 0.87, 5),
  walk("campus", -492.05, -100.66, 1.75, 11, 0.79, 6),
  walk("campus", -495, -92, 1.75, 11, 0.89, 5),
  walk("campus", -493.61, -109.88, 1.75, 7.36, 0.8, 6),
  walk("campus", 883, -220, 0.96, 15, 0.82, 6),
  walk("campus", 855, -199, 0.966, 12, 0.91, 5),
  walk("campus", 801, 491, 1.52, 43, 0.96, 7),
  walk("campus", 243.07, 221.5, 1.6, 14, 0.94, 4),
  walk("campus", 467.9, 318, 1.6, 12, 0.83, 3),
  walk("qunxian", -993.58, -210.27, 1.13, 18, 0.98, 6),
  // Stay inside the portals and the black and yellow kerbs. Leave the
  // centre of the bore to people on bikes, including at the turns.
  walk("tunnel", 303.5, tunnelZ(303.5) - 2.1, Math.PI / 2 - tunnelYaw, 990, 0.67, 25),
  walk("tunnel", 303.5, tunnelZ(303.5) + 2.1, Math.PI / 2 - tunnelYaw, 990, 0.67, 24),
];

export function onWalk(
  lane: Walk,
  distance: number,
  point: { x: number; z: number; fx?: number; fz?: number },
) {
  const { span, radius, half, dx, dz } = lane;
  const arc = distance % (half * 2);
  const sign = arc < half ? 1 : -1;
  const u = arc < half ? arc : arc - half;
  const turn = Math.max(0, (u - span) / radius);
  const c = Math.cos(turn) * sign,
    s = Math.sin(turn) * sign;
  const along = sign * (Math.min(u, span) - span * 0.5) + radius * s;
  const across = radius * c;
  point.fx = dx * c + dz * s;
  point.fz = dz * c - dx * s;
  point.x = lane.x + dx * along - dz * across;
  point.z = lane.z + dz * along + dx * across;
}
