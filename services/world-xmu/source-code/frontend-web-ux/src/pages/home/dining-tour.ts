import { groveName, canteen } from "./nanguang-plan";
import type { Place } from "./campus-index";
import type { GuidedScene } from "./scene-guide";
import { siteView as view } from "./mapped-lots";

const id = "dining-walk";
const stops = [
  {
    keys: ["b382446"],
    name: "蔡清洁楼",
    aliases: ["海外教育服务中心", "留学生服务中心"],
    building: "南光片区 · 坡顶",
    note: "从蔡清洁楼前往西走，经过联兴楼，路边有一段向北下行的石阶，通往芙蓉楼群和南光餐厅。",
    views: [view(-532.8, -11.6, 1.67, -511, 3, 5.2, 59), view(-465, -119, 78, -564, -39, 3, 55)],
  },
  {
    keys: ["nanguang-garden"],
    name: groveName,
    aliases: ["南光林坡", "南光林地", "南光林荫道", "南光步道", "南光石阶", "南光餐厅后山"],
    building: "南光餐厅以南 · 林间步道",
    note: "沿树下的石阶往北下坡，到坡脚再向东，穿过餐厅和树林之间的小路。石阶的上下端在游戏里相差约六米。这里按地貌命名。",
    views: [view(-606.5, -35, 1.7, -612, -58, 1.89, 58), view(-620, 20, 91, -559, -35, 4, 53)],
  },
  {
    keys: ["b382450", "p389981"],
    name: "南光餐厅",
    aliases: ["南光食堂"],
    building: "芙蓉一舍旁 · 东侧入口",
    note: "红色招牌下是餐厅入口，正面有两级台阶，旁边是缓坡。沿墙角向南转，顺着林缘的小路可以回到石阶。",
    views: [
      view(
        canteen.x + 10 * Math.sin(canteen.yaw),
        canteen.z + 10 * Math.cos(canteen.yaw),
        1.66,
        canteen.x,
        canteen.z,
        3.5,
        60,
      ),
      view(-504, -72.7, 1.68, -516, -80.8, 3.81, 57),
    ],
  },
  {
    keys: ["b389965", "p389983"],
    name: "东苑餐厅",
    aliases: ["东苑食堂"],
    building: "校图餐饮点 · 东苑球场东侧",
    note: "东苑球场和餐厅楼群隔路相望，沿小路向南走就到芙蓉隧道西口。这里展示校图里的室外位置，营业情况以学校公告为准。",
    views: [view(-326, -185, 1.7, -288, -202, 6.5, 52), view(-338, -165, 41, -290, -202, 7, 54)],
  },
  {
    keys: ["p389989"],
    name: "凌云餐厅",
    aliases: ["凌云食堂"],
    building: "校图餐饮点 · 勤业四号楼附近",
    note: "校图把这个餐饮点标在勤业四号楼一带。顺着楼前的坡道可以望见勤业片区。这里只展示楼外环境，未确认具体入口和营业情况。",
    views: [view(-375, -434, 1.67, -397, -448, 4.95, 52), view(-340, -412, 35, -380, -449, 6, 54)],
  },
] as const;
export const diningStops = stops.map((stop, i) => ({
  ...stop,
  view: "?scene=" + id + "&angle=" + (2 * i + 1),
}));
export const diningWalk: GuidedScene = {
  id,
  name: "林间石阶与校园餐厅",
  area: "餐厅导览 · 室外",
  fitPortrait: true,
  note: "从南光的石阶走到餐厅，再看东苑和凌云的校图餐饮点。",
  views: diningStops.flatMap((s) => s.views),
  chapters: diningStops.flatMap(({ name, building, note }, i) => {
    const chapter = { name, building, note, walk: i * 2 };
    return [chapter, chapter];
  }),
};

export function atDining(place: Place): Place {
  const stop = diningStops.find((s) => s.keys.some((k) => k === place.key));
  if (!stop) return place;
  const [x, , z, u, , v] = stop.views[0];
  return {
    ...place,
    walk: [x, z],
    look: [u, v],
    view: place.view ?? stop.view,
    aliases: [...new Set([...(place.aliases ?? []), ...stop.aliases])],
  };
}
const grove = stops[1];
export const gardenVisit = atDining({
  key: grove.keys[0],
  name: grove.name,
  kind: "校园风光",
  origin: { label: "OSM", url: "https://www.openstreetmap.org/way/301007741" },
  x: -562,
  z: -33,
  walk: [-606.5, -35],
});
