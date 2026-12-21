import { type Campus } from "./campus";
import { type Outline, type Pair } from "./geography";
import { GradedPaving } from "./graded-paving";
import { west } from "./relief";
import { damWalk, upperWalk } from "./reservoir-loop";

// Adjacent strips intersect at a shared edge instead of jutting across
// each other. Use this on the stone paving and the timber seats.
export function mitres(path: Outline) {
  const normals = path.slice(1).map(([x, z], i): Pair => {
    const [a, b] = path[i]!;
    const length = Math.hypot(x - a, z - b);
    return [-(z - b) / length, (x - a) / length];
  });
  return path.map((_, i): Pair => {
    const [a, b] = normals[Math.max(0, i - 1)]!;
    const [x, z] = normals[Math.min(i, normals.length - 1)]!;
    const d = 1 + a * x + b * z;
    return [(a + x) / d, (b + z) / d];
  });
}

// Only the missing ground sections need stone paving. The supported section
// and stair share their own closed low wall and slab geometry in the GLB.
export function paveReservoir(c: Campus) {
  const p = new GradedPaving(c);
  const colors = ["#bcbab3", "#c5c1b8", "#b0b0a9", "#c1c0b7"];
  const areas: Outline[] = (c.scene.userData.pavedAreas ??= []);
  // Edge restraints and a shallow gutter separate the asphalt from the
  // planted shoulder. Stop before the forecourt and eastern junction.
  const road = west.slice(24, -1);
  for (const path of [damWalk, upperWalk, road]) {
    const joins = mitres(path);
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1]!;
      const [u, v] = path[i]!;
      const [a, b] = joins[i - 1]!;
      const [e, f] = joins[i]!;
      const length = Math.hypot(x - u, z - v);
      const at = (t: number, side: number): Pair => [
        x + (u - x) * t + side * (a + (e - a) * t),
        z + (v - z) * t + side * (b + (f - b) * t),
      ];
      const slab = (t: number, r: number, l: number, h: number) => [
        at(t, l),
        at(t, h),
        at(r, h),
        at(r, l),
      ];
      if (path === road) {
        for (const side of [-1, 1]) {
          const strip = (d: number, w: number) => slab(0, 1, d * side - w / 2, d * side + w / 2);
          p.quad(strip(3.86, 0.28), 0.001, 0.018, "#706f68");
          p.quad(strip(4.11, 0.22), 0.068, 0.122, "#b0a896");
          p.quad(strip(4.38, 0.32), -0.017, 0.015, "#908065");
        }
        continue;
      }
      const bed = slab(0, 1, -1.1, 1.1);
      areas.push(bed);
      p.quad(bed, -0.012, 0.08, "#928d84");
      const n = Math.ceil(length / (c.high ? 0.73 : 1.34));
      for (let j = 0; j < n; j++) {
        const start = j / n,
          end = (j + 1) / n - 0.017 / length;
        const cuts = c.high
          ? (i + j) % 2
            ? [-1.1, -0.55, 0.55, 1.1]
            : [-1.1, 0, 1.1]
          : [-1.1, 1.1];
        for (let k = 1; k < cuts.length; k++) {
          const l = cuts[k - 1]! + 0.008,
            h = cuts[k]! - 0.008;
          p.quad(slab(start, end, l, h), 0.004, 0.016, colors[(i + j * 3 + k) % 4]!);
        }
      }
    }
  }
  p.finish();
}
