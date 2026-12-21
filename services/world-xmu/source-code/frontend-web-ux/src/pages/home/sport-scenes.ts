import { terrainHeight } from "./relief";
import type { GuidedScene } from "./scene-guide";

export const sportScenes: (GuidedScene & { site: string; aliases: string[] })[] = [
  {
    site: "b390057",
    id: "golf",
    name: "高尔夫教学练习场",
    aliases: ["高尔夫球场", "高尔夫球练习场", "高尔夫练习场", "高尔夫训练场", "高尔夫教学场"],
    area: "思源谷北",
    building: "高尔夫球场 · 双层打位",
    note: "从水库北侧的岔路走进山谷。两层打位沿着草坪弯成弧线，顺着距离牌望去，球道向西北伸进树林。",
    views: [
      [-82.8, terrainHeight(-82.8, -680.8) + 1.72, -680.8, -50, 55.85, -673.4, 51, 0],
      [-64.82, 53.8, -667.73, -90, 56.3, -736, 61, 0],
      [-153, 124, -742, -75, 54, -708, 51, 0],
    ],
  },
];
