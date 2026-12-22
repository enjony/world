import type { GuidedScene } from "./scene-guide";
import { transitNetwork } from "./transit-path";
import { platforms, type PlatformId } from "./transit-stops";
import { beside, waitingPoint } from "./transit-platform";
import { siteView as view } from "./mapped-lots";
import type { Place } from "./campus-index";

// Select one simulated direction for each of the seven university
// transport pins. The bus map still offers both directions where available.
// The historic Mingshi pin is closer to Arts, but has a namesake farther east.
const selection: [string, PlatformId, string[]][] = [
  ["p389932", "south", ["南普陀站", "大南校门公交站"]],
  ["p389923", "westBack", ["西村站"]],
  ["p389919", "hospital", ["厦大医院公交站"]],
  ["p389915", "baicheng", ["白城站", "白城沙滩站"]],
  ["p389909", "huliBack", ["胡里山炮台站", "胡里山炮台"]],
  ["p389912", "mansion", ["名仕公交站"]],
  ["p389913", "zeng", ["曾厝垵西路公交站"]],
];
export const stationVisits = selection.map(([key, id, aliases], index) => {
  const kerb = transitNetwork().stops.get(id)!;
  const { point, yaw } = waitingPoint(kerb);
  const [station, direction] = platforms[id];
  const target = beside(kerb, -0.48, kerb.flag ? -0.71 : -0.34);
  const name = station + "站";
  const sign = beside(kerb, 0, kerb.flag ? -0.04 : 0.37);
  const lines = [
    ...new Set(
      kerb.services.filter((s) => s.line.service !== "限行绕行").map((s) => s.line.number),
    ),
  ];
  const note =
    id === "mansion"
      ? "校图中的名仕旧点靠近厦大艺术学院。沿环岛南路往东，这座站台只停靠开往珍珠湾方向的车辆。"
      : id === "huliBack"
        ? "校图旧称胡里山炮台站。这里是往白城方向的路边站，和附近的胡里山公交场站分开。"
        : `这里有 ${lines.slice(0, 4).join("、")} 等模拟线路停靠。打开暂停菜单中的公交图，可以查看沿途站点和行车方向。`;
  return {
    key,
    id,
    aliases,
    name,
    direction,
    kerb,
    point,
    target,
    yaw,
    lines,
    chapter: {
      name,
      building: direction + " · " + lines.length + " 条模拟线路",
      note,
      walk: index,
    },
    view: "?scene=bus-stops&angle=" + (index + 1),
    lens: view(point.x, point.z, 1.63, sign.x, sign.z, kerb.flag ? 1.68 : 1.6, kerb.flag ? 81 : 53),
  };
});
export function atStation(p: Place): Place {
  const stop = stationVisits.find((t) => t.key === p.key);
  if (!stop) return p;
  const { point, target, kerb } = stop;
  return {
    ...p,
    x: kerb.x,
    z: kerb.z,
    walk: [point.x, point.z],
    look: [target.x, target.z],
    view: p.view ?? stop.view,
    aliases: Array.from(new Set([...(p.aliases ?? []), stop.name, ...stop.aliases])).filter(
      (n) => n !== p.name,
    ),
  };
}
export const stationTour: GuidedScene = {
  id: "bus-stops",
  name: "校门外的公交站",
  area: "厦大周边 · 模拟公交",
  fitPortrait: true,
  note: "从大南校门出发，沿演武路、大学路和环岛南路看七处公交站台。",
  views: stationVisits.map((s) => s.lens),
  chapters: stationVisits.map((s) => s.chapter),
};
