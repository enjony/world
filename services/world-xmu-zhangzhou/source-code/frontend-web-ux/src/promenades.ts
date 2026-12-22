import { footbridges } from "./footbridges";
import { Pieces, Finish as F, stone, trim } from "./kit";
import { islands, lamps, seats } from "./site-plan";

const iron = 0x423d37;
export function promenades() {
  const b = new Pieces();
  footbridges(b);
  for (const p of islands) {
    b.frame(p, 1);
    b.box(0, p.h / 2, 0, p.w, p.h, p.d, 0xbca994, F.Stone);
    b.box(0, p.h - 0.023, 0, p.w + 0.055, 0.062, p.d + 0.055, stone, F.Stone);
    b.box(0, p.h + 0.008, 0, p.w - 0.21, 0.029, p.d - 0.21, 0x605039, F.Timber);
  }
  for (const p of seats) {
    b.frame(p, 1);
    for (const s of [-1, 1]) {
      b.box(0.76 * s, 0.187, 0, 0.13, 0.374, 0.63, iron, F.Steel);
      b.box(0.76 * s, 0.601, -0.293, 0.079, 0.59, 0.084, iron, F.Steel, 0, -0.145);
      b.box(0.76 * s, 0.376, 0, 0.15, 0.075, 0.618, trim, F.Steel);
      b.box(0.76 * s, 0.556, 0.17, 0.048, 0.305, 0.048, iron, F.Steel);
      b.box(0.76 * s, 0.697, -0.04, 0.072, 0.068, 0.52, iron, F.Steel);
    }
    for (let i = 0; i < 5; i++)
      b.box(0, 0.43, 0.235 - 0.104 * i, 1.889, 0.057, 0.088, i % 2 ? 0x894e2c : 0x9a5f35, F.Timber);
    for (let i = 0; i < 3; i++)
      b.box(
        0,
        0.613 + 0.116 * i,
        -0.235 - 0.017 * i,
        1.88,
        0.099,
        0.055,
        i === 1 ? 0xa36639 : 0x895533,
        F.Timber,
        0,
        -0.145,
      );
  }
  for (const lamp of lamps) {
    b.frame(lamp, 1);
    b.post(0, 1.92, 0, 0.087, 3.84, iron);
    b.post(0, 0.295, 0, 0.197, 0.59, iron);
    b.post(0, 0.09, 0, 0.31, 0.18, trim, F.Stone);
    b.post(0, 3.67, 0, 0.133, 0.39, 0x90764e);
    b.put("cone", 0, 3.94, 0, 0.59, 0.19, 0.59, 0x423e3c, F.Steel);
    b.put("drum", 0, 4.14, 0, 0.357, 0.352, 0.357, 0xffe8bc, F.Lamp);
    b.put("cone", 0, 4.39, 0, 0.63, 0.19, 0.63, iron, F.Steel);
    for (const s of [-1, 1]) b.post(s * 0.213, 4.16, 0, 0.028, 0.482, iron);
  }
  return b;
}
