import { type Pose } from "./survey";

// Reprojected bank-to-bank alignments. Only the endpoints and approximate
// widths can be read from the illustration. Heights and structure are inferred.
export type Crossing = Pose & {
  label: string;
  width: number;
  length: number;
  crown: number;
  timber: boolean;
  bays: number;
  a: number;
  b: number;
};
function span(
  label: string,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  width: number,
  crown: number,
  timber: boolean,
): Crossing {
  const length = Math.hypot(x2 - x1, z2 - z1);
  return {
    label,
    x: (x1 + x2) / 2,
    z: (z1 + z2) / 2,
    yaw: Math.atan2(z1 - z2, x2 - x1),
    width,
    length,
    crown,
    timber,
    bays: 2 * Math.ceil(length / 4.8),
    a: (x2 - x1) / length,
    b: (z2 - z1) / length,
  };
}

export const crossings = [
  span("西汊步桥", -184.8, -292.3, -141.6, -298.2, 3.55, 0.87, false),
  span("东汊步桥", -43.8, -277.4, 9.2, -305.2, 4.22, 1.08, false),
  span("西汊木栈一", -190.6, -331.5, -168.3, -335.5, 2.58, 0.37, true),
  span("西汊木栈二", -195.1, -351.6, -172.8, -355.9, 2.58, 0.37, true),
  span("西汊木栈三", -204.6, -369.4, -179.7, -377.5, 2.58, 0.41, true),
  span("西汊木栈四", -217.4, -390.9, -193.3, -402.3, 2.58, 0.42, true),
];

export function deckHeight(p: Crossing, x: number) {
  const k = (2 * x) / p.length;
  return 0.058 + p.crown * Math.max(0, 1 - k * k);
}

// Exact height on each inclined chord shared by the visual, bicycle and
// walking geometry. Preserve the water underneath for reflections and shores.
export function crossingLevel(x: number, z: number) {
  if (z > -272 || z < -409 || x < -225 || x > 15) return undefined;
  for (const p of crossings) {
    const dx = x - p.x,
      dz = z - p.z;
    if (Math.abs(dx * p.b - dz * p.a) > p.width * 0.5) continue;
    const along = dx * p.a + dz * p.b;
    if (Math.abs(along) > p.length * 0.5 + 1e-8) continue;
    const span = p.length / p.bays;
    const index = (along + p.length * 0.5) / span;
    const n = Math.min(p.bays - 1, Math.max(0, Math.floor(index)));
    const start = (n - p.bays * 0.5) * span;
    const t = index - n;
    return (1 - t) * deckHeight(p, start) + t * deckHeight(p, start + span);
  }
  return undefined;
}
