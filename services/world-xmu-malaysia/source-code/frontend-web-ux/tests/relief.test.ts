import { test, expect } from "bun:test";
import { relief } from "../src/relief";
import { land } from "../src/landform";
for (const small of [true, false])
  test(
    "stitched terrain keeps all grades, consistent winding and no holes " +
      (small ? "phone" : "desktop"),
    () => {
      const { vertices: v, faces } = relief(small);
      const n = v.length / 3;
      const edges = new Map<number, number>();
      let area = 0,
        worst = 0;
      const edge = (a: number, b: number) => {
        const key = Math.min(a, b) * n + Math.max(a, b);
        edges.set(key, (edges.get(key) ?? 0) + 1);
      };
      for (let i = 0; i < faces.length; i += 3) {
        const a = faces[i]!,
          b = faces[i + 1]!,
          c = faces[i + 2]!;
        const d =
          (v[a * 3 + 2]! - v[c * 3 + 2]!) * (v[b * 3]! - v[c * 3]!) -
          (v[a * 3]! - v[c * 3]!) * (v[b * 3 + 2]! - v[c * 3 + 2]!);
        if (!(d > 0)) throw Error("Degenerate terrain face " + i);
        area += d * 0.5;
        edge(a, b);
        edge(b, c);
        edge(c, a);
      }
      for (const [key, count] of edges) {
        const a = Math.floor(key / n),
          b = key % n;
        if (count === 2) continue;
        const boundary = [0, 2].some(
          (k) => Math.abs(v[a * 3 + k]!) === 1500 && v[a * 3 + k] === v[b * 3 + k],
        );
        if (!boundary || count !== 1) throw Error("Open internal terrain edge");
      }
      for (let i = 0; i < v.length; i += 3)
        worst = Math.max(worst, Math.abs(v[i + 1]! - land(v[i]!, v[i + 2]!)));
      expect(worst).toBeLessThan(0.00001);
      expect(area).toBeCloseTo(9_000_000, 2);
      expect(faces.length / 3).toBeLessThan(125000);
    },
  );
