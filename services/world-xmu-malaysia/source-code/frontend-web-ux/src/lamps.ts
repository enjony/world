import { Model, Finish as F, edge, zinc, type Paint } from "./kit";
import { lampHeight, lampReach, medianLights } from "./perimeter";

const steel: Paint = [0x787e7d, 0x98999a];
const cowl: Paint = [0x484d51, 0x6d7277];
export function streetLights(m: Model) {
  for (const frame of medianLights) {
    m.frame(frame);
    const base = frame.floor,
      top = base + lampHeight;
    m.column(0, base + 4.83, 0, 0.159, 9.78, steel, F.Steel, "pole");
    m.tier(1);
    m.column(0, base + 0.73, 0, 0.252, 1.46, cowl, F.Steel, "pole");
    m.column(0, base + 0.118, 0, 0.427, 0.271, edge, F.Granite, "pole");
    m.column(0, base + 1.458, 0, 0.277, 0.074, zinc, F.Steel, "pole");
    m.column(0, top - 0.82, 0, 0.195, 0.452, cowl, F.Steel, "pole");
    for (const s of [-1, 1]) {
      // Keep the outline and emitting faces when the mounting hardware
      // drops out of range. A closed, folded steel section needs 12 faces.
      m.tier(0);
      m.beam([0, top - 0.892, 0], [0, top - 0.394, s * 0.782], 0.095, steel, F.Steel, "masonry");
      m.beam(
        [0, top - 0.394, s * 0.764],
        [0, top - 0.126, s * 1.44],
        0.089,
        steel,
        F.Steel,
        "masonry",
      );
      m.beam(
        [0, top - 0.126, s * 1.412],
        [0, top - 0.039, s * 2.16],
        0.082,
        steel,
        F.Steel,
        "masonry",
      );
      m.box(0, top - 0.027, s * lampReach, 0.386, 0.154, 0.817, cowl, F.Steel, 0, -0.073 * s);
      m.box(
        0,
        top - 0.115,
        s * lampReach,
        0.336,
        0.061,
        0.695,
        [0xefe9d6, 0xbdbaa5],
        F.Light,
        0,
        -0.073 * s,
      );
      m.tier(2);
      m.box(
        0,
        top + 0.058,
        s * (lampReach - 0.088),
        0.263,
        0.064,
        0.434,
        zinc,
        F.Steel,
        0,
        -0.073 * s,
      );
      m.box(0, base + 0.86, s * 0.117, 0.124, 0.433, 0.034, zinc, F.Steel);
    }
  }
}
