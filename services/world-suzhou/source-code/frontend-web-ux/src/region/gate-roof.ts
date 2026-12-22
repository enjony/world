import wing from "../../../../data/survey/landmarks/wing.json" with { type: "json" };
import { Glass } from "../finishes";
import { canopy, canopyT, canopyX } from "./gate-plan";
import type { Batch } from "../mesh";
import type { Position } from "./sculta-parts";

// The coloured glass follows the bays of the doubly curved roof, not
// constant world-height stripes. Recover each node's section from the
// centre surface of the 280 mm Sculta sheet, independent of GLB ordering.
const rows = canopyX.map((u) => canopyT.map((t) => canopy(u, t)));
const { p, i } = wing.wing;
const vertices = Array.from({ length: p.length / 3 }, (_, index) => {
  const u = p[3 * index]! / 1000,
    h = p[3 * index + 1]! / 1000,
    v = p[3 * index + 2]! / 1000;
  const col = canopyX.findIndex((x) => Math.abs(x - u) < 0.142);
  const row = rows[col]?.findIndex(
    ([x, y, z]) => (x - u) ** 2 + (y - h) ** 2 + (z - v) ** 2 < 0.142 ** 2,
  );
  if (row === undefined || row < 0) throw Error("Unmatched Suzhou Centre roof panel");
  return { u, h, v, col, row };
});
function color(x: number, row: number) {
  // DJI 0347. The pale lip has a dark reveal between two cyan courses.
  // The lighter field above the entrance breaks around a central frit.
  if (x < 35 && row <= 6) return 0x50676e;
  if (x < 65) return row >= 9 ? 0xd5e7dd : row >= 7 ? 0xbaac93 : 0xd6cdb6;
  if (row === 11) return 0x78c8c3;
  if (row === 10) return x > 146 ? 0xb6dbcc : 0x21444a;
  if (row === 9) return 0x0ec6d8;
  if (row === 8) return 0x8dcfcf;
  if (row === 7) return 0x365461;
  return x > 136 || row < 2 ? 0x71999d : 0xd8d0ba;
}
export function centreRoof(b: Batch, at: Position) {
  const points = vertices.map(({ u, h, v }) => at(u, h, v));
  const original = b.surface;
  b.surface = Glass;
  for (let j = 0; j < i.length; j += 3) {
    const a = i[j]!,
      d = i[j + 1]!,
      f = i[j + 2]!;
    const m = vertices[a]!,
      n = vertices[d]!,
      p = vertices[f]!;
    const l = Math.min(m.col, n.col, p.col),
      r = Math.max(m.col, n.col, p.col);
    const x = Math.abs((canopyX[l]! + canopyX[r]!) * 0.5);
    const tint = color(x, Math.max(m.row, n.row, p.row));
    b.tri(points[a]!, points[d]!, points[f]!, tint);
  }
  b.surface = original;
}
