import { type Vec, bank, transform } from "./geography";
import { frame, tone } from "./mesh";
import { Wood } from "./finishes";
import type { Work } from "./workshop";

// Planked Wupeng launch with a timber passenger canopy. The keel
// is below the local waterline, the gunwales rise towards both ends.
export function boat(b: Work, z: number, moor: number, reverse: boolean) {
  const { center, west, east } = bank(z);
  // At a widening, a boat tied to the bank follows the quay, even when
  // the opposite shore bends away and turns the channel centreline.
  const side = moor > 0 ? "east" : "west";
  const a = Math.atan2(9, bank(z + 4.5)[side] - bank(z - 4.5)[side]) + (reverse ? Math.PI : 0);
  const x = center + moor * ((east - west) * 0.5 - 1.47);
  const { at, box } = frame(b, x, z, a);
  const wood = 0x74462b,
    outer = 0x3e2a1d,
    brass = 0xc5813a;
  const base = -1.08;
  const curve = (u: number) => 0.38 + 0.255 * (Math.abs(u) / 4) ** 3;
  const cap = (u: number) => 1.035 - 0.63 * (Math.abs(u) / 4) ** 3.4;
  const p = (u: number, h: number, v: number): Vec => at(u, base + h, v);
  b.surface = Wood;
  for (let j = 0; j < 24; j++) {
    const s = j / 3 - 4,
      t = (j + 1) / 3 - 4;
    const q = (u: number, k: number, y: number) => p(u, curve(u) + y, k * cap(u));
    b.quad(
      q(s, -1, -0.098),
      q(s, 1, -0.098),
      q(t, 1, -0.098),
      q(t, -1, -0.098),
      tone(wood, 0.74 + 0.085 * (j % 6)),
    );
    for (const k of [-1, 1]) {
      const section = (u: number, m: number) =>
        p(u, curve(u) - 0.956 * (1 - m), k * cap(u) * (0.67 + 0.33 * m));
      for (let i = 0; i < 4; i++)
        b.quad(
          section(s, i / 4),
          section(t, i / 4),
          section(t, (i + 1) / 4),
          section(s, (i + 1) / 4),
          i === 3 ? wood : outer,
        );
      b.beam(q(s, k, 0), q(t, k, 0), 0.112, 0.135, outer);
      b.beam(q(s, k, -0.117), q(t, k, -0.117), 0.057, 0.035, brass);
    }
  }
  for (const s of [-1, 1]) {
    box(3.989 * s, base + 0.219, 0, 0.11, 0.81, 0.798, 0x42291a);
    box(3.97 * s, base + 0.61, 0, 0.125, 0.104, 0.83, 0x8d6342);
    box(-0.15, base + 0.49, s * 0.86, 4.73, 0.37, 0.084, wood);
    box(-0.15, base + 0.669, s * 0.57, 4.55, 0.087, 0.494, 0x855137);
    box(-0.15, base + 0.979, s * 0.836, 4.73, 0.109, 0.089, 0x7a4529);
    box(-0.15, base + 1.901, s * 0.87, 4.73, 0.145, 0.128, wood);
    for (let k = 0; k < 6; k++) {
      const u = -2.45 + k * 0.917;
      box(u, base + 1.16, s * 0.843, 0.089, 1.67, 0.094, outer);
      if (k % 2 === 0) box(u, base + 1.13, s * 0.876, 0.025, 1.28, 0.064, 0xad7039);
      if (k < 5)
        for (let n = 1; n < 4; n++)
          box(u + n * 0.224, base + 0.81, s * 0.836, 0.044, 0.3, 0.043, wood);
    }
    // Rounded woven canopy, seams follow the arch over the passenger bay.
    for (let i = 0; i < 6; i++) {
      const e = (u: number, t: number) => p(u, 2.18 - 0.226 * t * t, s * t * 1.043);
      const start = i / 6,
        end = (i + 1) / 6;
      b.quad(
        e(-2.66, start),
        e(-2.66, end),
        e(2.31, end),
        e(2.31, start),
        i % 2 ? 0x896343 : 0x926d45,
      );
      for (const u of [-2.63, -1.419, -0.18, 1.055, 2.29])
        b.beam(e(u, start), e(u, end), 0.057, 0.049, outer);
    }
    for (const u of [-2.36, 2.042]) b.lantern(p(u, 1.95, s * 0.682), 0.419);
  }
  // A long sculling oar laid diagonally over the stern.
  b.beam(p(-3.65, 0.65, -0.37), p(-0.2, 0.946, 0.436), 0.066, 0.078, 0xbd854a);
  b.beam(p(-3.88, 0.63, -0.43), p(-3.17, 0.695, -0.27), 0.189, 0.062, wood);
  for (const u of [-3, 3]) {
    const [dx, dz] = transform(x, z, a, u, 0);
    b.pole(dx, base + 0.403, dz, 0.079, 0.28, outer, 9);
  }
}
