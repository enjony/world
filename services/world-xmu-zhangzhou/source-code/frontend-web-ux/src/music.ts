import { Pieces, Finish as F, white, stone, dark, trim } from "./kit";
import { local, type Wing } from "./survey";

// The proscenium faces uphill (local -Z). Each arch is a hollow Sculta
// cross-section, scaled to the station used in the canopy loft.
export function musicPlaza(b: Pieces, p: Wing) {
  const red = 0xaa3047,
    rail = 0x9dabb0,
    frame = 0x571e2c;
  b.frame(p);
  b.put("drum", 0, 0.13, 0.28, 34.8, 1.02, 22, 0x373b42, F.Stone);
  b.put("drum", 0, 0.69, 0.28, 35.23, 0.14, 22.45, 0x986652, F.Timber);
  b.put("vault", 0, p.h + p.rise / 2, 0, p.w, p.rise, p.d, red, F.Steel);
  const stations = [
    [-0.5, 1, 0.84],
    [-0.28, 0.998, 0.96],
    [0, 0.979, 1],
    [0.32, 0.927, 0.954],
    [0.5, 0.843, 0.82],
  ] as const;
  for (const [v, s, h] of stations) {
    b.put(
      "rib",
      0,
      p.h - 0.23 + p.rise * h * 0.515,
      v * p.d,
      p.w * s + 0.42,
      p.rise * h * 1.03,
      0.32,
      frame,
      F.Steel,
    );
  }
  // Closed service volume and a recessed screen below the vault.
  b.box(0, 3.27, 5.38, 25.6, 5.06, 5.36, 0xd7d1bf);
  b.box(0, 6.01, 5.4, 25.7, 0.57, 5.64, trim);
  b.box(0, 4.46, 2.53, 11.63, 7.48, 1.53, stone);
  b.box(0, 4.78, 1.72, 10.23, 5.82, 0.34, 0x262127, F.Steel);
  for (const s of [-1, 1]) {
    b.box(8.1 * s, 2.41, 2.61, 2.32, 3.4, 0.31, dark);
    b.box(11.9 * s, 3.79, 0.49, 1.65, 6.1, 4.9, white);
    for (const [v, k] of stations) {
      const x = s * k * p.w * 0.5,
        z = p.d * v;
      b.box(x, 0.31, z, 0.86, 1.2, 0.86, trim, F.Stone);
      b.post(x, 1.54, z, 0.44, 2.01, frame);
      b.put("drum", x, 1.96, z, 0.76, 0.4, 0.76, 0x895e5e, F.Steel);
    }
  }
  b.tier(1);
  for (let j = 1; j < 16; j++) {
    const a = (j * Math.PI) / 16;
    for (let k = 1; k < stations.length; k++) {
      const [z0, w0, h0] = stations[k - 1]!,
        [z1, w1, h1] = stations[k]!;
      const dx = (w1 - w0) * p.w * 0.5 * Math.cos(a);
      const dz = (z1 - z0) * p.d;
      const dy = (h1 - h0) * p.rise * Math.sin(a);
      const length = Math.hypot(dx, dz, dy);
      b.box(
        (w0 + w1) * p.w * 0.25 * Math.cos(a),
        p.h + (h0 + h1) * p.rise * 0.5 * Math.sin(a),
        (z0 + z1) * 0.5 * p.d,
        0.116,
        0.128,
        length + 0.12,
        frame,
        F.Steel,
        Math.atan2(dx, dz),
        -Math.asin(dy / length),
      );
    }
  }
  for (let i = -4; i <= 4; i++) {
    b.box(i * 2.4, 6.47, -1, 0.42, 0.6, 0.55, 0x302b32, F.Steel);
    b.box(i * 2.4, 6.41, -1.29, 0.27, 0.26, 0.06, i % 2 ? 0xf59b72 : 0xc6ceff, F.Lamp);
  }
  // A balustrade wraps the elliptical stage lip, dipping down to the water.
  for (let j = -23; j < 23; j++) {
    const a = (j * Math.PI) / 46,
      c = ((j + 1) * Math.PI) / 46;
    const x = 17.44 * Math.sin(a),
      z = 0.28 - 11.21 * Math.cos(a);
    const dx = 17.44 * Math.sin(c) - x,
      dz = 0.28 - 11.21 * Math.cos(c) - z;
    b.post(x, 1.04, z, 0.055, 0.83, rail);
    for (const y of [0.9, 1.38])
      b.box(
        x + dx / 2,
        y,
        z + dz / 2,
        Math.hypot(dx, dz) + 0.02,
        0.057,
        0.05,
        white,
        F.Steel,
        Math.atan2(-dz, dx),
      );
  }
  b.tier(2);
  for (let j = 0; j < 7; j++) {
    const u = j / 7,
      r = 20.8 + j * 1.88;
    for (const s of [-1, 1])
      for (let k = 0; k < 15; k++) {
        const angle = s * (0.092 + k * 0.069);
        const at = local(p, r * Math.sin(angle), -r * Math.cos(angle));
        b.frame({ ...at, yaw: p.yaw - angle }, 2);
        b.box(0, 0.15 + u * 0.06, 0, 0.067 * r, 0.3, 0.64, 0xcab69a, F.Stone);
        b.box(0, 0.321 + u * 0.06, 0, 0.068 * r, 0.073, 0.71, 0xe5d9be, F.Stone);
      }
  }
}
