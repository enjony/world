import records from "../../../../../data/survey/xmu-map/places.json" with { type: "json" };
import { eastKey, eastSlope, eastWalk } from "./east-slope";
import { atDining, gardenVisit } from "./dining-tour";
import { atStation } from "./station-tour";
import { museumStops, museumVisit } from "./museum-tour";
import { teachingAliases } from "./zengcuoan-plan";
import { haibinHomes, homeEntrance, homeName } from "./haibin-lots";
import { housingScene, housingWalk } from "./haiyun-housing";
import { staffPlan } from "./east-plan";
import { lawVisit } from "./law-courts-plan";
import { yanwuVisit } from "./yanwu-plan";
import { fieldVisits } from "./field-trip";
import { sportScenes } from "./sport-scenes";
import { dockHeading, dockOrigin } from "./training-dock";
import type { Point } from "./game";
import { chenWalk, songenWalk } from "./atlas";

export type Place = Point & {
  key: string;
  name: string;
  kind: string;
  walk: number[];
  // Face an entrance when the official pin is over another part of the complex.
  look?: number[];
  pitch?: number;
  aliases?: string[];
  origin?: { label: string; url: string };
  view?: string;
  order?: number;
};
// IAEC identifies these as the overseas education centre and residences.
// Keep the map's own names, IDs and coordinates intact.
const localNames: Record<string, string[]> = {
  ...Object.fromEntries(sportScenes.map((p) => [p.site, p.aliases])),
  b390034: teachingAliases,
  p390036: ["勤业餐厅公厕"],
  p390038: ["芙蓉餐厅公厕"],
  b382452: ["南光五号楼", "国际学生公寓五号楼", "外国留学生宿舍五号楼", "留学生公寓五号楼"],
  b382454: ["南光四号楼", "国际学生公寓四号楼", "外国留学生宿舍四号楼", "留学生公寓四号楼"],
};
const haibinNames = new Map(haibinHomes.map((home) => [homeName(home[0]), home]));
// Keep the school's original pin in the survey file. For the playable
// directory use the roof and uphill approach registered against the aerial.
function playable(p: Place): Place {
  // The survey walk point is inside the closed courtyard. Use the same
  // lakeside forecourt as the numbered stop, retaining the original pin.
  if (p.key === "b377588") {
    const [x, z, yaw, pitch] = songenWalk;
    return { ...p, walk: [x, z], pitch, look: [x + Math.sin(yaw), z - Math.cos(yaw)] };
  }
  // The Haibin East perimeter runs along the north side of this block.
  // Approach its south façade from the residential lane inside the wall.
  if (p.key === "b510670") return { ...p, walk: [642, 201], look: [642, 187], pitch: -0.24 };
  if (p.key === "s389684")
    return {
      ...p,
      walk: [chenWalk.x, chenWalk.z],
      pitch: chenWalk.pitch,
      look: [chenWalk.x + Math.sin(chenWalk.yaw), chenWalk.z - Math.cos(chenWalk.yaw)],
      view: "?place=陈嘉庚铜像&angle=6",
    };
  if (p.kind === "交通") return atStation(p);
  if (p.key === eastKey)
    return {
      ...p,
      walk: [eastWalk.x, eastWalk.z],
      look: [458, 280],
      aliases: eastSlope.aliases!.filter((n) => n !== p.name),
      view: "?scene=" + eastSlope.id,
    };
  const home = haibinNames.get(p.name);
  if (home) {
    const [n, x, z] = home;
    const aliases =
      n > 100
        ? ["博后公寓" + (n - 100)]
        : ["海滨小区" + n + "号楼", ...(n === 16 ? ["海滨小区", "海滨教工住宅"] : [])];
    return {
      ...p,
      x,
      z,
      walk: homeEntrance(home),
      aliases: [...(p.aliases ?? []), ...aliases],
      view: "?scene=haibin-residences",
    };
  }
  const museum = museumStops.find((m) => m.site === p.key);
  if (museum) {
    const [x, , z, u, , v] = museum.views[0];
    return {
      ...p,
      aliases: [...new Set([...(p.aliases ?? []), ...museum.aliases])],
      view: p.view ?? museumVisit(p.key),
      ...(!p.view ? { walk: [x, z], look: [u, v] } : {}),
    };
  }
  return localNames[p.key] ? { ...p, aliases: [...(p.aliases ?? []), ...localNames[p.key]!] } : p;
}

export const campusPlaces: Place[] = [
  ...records.map(playable).map(atDining),
  gardenVisit,
  ...fieldVisits,
  yanwuVisit,
  lawVisit,
  {
    key: "haiyun-housing",
    name: housingScene.name,
    kind: "居住",
    aliases: housingScene.aliases!,
    x: staffPlan[2]![0],
    z: staffPlan[2]![1],
    walk: housingWalk,
    origin: { label: "OSM", url: "https://www.openstreetmap.org/way/1587334090" },
    view: "?scene=" + housingScene.id,
  },
  {
    key: "climbing",
    name: "攀岩基地",
    kind: "运动",
    x: -260,
    z: -766,
    walk: [-243.5, -761.1],
    aliases: ["思源谷攀岩场", "攀岩墙", "攀岩中心", "攀岩场", "厦大攀岩基地"],
    origin: { label: "体育教学部", url: "https://tyjxb.xmu.edu.cn/info/1050/1520.htm" },
    view: "?scene=climbing",
  },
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
    z = p.walk[1]!,
    [u, v] = p.look ?? [p.x, p.z];
  return { x, z, yaw: Math.atan2(u! - x, z - v!) };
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
