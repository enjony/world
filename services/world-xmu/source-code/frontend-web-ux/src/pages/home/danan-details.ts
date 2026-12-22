import * as T from "three";
import { Campus, post } from "./campus";
import { terrainHeight } from "./relief";

export const graphite = "#313d43";
// The speed signs share the bicycle rim batch in the full district.
export const rim = new T.TorusGeometry(1, 0.065, 6, 28);

export function gateDetails(c: Campus) {
  c.place(-745.8, -510, -1.972);
  c.base = terrainHeight(-745.8, -510);
  for (const s of [-1, 1]) {
    // Stone quoins and the dark recessed moulding around the main arch.
    c.box(0, 8.532, s * 0.976, 0.468, 0.45, 0.282, "#485655");
    c.box(0, 8.771, s * 0.991, 0.615, 0.092, 0.37, "#384845");
    for (let j = 0; j < 46; j++) {
      const a = ((j + 0.5) * Math.PI) / 46;
      c.box(
        4.157 * Math.cos(a),
        4.45 + 4.157 * Math.sin(a),
        s * 0.948,
        0.054,
        0.288,
        0.056,
        "#656362",
        0,
        a,
      );
    }
    for (const x of [4.38, 5.58, -4.38, -5.58])
      for (let j = 0; j < 8; j++)
        c.add(post, x, 1.5 + j * 0.923, s * 0.98, 0.489, 0.022, 0.489, "#b5a99d");
    // Separate five-kilometre speed signs face approaching traffic.
    const x = s * 5.93,
      z = s * 2.53;
    c.add(post, x, 1.85, z, 0.045, 3.7, 0.045, "#6e716d");
    c.box(x, 3.53, z, 1.08, 1.45, 0.069, "#ecede8");
    const angle = s > 0 ? 0 : Math.PI;
    c.add(rim, x, 3.747, z + s * 0.046, 0.362, 0.362, 0.3, "#bc4933");
    c.sign("5", x, 3.747, z + s * 0.068, 0.52, 0.616, "transparent", graphite, angle);
    c.sign("保持车距", x, 3.139, z + s * 0.066, 0.89, 0.245, "transparent", "#295756", angle);
  }
  c.place();
  c.base = undefined;
}
