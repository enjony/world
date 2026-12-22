import { monumentZ, colonnades, arcadeBays } from "./survey";
import { Pieces, Finish as F, dark, trim, stone, white } from "./kit";

// Keep the planter volumes with their walk clearances. These spots flank the
// steps, the central monument and the inside edge of the palm allée.
export const beds = ([-1, 1] as const).flatMap((s) => [
  { x: s * 11.08, z: 114.9, w: 13.46, d: 1.25, h: 0.39 },
  { x: s * 10.1, z: 3.68, w: 8.6, d: 2.01, h: 3.71 },
  { x: s * 23.56, z: 2.12, w: 15.4, d: 1.85, h: 3.68 },
  ...Array.from({ length: 5 }, (_, n) => ({
    x: s * 38.68,
    z: 44 + n * 16.84,
    w: 3.53,
    d: 13.41,
    h: 0.25,
  })),
]);
const accent = 0x5d4634;
export function details(b: Pieces) {
  b.frame(undefined, 1);
  for (const { x, z, w, d, h } of beds) {
    const tall = h > 3;
    const height = tall ? h - 3.06 : h;
    const terrace = h - height;
    b.box(x, terrace + height * 0.5, z, w, height, d, 0x968474, F.Stone);
    b.box(x, h - 0.059, z, w + 0.14, 0.107, d + 0.14, 0xd3c5ac, F.Stone);
    b.box(x, h + 0.006, z, w - 0.087, 0.048, d - 0.087, 0x49392b, F.Stone);
    if (tall) {
      b.box(x, h - 0.21, z, w + 0.086, 0.06, d + 0.086, trim);
      for (let i = 0; i < 9; i++)
        b.box(
          x + w * ((i + 0.5) / 9 - 0.5),
          h - 0.42,
          z + d * 0.5,
          w / 9 - 0.042,
          0.209,
          0.052,
          0xb2a799,
          F.Stone,
        );
    }
  }
  // Gallery photo 40. A cream ceiling with red brick arches, lanterns,
  // framed notices and small angled wall lamps above the opening level.
  for (const [a, end, z] of colonnades) {
    const half = (a + end) / 2;
    b.box(half, 0.018, z, end - a, 0.036, 3.73, 0xb7a697, F.Stone);
    for (const side of [-1, 1]) {
      b.box(half, 0.044, z + side * 1.484, end - a, 0.032, 0.132, 0x624f44, F.Stone);
      b.box(half, 0.041, z + side * 1.35, end - a, 0.027, 0.04, 0x755e52, F.Stone);
      // A glazed lobby closes each end below the teaching wing sill.
      const edge = side > 0 ? end : a;
      b.box(edge, 0.098 + 1.52, z, 0.21, 3.04, 3.59, 0x243336, F.Glazing);
      for (let i = -2; i <= 2; i++)
        b.box(edge - side * 0.128, 1.588, z + i * 0.862, 0.114, 3.08, 0.095, accent, F.Steel);
      for (const h of [0.18, 2.36, 3.07])
        b.box(edge - side * 0.128, h, z, 0.115, 0.131, 3.56, accent, F.Steel);
      for (const k of [-1, 1])
        b.box(edge - side * 0.207, 1.16, z + 0.157 * k, 0.113, 0.716, 0.058, 0xb29666, F.Steel);
      b.box(edge - side * 0.18, 3.254, z, 0.25, 0.28, 3.61, 0xffedcb, F.Paint);
    }
    for (const [i, bay] of arcadeBays(a, end).entries()) {
      const { x, center, pitch, closed } = bay;
      for (const s of [-1, 1]) {
        const edge = z + s * 1.86;
        if (closed) {
          b.post(center, 1.978, edge, 0.239, 2.16, 0xede3cb, F.Stone);
          b.post(center, 1.017, edge, 0.275, 0.123, 0xded6c3, F.Stone);
          b.box(center, 2.978, edge, 0.32, 0.124, 0.31, white, F.Stone);
          b.box(center, 0.929, edge, pitch - 0.35, 0.08, 0.32, trim, F.Stone);
          b.box(center, 0.136, edge, pitch - 0.31, 0.19, 0.36, 0x743823, F.Brick);
          b.box(center, 0.781, edge, pitch - 0.14, 0.106, 0.476, 0x887866, F.Stone);
        }
        if (i % 2 === 0) {
          b.box(x, 2.496, edge - s * 0.22, 0.19, 0.31, 0.061, accent, F.Steel);
          b.box(x, 2.49, edge - s * 0.33, 0.064, 0.06, 0.23, dark, F.Steel);
          b.put("cone", x, 2.63, edge - s * 0.453, 0.25, 0.23, 0.25, 0xffe5af, F.Lamp);
          b.put("drum", x, 2.497, edge - s * 0.453, 0.224, 0.063, 0.224, accent, F.Steel);
        }
        if (i % 3 === 1) {
          b.box(x, 1.857, edge - s * 0.25, 0.391, 0.768, 0.058, 0x4e2d1f, F.Timber);
          b.box(x, 1.857, edge - s * 0.284, 0.353, 0.72, 0.013, 0xfff0d9, F.Paint);
          b.box(x, 2.522, edge - s * 0.239, 0.018, 0.593, 0.015, 0x493a30, F.Steel);
        }
      }
      if (i % 2 === 0) {
        b.put("ring", center, 2.786, z, 0.732, 0.047, 0.732, accent, F.Steel);
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const dx = 0.321 * Math.sin(a),
            dz = 0.321 * Math.cos(a);
          b.box(center + dx * 0.5, 2.789, z + dz * 0.5, 0.034, 0.034, 0.323, accent, F.Steel, a);
          b.post(center + dx, 2.877, z + dz, 0.051, 0.186, accent, F.Steel);
          b.put("cone", center + dx, 2.984, z + dz, 0.133, 0.14, 0.133, 0xffe5ad, F.Lamp);
        }
      }
    }
  }
  // Drainage slots and nosings on the broad stair. Smaller contacts are
  // local to the near tier. They do not change the measured envelope.
  b.tier(2);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = s * (1.4 + 1.1 * i);
      b.box(x, 3.062, 5.6, 1.053, 0.016, 0.185, dark, F.Steel);
      for (let j = -3; j <= 3; j++)
        b.box(x + 0.141 * j, 3.075, 5.6, 0.04, 0.018, 0.183, stone, F.Steel);
    }
    b.box(s * 4.4, 3.09, 6.7, 0.17, 0.058, 3.1, white, F.Stone);
  }
  b.tier(0);
}

export function dais(b: Pieces) {
  const z = monumentZ;
  b.frame();
  b.put("slab", 0, 0.089, z, 3.04, 0.178, 2.88, 0xcdbfac, F.Stone);
  b.put("slab", 0, 0.225, z, 2.19, 0.14, 2.14, 0xd9d3ca, F.Stone);
  b.put("plinth", 0, 1.98, z, 1.91, 3.42, 1.84, 0xf2f0e7, F.Stone);
  b.put("slab", 0, 3.713, z, 1.85, 0.064, 1.78, 0xe7e1d7, F.Stone);
  b.put("plinth", 0, 3.781, z, 1.42, 0.084, 1.3, 0x443a32, F.Steel);
}
