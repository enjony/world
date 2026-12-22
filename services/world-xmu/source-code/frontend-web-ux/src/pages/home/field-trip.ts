import type { GuidedScene } from "./scene-guide";
import { sportsPoint } from "./haiyun-sports-grade";
import { terrainHeight } from "./relief";

type Visit = {
  key: string;
  name: string;
  aliases: string[];
  origin: { label: string; url: string };
  x: number;
  z: number;
  walk: number[];
  view: string;
  kind: string;
};
const osm = (id: number, relation = false) => ({
  label: "OSM",
  url: "https://www.openstreetmap.org/" + (relation ? "relation/" : "way/") + id,
});
const fields = [
  [
    "haiyun-ball",
    "海韵学生公寓棒垒球练习场",
    [
      "棒球场",
      "垒球场",
      "棒垒球场",
      "棒球练习场",
      "海韵棒球场",
      "海韵北区运动场",
      "海韵运动场",
      "海韵棒垒球场",
    ],
    { label: "体育教学部", url: "https://tyjxb.xmu.edu.cn/info/1050/1519.htm" },
    40,
    43,
    10.6,
    86,
    43,
    42,
    2.6,
  ],
  [
    "haiyun-basket",
    "海韵北区篮球场",
    ["海韵篮球场", "学生公寓篮球场"],
    osm(1486219856),
    41,
    116,
    37,
    135,
    55,
    112,
    2.55,
  ],
  [
    "haiyun-tennis",
    "海韵北区网球场",
    ["海韵网球场", "学生公寓网球场"],
    osm(1486219857),
    61,
    158,
    47,
    158,
    69,
    151,
    1.6,
  ],
  [
    "haiyun-track",
    "海韵北区田径场",
    ["海韵田径场", "海韵跑道", "海韵足球场", "学生公寓田径场", "海韵学生公寓运动场"],
    osm(20294581, true),
    42,
    249,
    16,
    222,
    48,
    263,
    2,
  ],
] as const;
// These sites are observed on a separate university source or in aerial
// imagery. They must not acquire fictitious university boundary numbers.
export const fieldVisits: Visit[] = fields.map(([key, name, aliases, origin, u, v, a, b], i) => {
  const [x, z] = sportsPoint(u, v);
  return {
    key,
    name,
    aliases: [...aliases],
    origin,
    x,
    z,
    walk: sportsPoint(a, b),
    kind: "运动",
    view: "?scene=haiyun-sports&angle=" + (i + 1),
  };
});
const views = fields.map((field): GuidedScene["views"][number] => {
  const [x, z] = sportsPoint(field[6], field[7]);
  const [tx, tz] = sportsPoint(field[8], field[9]);
  return [x, terrainHeight(x, z) + 1.72, z, tx, terrainHeight(tx, tz) + field[10], tz, 59, 0];
});
export const fieldTour: GuidedScene = {
  id: "haiyun-sports",
  name: "海韵北区运动场",
  building: "海韵学生公寓棒垒球练习场",
  area: "海韵学生公寓北侧",
  fitPortrait: true,
  note: "从本垒看向扇形外场，沿球网外的人行通道往东南走。越过篮球场、网球场，红色跑道围着最南端的足球场。",
  views: [...views, [1436, 212, -830, 1279, 15, -667, 56, 0]],
};
