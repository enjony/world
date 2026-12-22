import type { Pose } from "./geography";
export const riverside = (p: Pose) => Math.hypot(p.x, p.z) < 215;
export const onBridge = (p: Pose) => p.z < -681 && (p.x < 250 || (p.z < -1032 && p.x < 437));
export const inMarket = (p: Pose) => p.z < -463 && p.z > -1289 && p.x > -47 && p.x < 492;
export const inPark = (p: Pose) => p.x < -305 && p.x > -1000;
// Request district modules in parallel with the engine, without putting
// either dependency in the independent atlas entry.
export function begin(p: Pose) {
  return Promise.all([
    import("./district-data").then(({ landingData }) => landingData(p)),
    riverside(p) ? import("./jiangge") : undefined,
    riverside(p) ? import("./park") : undefined,
    riverside(p) ? import("./south-hall") : undefined,
    onBridge(p) ? import("./bridge") : undefined,
    inMarket(p) ? import("./markets") : undefined,
    inPark(p) ? import("./island") : undefined,
  ]);
}
