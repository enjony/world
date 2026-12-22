import type { GuidedScene } from "./scene-guide";
import { siteView as view } from "./mapped-lots";
import type { Outline } from "./geography";

// Approximate game coordinates based on the university's plan layer.
// Do not extrude a building without evidence of a roof or facade.
export const eastKey = "b390544";
export const eastOutline: Outline = [
  [488, 306],
  [489, 297],
  [476, 284],
  [468, 270],
  [457, 259],
  [446, 259],
  [449, 275],
  [471, 298],
];
export const eastNotice = "虚线是校图区域示意。鸟瞰图和卫星影像显示林坡，楼体现状待核实。";
export const eastWalk = { x: 476.4, z: 260.7 };
export const eastSlope: GuidedScene = {
  id: "east-slope",
  name: "东区综合楼 · 校图示意",
  aliases: ["东区综合楼", "法学院与艺术学院之间的林坡", "海滨东区林坡"],
  area: "海滨东区 · 校图对照",
  building: "法学院与艺术学院之间",
  note: "校图标有东区综合楼，影像中没有清晰可辨的屋顶。游戏保留了林坡，步行起点在海滨住宅区南侧路口。打开鸟瞰图选择楼名可看位置示意。",
  fitPortrait: true,
  views: [
    view(eastWalk.x, eastWalk.z, 1.68, 458, 280, 5, 60),
    view(415, 240, 75, 467, 285, 4, 53),
    view(350, 420, 173, 404, 289, 3, 54),
  ],
};
