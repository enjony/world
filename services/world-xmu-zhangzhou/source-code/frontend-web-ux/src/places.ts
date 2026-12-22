import { distance, type Point, wings } from "./survey";

export type Place = Point & {
  id: string;
  name: string;
  district: string;
  yaw: number;
  pitch: number;
  note: string;
};
function pin(
  id: string,
  name: string,
  district: string,
  x: number,
  z: number,
  yaw: number,
  pitch: number,
  note: string,
): Place {
  return { id, name, district, x, z, yaw, pitch, note };
}
// This viewing point faces a tall façade between two lines of trees.
export const towerForecourt = { x: 4.8, z: -444.3 };
export const places = [
  pin(
    "gate",
    "正大门",
    "主楼群",
    0,
    175.4,
    0,
    0.335,
    "从两组金色门柱之间走进校园，图书馆就在中轴线上。",
  ),
  pin(
    "mirror",
    "镜池",
    "礼仪广场",
    1.8,
    113.5,
    -0.026,
    0.15,
    "水面映着图书馆。沿两侧棕榈树走，可以绕到旗台。",
  ),
  pin("library", "图书馆", "主楼群", 0, 13, 0, 0.31, "登上扇形石阶，抬头看层层出挑的屋檐。"),
  pin(
    "arcade",
    "连廊",
    "主楼群",
    33.91,
    -9.01,
    Math.PI / 2 + 0.026,
    0.041,
    "绿瓦下的步廊连接图书馆和两侧教学楼。",
  ),
  pin(
    "lotus",
    "湖畔荷塘",
    "湖滨步道",
    -92,
    -235.48,
    2.675,
    0.054,
    "从水岸回望，红瓦沿着湖面向两侧展开。",
  ),
  pin(
    "lake",
    "水上音乐广场",
    "湖滨步道",
    -238.75,
    -577.9,
    2.68159,
    -0.032,
    "沿山坡上的阶梯走向湖面，弧形红顶下是水上舞台。",
  ),
  pin(
    "science",
    "理工大楼",
    "教学区",
    84,
    -225,
    -0.38,
    0.146,
    "院落顺着湖岸转向，两侧都是教学楼。",
  ),
  pin("arts", "人文大楼", "教学区", 283, -143, -0.028, 0.116, "三列楼翼围合成两座狭长的庭院。"),
  pin(
    "north",
    "北区田径场",
    "北区",
    707,
    -256,
    1.935,
    0.054,
    "从跑道望向草坪，越过跑道可以看见北区宿舍。",
  ),
  pin("sports", "风雨球馆", "北区", 612, 53, 0.66, 0.14, "从球馆一角看檐口下的排柱和起伏的屋顶。"),
  pin(
    "dorms",
    "芙蓉园区",
    "北区",
    868,
    -268,
    0.67,
    0.145,
    "走进成排的红砖宿舍，往东可以看到高层公寓。",
  ),
  pin(
    "activity",
    "学生活动中心",
    "北区",
    669,
    -447,
    -1.61,
    0.161,
    "沿湖岸来到活动中心，北侧是若谷园区。",
  ),
  pin(
    "south",
    "南区田径场",
    "南区",
    -603,
    105,
    0.732,
    0.05,
    "环形跑道紧邻南区宿舍，向西可以回到校园主路。",
  ),
  pin("dining", "南区食堂", "南区", -524, 31, 0.1, 0.15, "顺着运动场旁的小路寻找食堂。"),
  pin(
    "teachers",
    "教师公寓",
    "南区",
    -1012,
    13,
    -0.3,
    0.27,
    "校园南端，错落的住宅楼沿着弯曲的道路排列。",
  ),
] as const;
export const origin = places[0];
export function placeFor(value: string | null) {
  return places.find((p) => value === p.id || value === p.name);
}
export function vicinity(point: Point) {
  let dist = Infinity,
    name = "校园步道";
  for (const place of places) {
    const d = distance(point, place);
    if (d < dist && d < 56) {
      name = place.name;
      dist = d;
    }
  }
  if (dist <= 23) return name;
  for (const wing of wings) {
    const d = distance(point, wing) - 0.32 * wing.w;
    if (d < dist && d < 80) {
      name = wing.name;
      dist = d;
    }
  }
  return name;
}
export const circuit = [
  { name: "镜池东侧", x: 22, z: 100, r: 5 },
  { name: "图书馆台阶", x: 0, z: 13, r: 6 },
  { name: "镜池西侧", x: -23, z: 81, r: 5 },
  { name: "正大门", x: 0, z: 158, r: 5 },
] as const;
