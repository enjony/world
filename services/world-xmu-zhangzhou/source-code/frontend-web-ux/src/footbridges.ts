import { crossings, deckHeight } from "./crossings";
import { Finish as F, type Pieces } from "./kit";

// Keep piers below the lake plane, with the deck split at each post. Local
// X follows the centreline, local Z spans the walkway.
export function footbridges(b: Pieces) {
  for (const p of crossings) {
    const { length, width, bays, timber } = p;
    const span = length / bays;
    const material = timber ? F.Timber : F.Stone;
    const rail = timber ? 0x643924 : 0xb1a694;
    const cap = timber ? 0x8e5133 : 0xd0c4ae;
    const beam = timber ? 0x4d3325 : 0x756d62;
    const slab = timber ? 0.09 : 0.21;
    b.frame(p);
    for (let i = 0; i <= bays; i++) {
      const x = span * (i - bays * 0.5);
      const h = deckHeight(p, x);
      for (const s of [-1, 1]) {
        const z = s * (width / 2 - 0.16);
        if (i % 4 === 0 || i === bays) {
          const w = timber ? 0.22 : 0.48;
          const d = h - slab - 0.13;
          b.box(x, (d - 0.52) / 2, z * 0.78, w, 0.52 + d, w, beam, material);
          if (s === 1) b.box(x, d + 0.054, 0, w + 0.12, 0.17, width - 0.16, beam, material);
        }
        b.tier(1);
        const size = timber ? 0.138 : 0.2;
        b.box(x, h + 0.526, z, size, 1.14, size, rail, material);
        b.box(x, h + 0.13, z, size + 0.084, 0.265, size + 0.084, beam, material);
        b.box(x, h + 1.108, z, size + 0.046, 0.064, size + 0.046, cap, material);
        b.tier(0);
      }
      if (i === bays) break;
      const end = deckHeight(p, x + span);
      const a = Math.atan2(end - h, span);
      const len = Math.hypot(end - h, span);
      const cx = x + span / 2,
        cy = (h + end) * 0.5;
      function bar(
        z: number,
        y: number,
        height: number,
        depth: number,
        color: number,
        finish = material,
      ) {
        b.box(
          cx - y * Math.sin(a),
          cy + y * Math.cos(a),
          z,
          len + 0.002,
          height,
          depth,
          color,
          finish,
          0,
          0,
          a,
        );
      }
      bar(0, -slab / 2, slab, width, timber ? 0x946548 : 0xb3a89c);
      for (const side of [-1, 1]) {
        const z = side * (width / 2 - 0.16);
        bar(z * 0.8, -slab - 0.095, 0.216, 0.19, beam);
        bar(z, 0.057, 0.135, 0.22, rail);
        bar(z, 1.024, 0.108, 0.133, cap);
        b.tier(1);
        bar(z, 0.212, 0.076, 0.09, rail);
        if (timber) bar(z, 0.61, 0.062, 0.078, rail);
        else
          for (let k = 1; k < 8; k++) {
            const f = k / 8;
            b.box(
              x + f * span,
              h + (end - h) * f + 0.589,
              z,
              0.078,
              0.77,
              0.078,
              0xa79a89,
              F.Stone,
            );
          }
        b.tier(0);
      }
      if (timber) {
        b.tier(2);
        for (let k = 0; k < 13; k++) {
          const t = k / 13;
          b.box(
            x + t * span,
            h + (end - h) * t + 0.001,
            0,
            0.009,
            0.003,
            width - 0.39,
            0x442e22,
            F.Timber,
            0,
            0,
            a,
          );
        }
        b.tier(0);
      }
    }
  }
  b.frame();
}
