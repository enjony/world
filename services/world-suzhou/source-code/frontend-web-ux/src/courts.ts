import { type Lot, sample, type Vec } from "./geography";
import { frame, tone, type Batch } from "./mesh";
import { Lime, Tile, Wood, Rock, Glass } from "./finishes";

// A small gabled rear house. Use recessed bands at a distance, leaving
// individual window mullions, beams and tile rolls for the playable lane.
export function courtyard(b: Batch, h: Lot, near: boolean) {
  const { id, width: w, depth: d, height: y } = h;
  const { at, box } = frame(b, h.x, h.z, h.angle);
  const white = tone(0xefe9d9, 0.72 + sample(id + 24) * 0.32);
  const roof = tone(0x37424a, 0.58 + 0.77 * sample(id + 13));
  const eaves = Math.min(2.44, d * 0.261);
  const hw = w * 0.5,
    hd = d * 0.5;
  b.surface = Lime;
  box(0, y / 2, 0, w, y, d, white);
  for (const sign of [-1, 1]) {
    const x = hw * sign;
    b.tri(at(x, y, -hd), at(x, y, hd), at(x, y + eaves, 0), white);
  }
  b.surface = Tile;
  const v = hd + 0.36;
  for (const side of [-1, 1]) {
    const p = (s: number, t: number): Vec =>
      at(s * side * (hw + 0.116), y + t * (eaves + 0.086), v * side * (1 - t));
    b.quad(p(-1, 0), p(1, 0), p(1, 1), p(-1, 1), roof);
    b.quad(
      at(-hw - 0.116, y - 0.175, v * side),
      at(hw + 0.116, y - 0.175, v * side),
      at(hw + 0.116, y, v * side),
      at(-hw - 0.116, y, v * side),
      0x252d2f,
    );
  }
  b.quad(
    at(-hw - 0.19, y + eaves + 0.118, -0.117),
    at(hw + 0.19, y + eaves + 0.118, -0.117),
    at(hw + 0.19, y + eaves + 0.118, 0.117),
    at(-hw - 0.19, y + eaves + 0.118, 0.117),
    0x566168,
  );
  if (near) {
    for (const sign of [-1, 1]) {
      for (const dir of [-1, 1]) {
        b.beam(
          at(hw * sign, y + eaves + 0.018, 0),
          at(hw * sign, y + 0.045, hd * dir),
          0.13,
          0.164,
          roof,
        );
      }
    }
    box(0, y + eaves + 0.081, 0, w + 0.55, 0.187, 0.186, 0x414950);
  }
  const levels = Math.max(1, Math.round(y / 3.25));
  const n = Math.max(2, Math.floor(w / 3.1)),
    bay = w / n;
  for (const side of [-1, 1]) {
    const z = hd * side;
    function plane(
      u: number,
      lo: number,
      hi: number,
      width: number,
      offset: number,
      color: number,
    ) {
      const a = u - width / 2,
        bx = u + width / 2,
        f = z + side * offset;
      b.quad(at(a, lo, f), at(bx, lo, f), at(bx, hi, f), at(a, hi, f), color);
    }
    b.surface = Rock;
    plane(0, 0, 0.41, w, 0.014, 0x797b72);
    b.surface = Wood;
    plane(0, y - 0.32, y, w, 0.016, 0x52443b);
    if (!near && w > 23) {
      for (let k = 0; k < levels; k++)
        plane(0, ((k + 0.37) * y) / levels, ((k + 0.74) * y) / levels, w - 0.83, 0.045, 0x49362d);
      continue;
    }
    for (let i = 0; i < n; i++) {
      const u = bay * (i - (n - 1) * 0.5);
      for (let j = 0; j < levels; j++) {
        const door = j === 0 && i === Math.floor(n / 2),
          lo = door ? 0.084 : ((j + 0.273) * y) / levels,
          hi = ((j + 0.766) * y) / levels;
        const width = 0.567 * bay;
        b.surface = Wood;
        plane(u, lo, hi, width, 0.03, 0x573724);
        b.surface = Glass;
        plane(u, lo + (door ? 0.48 : 0.092), hi - 0.097, width - 0.163, 0.058, 0x23262a);
        if (near) {
          b.surface = Wood;
          plane(u, lo, hi, 0.081, 0.074, 0x603826);
          plane(u, hi - 0.315, hi - 0.216, width, 0.088, 0x704637);
          plane(u, hi, hi + 0.12, width + 0.24, 0.09, 0x392a25);
        }
      }
    }
  }
}
