import type { GuidedScene } from "./scene-guide";
import { frameAt } from "./lot-kit";
import { siteView as view } from "./mapped-lots";

export const courtAxis = -0.454;
export const yanwuAt = frameAt(-1081, -154, courtAxis);
export const courtZone = [
  yanwuAt(-37, -84),
  yanwuAt(33, -84),
  yanwuAt(33, 55),
  yanwuAt(16, 55),
  yanwuAt(16, 92),
  yanwuAt(-37, 92),
];

export const yanwuScene: GuidedScene = {
  id: "yanwu-basket",
  name: "演武篮球场",
  aliases: ["演武场篮球场", "演武运动场篮球场", "演武场西侧篮球场", "演武场篮球区"],
  area: "群贤 · 演武运动场",
  building: "西侧球场 · 19 片",
  note: "从南校门进来，左侧是蓝绿相间的篮球场。穿过中间的步道，右手边就是演武场的蓝色跑道和足球场。",
  fitPortrait: true,
  views: [
    view(...yanwuAt(-5.2, 7.63), 1.68, ...yanwuAt(-10.5, -3.92), 2.22, 61),
    view(...yanwuAt(25, 104), 28, ...yanwuAt(-11, 25), 0.6, 54, 1),
    view(...yanwuAt(-52, 139), 125, ...yanwuAt(36, -2), 0.2, 60),
  ],
};
const [x, z] = yanwuAt(-10.5, 8.5);
export const yanwuVisit = {
  key: yanwuScene.id,
  name: yanwuScene.name,
  aliases: yanwuScene.aliases!,
  kind: "运动",
  x,
  z,
  walk: yanwuAt(-2, 11),
  look: yanwuAt(-10.5, -4),
  view: "?scene=" + yanwuScene.id,
  origin: { label: "体育教学部", url: "https://tyjxb.xmu.edu.cn/info/1050/1512.htm" },
};
