import { staffPlan } from "./east-plan";
import { frameAt } from "./lot-kit";
import { siteView as view } from "./mapped-lots";
import type { GuidedScene } from "./scene-guide";

const [x, z, yaw] = staffPlan[2]!,
  at = frameAt(x, z, yaw);
export const housingWalk = at(0, 17.6);
export const housingScene: GuidedScene = {
  id: "haiyun-housing",
  name: "海韵北区住宅",
  aliases: ["海韵北区教工住宅", "海韵北区教工区", "海韵北区住宅区"],
  area: "曾厝垵学生公寓 · 北区",
  building: "坡地住宅 · 运动场西侧",
  note: "从学生公寓北门沿坡上行，几排住宅顺着山势铺开。顺岔路向东，能看到跑道和球场。",
  fitPortrait: true,
  views: [
    view(1163, -425.9, 3.2, 1181, -523, 30, 67),
    view(...at(50, 32), 3.2, ...at(3, 0), 24, 70, 1),
    view(1169, -613, 2.46, 1217, -605, 27, 72, 3),
    view(1102, -549, 18, 1035, -539, 20, 58),
    view(1375, -282, 215, 1159, -557, 6, 48, 1),
  ],
};
