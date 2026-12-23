export { stairStarts } from "./stair-starts";
import { eastSlope } from "./east-slope";
import { diningWalk } from "./dining-tour";
import { stationTour } from "./station-tour";
import { museumTour } from "./museum-tour";
import { housingScene } from "./haiyun-housing";
import { lawCourts } from "./law-courts-plan";
import { yanwuScene } from "./yanwu-plan";
import { fieldTour } from "./field-trip";
import { sportScenes } from "./sport-scenes";
import { kindergartenScene } from "./kindergarten";
import { factoryScene } from "./jiannan-water";
import { climbingScene } from "./climbing";
import { huaqiaoScene } from "./huaqiao";
import { yifuScene } from "./yifu";
import { mailScene } from "./campus-mail";
import { nurseryScene } from "./nursery";
import { teachingScene } from "./zengcuoan-teaching";
import { haibinScene } from "./haibin-residences";
import { dananScene } from "./danan-kindergarten";
import { duskScenes } from "./dusk-scenes";
import { trailScenes } from "./trail-scenes";
import { natureScenes } from "./nature-scenes";
import { collegeScenes, type CollegeScene } from "./college-scenes";
import { postcardScenes } from "./postcard-scenes";
import { terrainHeight } from "./relief";

export type GuidedScene = Pick<CollegeScene, "id" | "name" | "area" | "note" | "views"> &
  Partial<Pick<CollegeScene, "building">> & {
    aliases?: string[];
    fitPortrait?: boolean;
    // A multi-stop tour can pair a high photograph with its own entrance.
    chapters?: readonly { name: string; building: string; note: string; walk: number }[];
  };

const groups = [
  { prefix: "college", label: "院系导览", list: collegeScenes },
  {
    prefix: "scene",
    label: "厦园风景",
    list: [
      ...postcardScenes,
      ...natureScenes,
      ...duskScenes,
      ...trailScenes,
      kindergartenScene,
      ...sportScenes,
      fieldTour,
      yanwuScene,
      lawCourts,
      housingScene,
      dananScene,
      haibinScene,
      teachingScene,
      nurseryScene,
      mailScene,
      museumTour,
      stationTour,
      diningWalk,
      eastSlope,
      yifuScene,
      huaqiaoScene,
      climbingScene,
      factoryScene,
    ],
  },
] as const;

const key = (prefix: string, entry: GuidedScene) => prefix + "-" + entry.id;
export const guideEntries = new Map(
  groups.flatMap(({ prefix, list }) =>
    list.map(
      (entry: GuidedScene, index) => [key(prefix, entry), { entry, list, prefix, index }] as const,
    ),
  ),
);

// A high viewpoint may be over a roof. Prefer the corresponding ground
// camera and let Game.teleport validate its footprint before walking.
export function walkFromScene(scene: GuidedScene, angle: number) {
  const chosen = scene.views[scene.chapters?.[angle]?.walk ?? angle] ?? scene.views[0]!;
  const gap = ([x, y, z]: GuidedScene["views"][number]) => Math.abs(y - terrainHeight(x, z) - 1.7);
  const shot = gap(chosen) < 4 ? chosen : scene.views.reduce((a, b) => (gap(a) <= gap(b) ? a : b));
  const [x, , z, tx, ty, tz] = shot;
  const yaw = Math.atan2(tx - x, z - tz);
  const pitch = Math.atan2(terrainHeight(x, z) + 1.7 - ty, Math.hypot(tx - x, tz - z));
  return [{ x, z }, yaw, Math.min(0.28, Math.max(-0.36, pitch))] as const;
}

const el = (id: string) => document.getElementById(id)!;
export function sceneGuide(
  place: HTMLSelectElement,
  open: () => void,
  select: (n: number) => void,
) {
  const panel = el("sceneGuide");
  for (const { prefix, label, list } of groups) {
    const group = document.createElement("optgroup");
    group.label = label;
    for (const entry of list) group.append(new Option(entry.name, key(prefix, entry)));
    place.append(group);
    el(prefix + "Tour").onclick = () => {
      place.value = key(prefix, list[0]!);
      open();
    };
  }
  const step = (direction: number) => {
    const current = guideEntries.get(place.value);
    if (!current) return;
    const { prefix, list, index } = current;
    place.value = key(prefix, list[(index + list.length + direction) % list.length]!);
    select(0);
  };
  el("prevScene").onclick = () => step(-1);
  el("nextScene").onclick = () => step(1);
  return {
    requested(search: URLSearchParams) {
      for (const { prefix, list } of groups) {
        const request = search.get(prefix);
        const entry = list.find((item) => item.id === request || item.name === request);
        if (entry) return key(prefix, entry);
      }
    },
    display(angle: number) {
      const current = guideEntries.get(place.value);
      panel.hidden = !current;
      if (!current) return;
      const { entry, list, index } = current;
      panel.dataset.angle = String(angle);
      el("sceneIndex").textContent = [entry.area, index + 1 + " / " + list.length].join("　");
      const content = entry.chapters?.[angle] ?? entry;
      el("sceneName").textContent = content.name;
      el("sceneBuilding").textContent = content.building ?? "";
      el("sceneNote").textContent = content.note;
      return content;
    },
  };
}
