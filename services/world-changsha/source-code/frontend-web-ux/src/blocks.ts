import type { Block } from "./district-data";
import type { Point } from "./geography";
import type { Batch } from "./mesh";
export function ringOf(flat: number[]) {
  const path: Point[] = [];
  for (let i = 0; i < flat.length; i += 2) path.push([flat[i]!, flat[i + 1]!]);
  return path;
}
export function batchBlock(b: Batch, [, h, , flat]: Block, c: number, base = c) {
  const path = ringOf(flat);
  b.patch(path, [], h, c);
  for (let i = 0; i < path.length; i++) {
    const [x, z] = path[i]!,
      [u, v] = path[(i + 1) % path.length]!;
    b.quad([u, 0.001, v], [x, 0.001, z], [x, h, z], [u, h, v], c, base);
  }
}
