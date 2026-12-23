import { axes } from "./office-axis";
import { fitted, type Kit, type Decorate } from "./sculta-parts";
import type { Landmark } from "./landmark";

// Keep imports granular. Entering the station must not also bring in Tiger
// Hill, the western museum or any other destination in the north.
type Site = [
  x: number,
  z: number,
  radius: number,
  read: () => Promise<Landmark>,
  extras?: () => Promise<{ default: Kit; decorate?: Decorate }>,
];
const catalogue: Site[] = [
  [9325, 5466, 405, () => import("../commute/park").then((m) => m.park)],
  [5370, 7990, 1450, () => import("../commute/residences").then((m) => m.yinshanhu)],
  [
    axes["ms-25"].x,
    axes["ms-25"].z,
    105,
    () => import("../commute/campus").then((m) => m.phaseOne),
    () => import("../../../../data/survey/landmarks/ms-25.json"),
  ],
  [
    axes["ms-26"].x,
    axes["ms-26"].z,
    105,
    () => import("../commute/campus").then((m) => m.phaseTwo),
    () => import("../../../../data/survey/landmarks/ms-26.json"),
  ],
  [
    axes["zhongmeng"].x,
    axes["zhongmeng"].z,
    104,
    () => import("../commute/zhongmeng").then((m) => m.zhongmeng),
    () => import("../../../../data/survey/landmarks/zhongmeng.json"),
  ],
  [7085, 6248, 1405, () => import("../commute/tunnel").then((m) => m.tunnel)],
  [
    4258.5,
    -431.3,
    498,
    () => import("./east-gate").then((m) => m.orient),
    () => import("./gate-trim"),
  ],
  [
    7863.8,
    -1018,
    122,
    () => import("./east-ifs").then((m) => m.ifs),
    () => import("../../../../data/survey/landmarks/ifs.json"),
  ],
  [
    6472,
    -944.5,
    187,
    () => import("./east-arts").then((m) => m.scac),
    () => import("../../../../data/survey/landmarks/scac.json"),
  ],
  [
    7555,
    -897,
    270,
    () => import("./east-walk").then((m) => m.skywalk),
    () => import("../../../../data/survey/landmarks/skywalk.json"),
  ],
  [
    846,
    -12047,
    238,
    () => import("./north-station").then((m) => m.station),
    () => import("../../../../data/survey/landmarks/suzhou-north.json"),
  ],
  [
    -8212,
    2606,
    105,
    () => import("./north-west").then((m) => m.west),
    () => import("../../../../data/survey/landmarks/museum-west.json"),
  ],
  [
    -5106,
    -2549,
    57,
    () => import("./north-tower").then((m) => m.tiger),
    () => import("../../../../data/survey/landmarks/tiger-hill.json"),
  ],
  [
    -11955,
    6668,
    90,
    () => import("./south-yan").then((m) => m.yan),
    () => import("../../../../data/survey/landmarks/yan.json"),
  ],
  [
    -4573,
    20045,
    270,
    () => import("./south-bay").then((m) => m.bay),
    () => import("../../../../data/survey/landmarks/bay.json"),
  ],
  [
    8211,
    17206,
    100,
    () => import("./south-tongli").then((m) => m.tongli),
    () => import("../../../../data/survey/landmarks/tongli.json"),
  ],
  [
    -12290,
    44105,
    66,
    () => import("./south-ciyun").then((m) => m.ciyun),
    () => import("../../../../data/survey/landmarks/ciyun.json"),
  ],
  [
    -1389,
    -1058,
    35,
    () => import("./heritage").then((m) => m.heritage.find((l) => l.id === "beisi")!),
    () => import("../../../../data/survey/landmarks/beisi.json"),
  ],
  [
    -1482,
    2624,
    24,
    () => import("./heritage").then((m) => m.heritage.find((l) => l.id === "panmen")!),
    () => import("../../../../data/survey/landmarks/panmen.json"),
  ],
];
export async function sites(x: number, z: number, rx: number, rz = rx, detailRange = 0) {
  return Promise.all(
    catalogue
      .filter(([u, v, r]) => Math.abs(x - u) <= rx + r + 1 && Math.abs(z - v) <= rz + r + 1)
      .map(async ([u, v, r, read, extras]) => {
        if (!detailRange || Math.hypot(x - u, z - v) > detailRange + r) return read();
        // Start a nearby facade and its compiled Sculta kit together. A distant
        // or white model needs only the silhouette, never this separate file.
        const [site, kit] = await Promise.all([read(), extras?.()]);
        return fitted(site, kit?.default, kit?.decorate);
      }),
  );
}
