import records from "../../../../../data/survey/xmu-map/places.json" with { type: "json" };
import { dockHeading, dockOrigin } from "./training-dock";
import type { Point } from "./game";

export type Place = Point & {
  key: string;
  name: string;
  kind: string;
  walk: number[];
  aliases?: string[];
  view?: string;
  order?: number;
};
export const campusPlaces: Place[] = [
  ...records,
  {
    key: "watersports",
    name: "水上运动中心",
    aliases: ["水上训练基地", "情人谷水上训练基地", "水上运动基地"],
    kind: "运动",
    x: dockOrigin.x + Math.sin(dockHeading) * 8,
    z: dockOrigin.z - Math.cos(dockHeading) * 8,
    walk: [dockOrigin.x, dockOrigin.z],
    order: 4,
    view: "?place=情人谷水上训练基地",
  },
];

export function walkStart(p: Place) {
  const x = p.walk[0]!,
    z = p.walk[1]!;
  return { x, z, yaw: Math.atan2(p.x - x, z - p.z) };
}

export function publicMap(p: Place) {
  const route = p.key.startsWith("b")
    ? "detail/fireBound"
    : p.key.startsWith("s")
      ? "detail/scenery"
      : "poi/detail/poi";
  const id = p.key.match(/^[bsp](\d+)/)?.[1];
  return id ? "https://map.xmu.edu.cn/#/" + route + "/" + id : undefined;
}
const digits = "〇一二三四五六七八九";
function normalized(s: string) {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/厦门大学|厦大/g, "")
    .replace(/号楼|[、·()\s\-]/g, "")
    .replace(/(一|二)?十([一二三四五六七八九])?/g, (_, decade, unit) =>
      String((decade === "二" ? 20 : 10) + (unit ? digits.indexOf(unit) : 0)),
    )
    .replace(/[〇一二三四五六七八九]/g, (c) => String(digits.indexOf(c)))
    .replace(/0+(?=\d)/g, (m, i, v) => (i && /\d/.test(v[i - 1]) ? m : ""));
}
const keys = new Map(campusPlaces.map((p) => [p, [p.name, ...(p.aliases ?? [])].map(normalized)]));
export function searchPlaces(query: string, category: string) {
  const q = normalized(query);
  const list = campusPlaces.filter((p) => !category || p.kind === category);
  if (!q) return list;
  const score = (p: Place) =>
    Math.min(
      ...keys.get(p)!.map((v) => (v === q ? 0 : v.startsWith(q) ? 1 : v.includes(q) ? 2 : 3)),
    );
  return list.filter((p) => score(p) < 3).sort((a, b) => score(a) - score(b));
}
