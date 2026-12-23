import { hillPath, redTower } from "../../frontend-web-ux/src/hill";
import { land, shoreDistance } from "../../frontend-web-ux/src/landform";
import { project } from "../../frontend-web-ux/src/survey";
import { ring, track, courts, activity, eastLot } from "../../frontend-web-ux/src/districts";
import { resolve } from "node:path";

const dir = process.argv[2];
if (!dir) throw Error("Supply a private survey directory");
// Ground samples are in metres, separate from the projected campus sheet.
const layout = { x: -640, z: -685, step: 0.75, w: 1536, h: 1280 };
const { w, h, step } = layout;
const xyz = new Float32Array(w * h * 3);
for (let i = 0; i < h; i++)
  for (let j = 0; j < w; j++) {
    const x = layout.x + (j + 0.5) * step,
      z = layout.z + (i + 0.5) * step;
    const q = project(x, z, land(x, z));
    const n = (i * w + j) * 3;
    xyz[n] = q[0] * 0.5 - 0.5;
    xyz[n + 1] = q[1] * 0.5 - 0.5;
    xyz[n + 2] = shoreDistance(x, z);
  }
await Bun.write(resolve(dir, "parcels.f32"), xyz);
await Bun.write(
  resolve(dir, "parcels.json"),
  JSON.stringify({
    layout,
    ring: ring.flat(),
    track,
    hillPath,
    redTower,
    courts,
    activity,
    eastLot,
  }),
);
