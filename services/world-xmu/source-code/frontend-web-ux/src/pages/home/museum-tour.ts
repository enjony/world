import type { GuidedScene } from "./scene-guide";
import { siteView as view } from "./mapped-lots";

// These six pins belong to the centenary layer. Use the existing exteriors
// and keep the original links to the college and photo scenes intact.
export const museumStops = [
  {
    key: "m389797",
    site: "b382402",
    name: "海洋科技博物馆",
    building: "曾呈奎楼",
    aliases: ["厦门大学海洋科技博物馆", "海洋博物馆"],
    note: "据海洋与地球学院介绍，首期展览曾展出嘉庚水母标本和珊瑚礁生态缸。转到空中，可以看到曾呈奎楼红瓦之间的白色中庭。",
    views: [view(-918, 186, 1.73, -975, 146, 9.5, 43), view(-911, 225, 40, -982, 147, 9, 52)],
  },
  {
    key: "m389796",
    site: "b382404",
    name: "生物博物馆",
    building: "成义楼",
    aliases: ["厦门大学生物博物馆"],
    note: "从上弦场西侧的台阶往上看，长长的红瓦坡顶沿着跑道展开。百年校庆地图把生物博物馆标在这座楼里。",
    views: [view(-868, 89, 1.65, -906.5, 49.8, 8.2, 56), view(-951, 107, 38, -908, 55, 9, 52, 1)],
  },
  {
    key: "m389794",
    site: "b382468",
    name: "人类博物馆",
    building: "博学楼",
    aliases: ["厦门大学人类博物馆"],
    note: "从北侧门前往上望，几排方窗沿着石墙延伸。转到空中，可以看到博学楼与科学艺术中心两种截然不同的屋顶。",
    views: [view(-648.5, -104, 1.72, -663, -81, 9, 63), view(-628, -26, 28, -666, -84, 8.4, 53)],
  },
  {
    key: "m389795",
    site: "b382371",
    name: "革命史展览馆",
    building: "同安一",
    aliases: ["厦门大学革命史展览馆", "革命史馆"],
    note: "群贤楼群西侧，棕榈树排在绿色屋檐下。沿着拱廊向东，就到了群贤一。",
    views: [
      view(-1045.7, -265.3, 1.69, -1038, -294, 6, 59),
      view(-1079, -229, 32, -1041, -291, 6, 48),
    ],
  },
  {
    key: "m389666",
    site: "b382373",
    name: "百年校史馆",
    building: "群贤一",
    aliases: ["厦门大学百年校史馆", "校史馆", "陈嘉庚纪念馆"],
    note: "百年校庆地图将校史馆和陈嘉庚纪念馆标在群贤一。站在广场上，陈嘉庚铜像就在中央拱门前。",
    views: [view(-994, -215, 1.7, -973, -256, 8, 48), view(-944, -165, 44, -979, -252, 8, 50, 1)],
  },
  {
    key: "m389792",
    site: "b382375",
    name: "鲁迅纪念馆",
    building: "集美一",
    aliases: ["厦门大学鲁迅纪念馆", "中国近现代文学展览馆"],
    note: "从群贤一沿棕榈道往东，门楣上能读到鲁迅纪念馆的金字。校庆地图也在这里标出中国近现代文学展览馆。",
    views: [view(-932, -205, 1.73, -922, -225, 6, 53), view(-922, -158, 29, -903, -219, 6.1, 51)],
  },
] as const;

export function museumVisit(site: string) {
  const index = museumStops.findIndex((p) => p.site === site);
  if (index < 0) return;
  return "?scene=museums&angle=" + (2 * index + 1);
}
export function exhibitByName(query: string) {
  const q = query.replace(/^厦门大学|^厦大/, "");
  const i = museumStops.findIndex((p) => p.name === q || p.aliases.some((v) => v === q));
  return i < 0 ? undefined : museumVisit(museumStops[i]!.site);
}
export const museumTour: GuidedScene = {
  id: "museums",
  name: "校庆展馆巡游",
  aliases: ["展馆巡游", "厦大博物馆", "校庆展馆"],
  area: "展馆巡游 · 室外导览",
  fitPortrait: true,
  note: "沿百年校庆地图探访六座展馆的建筑。展陈与开放信息以各馆公告为准。",
  views: museumStops.flatMap((p) => p.views),
  chapters: museumStops.flatMap(({ name, building, note }, i) => {
    const chapter = { name, building: building + " · 百年校庆地图", note, walk: 2 * i };
    return [chapter, chapter];
  }),
};
