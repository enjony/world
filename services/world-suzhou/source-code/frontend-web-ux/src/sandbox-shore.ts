import { bank, bridges, lerp, sample, tea, type Vec } from "./geography";
import { tone, type Batch } from "./mesh";
import { onPath, ponds } from "./park";
import { nearHall, roundDoor } from "./park-plan";
import type { Crowns } from "./sandbox-green";

// At this scale a strip on the top and side of each rail preserves its
// silhouette and the open gaps without six faces on every tiny stone.
export function quays(b: Batch, lo: number, hi: number) {
  for (let z = lo; z < hi; z += 2) {
    const a = bank(z);
    const c = bank(z + 2);
    for (const side of ["west", "east"] as const) {
      const s = side === "west" ? -1 : 1;
      const p = (end: number, y: number, offset: number): Vec => [
        lerp(a[side], c[side], end) + s * offset,
        y,
        z + 2 * end,
      ];
      const color = tone(0xb5ad9b, 0.81 + sample(z) * 0.32);
      b.quad(p(0, 0.074, -0.088), p(1, 0.074, -0.088), p(1, 0.074, 0.32), p(0, 0.074, 0.32), color);
      b.quad(
        p(0, -0.16, -0.088),
        p(1, -0.16, -0.088),
        p(1, 0.074, -0.088),
        p(0, 0.074, -0.088),
        color,
        0x726a62,
      );
      if (
        s < 0 ||
        bridges.some((q) => Math.abs(q.z - z - 1) < 3.46) ||
        Math.abs(tea.z - z - 1) < 8.3
      )
        continue;
      b.box(a.east + 0.126, 0.349, z, 0.19, 0.65, 0.191, 0xbfb8a7);
      for (const y of [0.17, 0.56]) {
        b.quad(p(0, y - 0.12, 0.13), p(1, y - 0.12, 0.13), p(1, y, 0.13), p(0, y, 0.13), 0xbfb8a7);
        b.quad(p(0, y, 0.039), p(1, y, 0.039), p(1, y, 0.216), p(0, y, 0.216), 0xccbea9);
      }
    }
  }
}

// Model the outer half of each shoreline outcrop. The inboard half and
// undersides are beneath the terrain or water, even at low viewing angles.
export function shore(b: Batch, leaves: Crowns) {
  for (const [m, ring] of ponds.flat().entries()) {
    for (const [i, [x, z]] of ring.entries()) {
      const [u, v] = ring[(i + 1) % ring.length]!;
      const n = Math.max(1, Math.round(Math.hypot(x - u, z - v) / 1.47));
      for (let j = 0; j < n; j++) {
        const id = m * 12161 + i * 376 + j;
        const a = lerp(x, u, j / n),
          c = lerp(z, v, j / n);
        if (
          onPath(a, c, 1.41) ||
          nearHall(a, c, 0.89) ||
          Math.hypot(a - roundDoor.x, c - roundDoor.z) < 2.55
        )
          continue;
        const r = 0.66 + 0.55 * sample(id + 132),
          h = 0.13 + sample(id + 3) * 0.47;
        const tip: Vec = [a + r * 0.15, h, c];
        const p = (k: number, scale: number, y: number): Vec => {
          const t = id + Math.PI * 0.4 * k;
          return [a + Math.cos(t) * r * scale, y, c + Math.sin(t) * r * scale * 0.84];
        };
        for (let k = 0; k < 5; k++) {
          const l = p(k, 0.73, 0.47 * h),
            d = p(k + 1, 0.73, 0.47 * h);
          b.tri(l, tip, d, tone(0x959585, 0.8 + sample(id + k) * 0.38));
          b.quad(p(k, 1, -0.61), p(k + 1, 1, -0.61), d, l, 0x8c897e, 0x435747);
        }
        if (sample(id + 132) > 0.56) leaves.bush(a, c, r * 0.89, 0x789348);
      }
    }
  }
}
