import { furongLevel } from "./heightmap";
import { terrainHeight } from "./relief";
import type { GuidedScene } from "./scene-guide";

// A wider habitat view and a closer study share the same animal or plant.
// The first eye over land also gives the walk button a safe approach.
const compositions: readonly GuidedScene[] = [
  {
    id: "egret",
    name: "石畔小白鹭",
    area: "芙蓉湖南岸",
    note: "小白鹭在岸边青石上探头。细黑的长喙和深色小腿之间，是折成弧线的白颈。",
    views: [
      [-605.57, 1.64, -211.24, -606.31, 0.51, -214.52, 22, 0],
      [-607.17, 0.66, -216.53, -606.31, 0.54, -214.52, 27, 0],
    ],
  },
  {
    id: "grebes",
    name: "小䴙䴘结伴游水",
    area: "芙蓉湖浅湾",
    note: "两只小䴙䴘贴着水面，褐色的头颈时而低垂。背后浅色的水纹一圈套着一圈。",
    views: [
      [-595.89, 1.65, -205.56, -592.17, 0.071, -205.21, 21, 0],
      [-593.61, 0.23, -204.0, -592.195, 0.097, -205.182, 34, 0],
    ],
  },
  {
    id: "kites",
    name: "海韵园上空的黑鸢",
    area: "海韵园",
    note: "黑鸢借风展翅，翼尖的飞羽像手指一样分开。转弯时，尾羽末端露出一个浅浅的缺口。",
    views: [
      [952, 1.76, 440, 949.6, 37.25, 429.75, 21, 0],
      [947.44, 29.73, 432.53, 948, 36, 431, 28, 0],
      [947.31, 40.41, 433.06, 948, 36, 431, 29, 0],
    ],
  },
  {
    id: "wagtail",
    name: "石栏旁的白鹡鸰",
    area: "芙蓉湖东岸",
    note: "铁链在浅色石柱间弯下，黑白相间的白鹡鸰停在脚边。细长的尾羽几乎与铺地平行。",
    views: [
      [-539.63, 0.63, -248.82, -542.092, 0.179, -249.611, 19, 0],
      [-541.052, 0.329, -249.42, -542.092, 0.169, -249.611, 25, 0],
    ],
  },
  {
    id: "redstart",
    name: "榕枝上的北红尾鸲",
    area: "芙蓉湖北岸",
    note: "低枝上的小鸟有一头银灰色的羽毛。转头时，白色翼斑和橘色尾羽在绿叶间格外醒目。",
    views: [
      [-601.38, 1.58, -284.38, -602, 1.31, -286.16, 22, 0],
      [-601.89, 1.38, -285.27, -602, 1.31, -286.16, 24, 0],
      [-600.45, 1.21, -286.78, -602, 1.31, -286.16, 18, 1],
    ],
  },
  {
    id: "white-eye",
    name: "叶间绣眼",
    area: "芙蓉湖北岸",
    note: "暗绿绣眼鸟的背羽与榕叶颜色相近。透过细枝，可以看到围住黑眼睛的一圈白羽。",
    views: [
      [-605.78, 2.32, -284.9, -606, 2.24, -286.16, 17, 0],
      [-606.08, 2.35, -285.58, -606, 2.24, -286.16, 22, 0],
    ],
  },
  {
    id: "bulbul",
    name: "白头鹎与斜枝",
    area: "芙蓉湖东北角",
    note: "白头鹎停在伸出树冠的斜枝上，白色后枕连着黑色头顶，橄榄绿的翅膀压在浅色腹羽上方。",
    views: [
      [-536.07, 2.12, -294.53, -536, 2.58, -296.16, 20, 0],
      [-535.69, 2.89, -295.26, -536, 2.58, -296.16, 26, 0],
      [-537.28, 2.29, -295.44, -536, 2.58, -296.16, 20, 0],
    ],
  },
  {
    id: "banyan",
    name: "老榕树下",
    area: "芙蓉湖北岸",
    note: "粗根贴地放射状展开，斜枝上垂下细长气根。可沿树下的小径看湖，也可以靠近端详叶片。",
    views: [
      [-595, 1.71, -282.3, -604, 3.82, -287, 63, 0],
      [-607.34, 1.32, -284.23, -604, 1.46, -287, 48, 0],
      [-606.98, 2.61, -285.06, -606.84, 2.017, -285.38, 39, 0],
    ],
  },
  {
    id: "bougainvillea",
    name: "花间望颂恩",
    area: "芙蓉湖东北角",
    note: "两簇三角梅之间露出远处的颂恩楼。凑近看，鲜粉色的苞片包围着小小的浅色花。",
    views: [
      [-533.79, 1.51, -285.52, -757, 31.11, -337, 34, 0],
      [-534.42, 1.48, -287.03, -534.96, 1.38, -287, 31, 0],
    ],
  },
];

// Both ends of a close-up use the object's base. Sampling the terrain
// under the lens instead can shift a songbird by an entire frame on a slope.
const bases: Record<string, number> = {
  kites: terrainHeight(948, 431),
  bulbul: terrainHeight(-538, -297),
  banyan: terrainHeight(-604, -287),
  "white-eye": terrainHeight(-604, -287),
  redstart: terrainHeight(-604, -287),
  wagtail: terrainHeight(-542.092, -249.611),
  bougainvillea: terrainHeight(-536, -286.65),
};
export const natureScenes: readonly GuidedScene[] = compositions.map((scene) => {
  const base = bases[scene.id] ?? furongLevel;
  return {
    ...scene,
    views: scene.views.map(
      ([x, y, z, tx, ty, tz, fov, light]) =>
        [x, y + base, z, tx, ty + base, tz, fov, light] as const,
    ),
  };
});
