import { type Campus } from "./campus";
import { type Outline, type Pair } from "./geography";
import { GradedPaving } from "./graded-paving";
import { damWalk, upperWalk } from "./reservoir-loop";

// Only the missing ground sections need stone paving. The supported section
// and stair share their own closed low wall and slab geometry in the GLB.
export function paveReservoir(c: Campus) {
  const p = new GradedPaving(c);
  const colors = ["#bcbab3", "#c5c1b8", "#b0b0a9", "#c1c0b7"];
  const areas: Outline[] = (c.scene.userData.pavedAreas ??= []);
  for (const path of [damWalk, upperWalk]) {
    const normals = path.slice(1).map(([x, z], i): Pair => {
      const [a, b] = path[i]!;
      const length = Math.hypot(x - a, z - b);
      return [-(z - b) / length, (x - a) / length];
    });
    const joins = path.map((_, i): Pair => {
      const [a, b] = normals[Math.max(0, i - 1)]!;
      const [x, z] = normals[Math.min(i, normals.length - 1)]!;
      const d = 1 + a * x + b * z;
      return [(a + x) / d, (b + z) / d];
    });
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
