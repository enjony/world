import { Bark, Grass } from "../finishes";
import type { Batch } from "../mesh";
import { gardenTree, rectangle } from "./north-detail";

// Street dressing skips landmark bounds. Keep the trees that frame a
// window or court explicit so their trunks stay clear of the walking line.
export function planting(trees: [x: number, z: number, height: number][]) {
  return {
    trunks: trees.map(([x, z, h]) => rectangle(x, z, 0, h * 0.048, h * 0.048)),
    draw(b: Batch, detail: boolean) {
      for (const [x, z, h] of trees) {
        if (detail) gardenTree(b, x, z, h, h > 8);
        else {
          b.surface = Bark;
          b.pole(x, 0, z, 0.024 * h, 0.68 * h, 0x63513d, 5, 0.012 * h);
          b.surface = Grass;
          b.pole(x, 0.43 * h, z, 0.086 * h, 0.25 * h, 0x536d41, 5, 0.302 * h);
          b.pole(x, 0.68 * h, z, 0.302 * h, 0.31 * h, 0x739452, 5, 0.085 * h);
        }
      }
    },
  };
}
