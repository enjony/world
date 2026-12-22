import type { GuidedScene } from "./scene-guide";
import { frameAt } from "./lot-kit";
import { siteView as view } from "./mapped-lots";

export const lawAxis = 0.035;
export const atLaw = frameAt(336, 347.75, lawAxis);
export const lawYard = [
  atLaw(-15.5, -12.32),
  atLaw(15.5, -12.32),
  atLaw(15.5, 12.32),
  atLaw(-15.5, 12.32),
];
export const lawCourts: GuidedScene = {
  id: "law-courts",
  name: "法学院球场旧景",
  aliases: ["法学院篮球场", "法学院球场", "法学院南侧球场", "法学院南侧篮球场", "海滨篮球场"],
  area: "海滨 · 校图旧景",
  building: "法学院南侧 · 双球场",
  note: "从东侧路口走进两片并排的蓝绿球场，朝北可望见法学院。这一幕参照厦大鸟瞰图复原，近期影像没有确认球场现状。",
  fitPortrait: true,
  views: [
    view(...atLaw(1.8, 6.9), 1.68, ...atLaw(-7.78, -9.7), 2.26, 59),
    view(...atLaw(-10.2, -3.3), 1.68, ...atLaw(-7.78, 9.7), 2.55, 58, 1),
    view(...atLaw(26, 38), 37, ...atLaw(-1, -2), 1.4, 53),
  ],
};
export const lawVisit = {
  key: lawCourts.id,
  name: lawCourts.name,
  aliases: lawCourts.aliases!,
  x: 336,
  z: 347.75,
  kind: "运动",
  walk: atLaw(0, 6.9),
  look: atLaw(-7.78, -9.7),
  view: "?scene=" + lawCourts.id,
  origin: { label: "OSM", url: "https://www.openstreetmap.org/way/424890139" },
};
