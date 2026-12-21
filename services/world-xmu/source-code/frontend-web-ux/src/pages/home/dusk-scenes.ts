import { beachZ } from "./beach-profile";
import type { GuidedScene } from "./scene-guide";
import { terrainHeight } from "./relief";

const compositions: readonly GuidedScene[] = [
  {
    id: "dusk",
    name: "厦园晚霞",
    area: "芙蓉湖",
    note: "越过嘉庚楼群的红瓦屋脊，夕阳下的双子塔亮起蓝色灯带。回到湖边，能看到颂恩楼的拱窗与倒影。",
    views: [
      [-482, 162, -363, -757, 86, -337, 51, 1],
      [-742, 52, -692, -757, 64, -337, 19, 1],
      [-540, 1.68, -232, -757, 37, -337, 52, 1],
    ],
  },
  {
    id: "baicheng-beach",
    name: "白城沙滩",
    area: "白城海岸",
    note: "海边的树荫下停着条纹顶篷双座脚踏车。向西望是演武大桥与双子塔，向东沿潮线走，浪花漫过细石与湿沙。",
    views: [
      [-251, 5.6, 230, -276, 3, 255, 50, 0],
      [-263.6, 1.66, Math.min(278.5, beachZ(-263.6, 8)), -455, 11, 230, 46, 0],
      [-236, 1.64, beachZ(-236, 3.55), -151, 4, beachZ(-151, 2.9), 48, 0],
    ],
  },
];

// Preserve the aerial sight lines to the two towers in survey coordinates.
// The walk button uses the lower viewpoint over the lake's eastern shore.
export const duskScenes: readonly GuidedScene[] = compositions.map((scene) => ({
  ...scene,
  views: scene.views.map(
    ([x, y, z, tx, ty, tz, fov, light]) =>
      [x, y < 10 ? terrainHeight(x, z) + y : y, z, tx, ty, tz, fov, light] as const,
  ),
}));
