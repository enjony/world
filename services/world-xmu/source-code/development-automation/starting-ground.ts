import { printDeltas } from "./ground";
import survey from "../../data/survey/terrain/ground.json" with { type: "json" };
import { map } from "../frontend-web-ux/src/pages/home/geography";
import { grid, gridHeights, steppedPaths } from "../frontend-web-ux/src/pages/home/heightmap";
import { gates } from "../frontend-web-ux/src/pages/home/gates";

// Use the production grid and its exact diagonal for the entrance. Keep the
// few off-site samples used by the gate directory, fork and kindergarten
// stair dimensions at module initialization. Remaining vertices stream later.
export function startingGround() {
  const stride = grid.cols + 1;
  const cm = new Int32Array(gridHeights.length);
  function retain(x: number, z: number, radius: number) {
    const col = Math.floor((x - grid.x) / grid.step);
    const row = Math.floor((z - grid.z) / grid.step);
    const n = Math.ceil(radius / grid.step) + 2;
    for (let j = row - n; j <= row + n; j++)
      for (let i = col - n; i <= col + n; i++) {
        const k = j * stride + i;
        cm[k] = Math.round(gridHeights[k]! * 100);
      }
  }
  retain(-816, -544, 274);
  retain(-93, -597, 18);
  retain(-128, 186, 48);
  for (const [id, width, , line] of map.roads)
    if (steppedPaths.has(id)) {
      for (let i = 1; i < line.length; i++) {
        const [x, z] = line[i - 1]!,
          [u, v] = line[i]!;
        const n = Math.max(1, Math.ceil(Math.hypot(u - x, v - z) / grid.step));
        for (let j = 0; j <= n; j++)
          retain(x + ((u - x) * j) / n, z + ((v - z) * j) / n, width * 0.5);
      }
    }
  for (const gate of gates) retain(gate.x, gate.z, 4);

  // Difference in reverse so the original upper and left neighbours
  // are still available. Only the selected region has nonzero deltas.
  for (let k = cm.length - 1; k >= 0; k--) {
    const left = k % stride !== 0;
    const above = k >= stride;
    cm[k] =
      cm[k]! -
      (left ? cm[k - 1]! : 0) -
      (above ? cm[k - stride]! : 0) +
      (left && above ? cm[k - stride - 1]! : 0);
  }
  return { ...survey, cm: printDeltas(cm, stride), predictor: null };
}
