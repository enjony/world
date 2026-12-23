import { stairStarts } from "./stair-starts";
import { inscription } from "../../shared/inscription";
import { branch } from "./zengcuoan-plan";
import { fieldLevel } from "./heightmap";
import type { PrepareArrival } from "./atlas";
import type { Game, Point } from "./game";
import { diningStops } from "./dining-tour";
import { stationVisits, stationTour } from "./station-tour";
import { exhibitByName } from "./museum-tour";
import { fieldVisits } from "./field-trip";
import { guideEntries, sceneGuide } from "./scene-guide";
import { framing } from "./framing";
import { gates, gatePoint, type Gate } from "./gates";
import { terrainHeight, tunnelFloor, lakeLevel } from "./relief";
import { dockHeading, dockPoint } from "./training-dock";
import { dockView, viewpointName } from "./model-transfer";
import registry from "./reference-views.json" with { type: "json" };
import { setLight, sunVector } from "./light-study";
import * as T from "three";

// Eye and target positions in the same east/south metre grid as the map.
export const lenses: [string, number, number, number, number, number, number, number][] = [
  ["大南校门", -769, 2.1, -520, -745.8, 6.7, -510, 41],
  ["芙蓉湖 · 颂恩楼", -545, 0.898, -247, -757, 15.6, -337, 49],
  ["建南大会堂 · 上弦场", -810, 2.9, 118, -719, 12, 14, 37],
  ["群贤校门", -1193.18, 1.64, -324.07, -1160.8, 3.21, -308.2, 39],
  ["南普陀寺", -872, 2.42, -652, -853, 7, -703, 35],
  ["白城沙滩", -259, 12, 210, -147, 3, 375, 48],
  ["世茂双子塔", -1211, 3.85, -85, -1650, 134, -144, 49],
  ["白城校门", -280.55, 1.65, 179, -283.3, 8.25, 155, 42],
  ["演武场", -1027, 28, 15, -971, 9, -103, 46],
  ["群贤楼群", -1007, 3.35, -196, -977, 11.5, -250, 37],
  ["三家村广场", -506, 2.46, -93, -490, 3.14, -110, 58],
  ["颂恩楼", -690, 3.5, -305, -757, 32, -337, 67],
  ["上弦场", -725, 4.8, 44, -736, 1.32, 114, 56],
  ["自钦楼", -463.5, 1.78, -115.8, -490, 10.36, -137.8, 42],
  ["思明校区", -495, 496, 375, -692, 0, -216, 55],
  ["凌云路 · 回头弯", -257, 14, -247, -179, 20, -216, 60],
  ["情人谷 · 思源谷", -101, 42.74, -343.9, -98.5, 42.33, -354, 56],
  ["情人谷 · 水库", -96, 42.68, -365, -22, 43, -397, 65],
  ["艺术学院", 488, 4, 469, 489, 11, 437, 48],
  ["法学院", 245, 2.7, 227, 245, 8, 254, 54],
  ["芙蓉隧道", -114, 1.8, -122.9, -35, 1.86, -128, 68],
  ["厦大学生公寓", 898, 3, -232, 913, 8, -265, 62],
  ["厦大海韵校区", 983, 2.7, 479, 934, 7.1, 472.4, 54],
  ["凌云隧道", 178, 23.8, -23, 198, 29, -71, 53],
];
const el = (id: string) => document.getElementById(id)!;
type Shot = [number, number, number, number, number, number, number, number];

// Legacy atlas elevations were measured from the old plain, reservoir or
// road. Rebase each eye and target once. The new guided tours and gate
// cameras are already absolute. A tunnel lens belongs to the road below.
function surveyShot(name: string, index: number, shot: Readonly<Shot>): Shot {
  const [x, y, z, tx, ty, tz, fov, light] = shot;
  let eye = terrainHeight(x, z),
    target = terrainHeight(tx, tz);
  if (name.startsWith("芙蓉隧道")) {
    eye = target = tunnelFloor;
  } else if (name.startsWith("情人谷") || name.startsWith("思源谷")) {
    eye = target = lakeLevel - 41;
  } else if (name === "凌云隧道") {
    const [a, b] = [
      [24.3, 25.1],
      [31.1, 30],
      [29.9, 31.6],
      [22, 26],
    ][index]!;
    eye -= a!;
    target -= b!;
  } else if (name === "凌云路 · 回头弯") {
    eye -= 11;
    target -= 16;
  } else if (name.startsWith("建南大会堂") || name === "上弦场") {
    // The original lenses count the full stand rise from the track.
    eye = target = fieldLevel;
  } else if (name.startsWith("艺术学院")) {
    target = terrainHeight(479, 389);
    if (name.endsWith("穿楼通道")) eye = Math.max(eye, target);
  } else if (name === "法学院") {
    target = terrainHeight(266, 294);
  } else if (name.startsWith("陈嘉庚铜像") && y > 3) {
    eye = target = terrainHeight(-986.057, -230.611);
  } else if (name.startsWith("鲁迅石雕")) {
    eye = target = terrainHeight(-752, -71);
  } else if (name === "海韵学生公寓餐厅") {
    eye = target = terrainHeight(x < 1000 ? 803 : 1154, x < 1000 ? -330 : -342);
  } else if (name === "海韵学生公寓图书馆") {
    eye = target = terrainHeight(branch.x, branch.z);
  }
  return [x, eye + y, z, tx, target + ty, tz, fov, light];
}
const surveyLenses = lenses.map(([name, ...view]) => surveyShot(name, 3, [...view, 0]));

// The campaign cameras look along the real float, across the western
// training lanes to the skyline, and vertically through the inlet.
function dockCameras(): Shot[] {
  const elevated = dockPoint(0.35, 32.5),
    apron = dockPoint(0, -3.3);
  const lookout = dockPoint(-5.1, 1.6);
  const water = dockPoint(6, 18),
    shed = dockPoint(-4, -10);
  return [
    [elevated.x, lakeLevel + 18, elevated.z, apron.x, lakeLevel + 0.65, apron.z, 44, 0],
    [
      lookout.x,
      lakeLevel + 17.8,
      lookout.z,
      lookout.x + Math.sin(dockHeading) * 68,
      lakeLevel + 11.8,
      lookout.z - Math.cos(dockHeading) * 68,
      36,
      1,
    ],
    [water.x, lakeLevel + 5.4, water.z, shed.x, lakeLevel + 1.64, shed.z, 35, 0],
    [85, lakeLevel + 66, -345, 85, lakeLevel, -346, 49, 0],
  ];
}

// Distinct from the registered photographs, including at gates that already
// have paired views. The three shots show the approach, side and surroundings.
function gateCameras(gate: Gate): Shot[] {
  const { x, z, height, width } = gate;
  const floor = terrainHeight(x, z);
  const aim = floor + height * 0.43;
  const shot = (u: number, v: number, h: number, fov: number): Shot => {
    const eye = gatePoint(gate, u, v);
    return [
      eye.x,
      Math.max(floor + h, terrainHeight(eye.x, eye.z) + 1.65),
      eye.z,
      x,
      aim,
      z,
      fov,
      0,
    ];
  };
  if (gate.id === "baicheng") {
    // Keep the street-level lens below the viaduct and the other two above it.
    return [shot(0, 11.5, 1.65, 91), shot(-15, 24, 25, 53), shot(27, 42, 47, 55)];
  }
  if (gate.id === "south") {
    // Look across the fountain and laterally past the name stone.
    return [shot(0, 34, 6.6, 51), shot(-11, 19, 5.5, 62), shot(31, 48, 45, 51)];
  }
  if (gate.id === "qunxian")
    return [shot(0, 25, 1.75, 52), shot(7, 18, 4.6, 58), shot(21, 34, 38, 56)];
  // The trees on the left verge conceal the opening from that side.
  const right = ["danan", "daxue", "haibin"].includes(gate.id);
  const side = right
    ? shot(width * 0.3, width * 0.57, Math.max(4.7, height * 0.36), 55)
    : shot(-width * 0.48, width * 0.64, Math.max(3.2, height * 0.55), 48);
  const aerial = gate.id === "dongqu" ? -0.61 : 0.61;
  return [shot(0, width * 0.74, 1.75, 52), side, shot(width * aerial, width, width * 1.12, 56)];
}

export function viewpoints(
  camera: T.PerspectiveCamera,
  sun: T.DirectionalLight,
  scene: T.Scene,
  game: Game,
  followPoint: (p: Point & { name: string }, walked: boolean) => void,
  requestStations: () => void,
  prepareArrival: PrepareArrival,
) {
  let index = -1;
  const bar = el("viewfinder");
  const frame = framing(camera, bar);
  const menu = el("menu") as HTMLDialogElement;
  const place = el("placeStudy") as HTMLSelectElement;
  const lighting = el("lightStudy") as HTMLSelectElement;
  const plinth = el("plinth");
  const statue = "陈嘉庚铜像";
  let statueIndex = 5;
  // Supplemental inspection cameras are independent of the paired photo atlas.
  const library: Record<string, readonly Readonly<Shot>[]> = {
    ...(registry as unknown as Record<string, Shot[]>),
    "科学艺术中心 · 二楼侧梯": [[-707.65, 2.06, -98.009, -699.823, 5.4, -116.523, 52, 0]],
    联兴楼: [[-577.95, 2.21, 52.21, -575.29, 5.62, 38.43, 54, 0]],
    海韵实验楼: [[845.46, 2.38, 432.99, 847, 3.57, 416, 56, 0]],
    "厦门软件园一期 · 园区漫游": [
      [936, 76, 549, 1056, 23, 363, 52, 0],
      [1051, 3.5, 405, 1061, 19, 315, 55, 0],
      [957.6, 2.31, 475, 989, 4.3, 478, 38, 0],
      [1180, 276, 531, 1166, 0, 190, 54, 0],
    ],
    "大南校门公交场站 · 全景": [
      [-780, 34, -513, -757, 1.3, -542, 49, 0],
      [-765.66, 2.05, -531.51, -754.77, 1.69, -542.16, 50, 0],
      [-775, 2.4, -558, -748, 4.7, -524, 45, 0],
    ],
    "艺术学院 · 穿楼通道": [
      [530.2, 2.09, 429.2, 511.3, 1.87, 426.2, 58, 0],
      [459, 1.82, 423.46, 500, 1.71, 425.61, 47, 0],
      [488, 1.72, 425, 523.5, 1.72, 426.9, 68, 0],
      [549, 81, 496, 490, 6, 411, 55, 0],
    ],
    "鲁迅石雕 · 面部": [[-752.86, 4.117, -73.8, -752.143, 4.29, -71.108, 15.5, 0]],
    // Look squarely at the relief from three metres in front of the granite.
    [inscription]: [
      [-987.771, 1.79, -226.94, -986.057, 1.79, -230.611, 39, 0],
      [-987.771, 2.29, -226.94, -986.057, 2.29, -230.611, 15.8, 0],
    ],
    "陈嘉庚铜像 · 面部": [[-987.62, 6.135, -228.53, -986.11, 6.347, -230.48, 15.42, 0]],
  };
  // Retain the five paired photographs in the campus viewer. In the game
  // their original lenses now look into relocated walls. Resolve the old
  // ?place links (including angles 1–5) through the matching tour alias.
  delete library["海韵北区教工住宅"];
  const guide = sceneGuide(
    place,
    () => el("photos").click(),
    (angle) => select(angle),
  );
  for (const name of Object.keys(library)) {
    library[name] = library[name]!.map((shot, i) => surveyShot(name, i, shot));
    place.add(new Option(name, name));
  }
  library[dockView] = dockCameras();
  place.add(new Option(dockView, dockView));
  for (const [name, { entry }] of guideEntries) library[name] = entry.views;
  const gateOptions = document.createElement("optgroup");
  gateOptions.label = "校门漫游";
  const routes = new Map<string, Gate>();
  for (const gate of gates) {
    const key = "gate-" + gate.id;
    library[key] = gateCameras(gate);
    routes.set(key, gate);
    gateOptions.append(new Option(gate.name + " · 漫游", key));
  }
  place.append(gateOptions);
  const visitGate = el("visitGate");
  const changeLight = (n: number) => {
    lighting.selectedIndex = n;
    setLight(scene, sun, n);
    // Estimate a single sun direction per photograph, shared by the entire scene.
    if (n === 0 || n === 3) {
      if (place.value === "大南校门公交场站") {
        // Both the yellow bus and the green bus face the west approach.
        if (index === 0 || index === 4) sunVector.set(-40, 47, -10).normalize();
        else if (index === 2 || index === 3) sunVector.set(-32, 55, 25).normalize();
      } else if (place.value === "鲁迅广场" || place.value === "鲁迅石雕 · 面部") {
        if (place.value.endsWith("面部")) sunVector.set(-34, 51, -43);
        else if (index === 2) sunVector.set(-48, 47, -17);
        else if (index === 1) sunVector.set(-13, 35, -51);
        else sunVector.set(-33, 48, -39);
        sunVector.normalize();
      } else if (place.value.startsWith("陈嘉庚铜像")) {
        if (place.value.endsWith("面部") || [4, 6, 10].includes(index)) {
          sunVector.set(-64, 39, 2);
          sun.color.set(0xe3eeff);
        } else if ([9, 12].includes(index)) sunVector.set(29, 34, 48);
        else sunVector.set(-31, 44, 45);
        sunVector.normalize();
      }
    }
  };
  lighting.onchange = () => changeLight(lighting.selectedIndex);
  place.onchange = () => select(0);
  const select = (n: number, light?: number) => {
    frame.reset();
    el("visitDock").hidden = !place.value.endsWith("水上训练基地");
    const reading = place.value === inscription;
    bar.toggleAttribute("data-statue", place.value === statue);
    plinth.hidden = !reading && place.value !== statue;
    plinth.textContent = reading ? "看全像" : "读铭文";
    const site = el("visitSite");
    site.hidden =
      !stairStarts[place.value] &&
      ![
        statue,
        inscription,
        "艺术学院 · 穿楼通道",
        "艺术学院",
        "厦门软件园一期 · 园区漫游",
        "大南校门公交场站 · 全景",
        "厦门软件园一期",
        "大南校门公交场站",
      ].includes(place.value);
    site.textContent = place.value === "艺术学院 · 穿楼通道" ? "从通道出发" : "在此步行";
    const gate = routes.get(place.value);
    visitGate.hidden = !gate;
    visitGate.dataset.gate = gate?.id ?? "";
    const group = library[place.value];
    index = group ? (n + group.length) % group.length : (n + lenses.length) % lenses.length;
    if (place.value === statue) statueIndex = index;
    if (place.value === "scene-" + stationTour.id) requestStations();
    const scene = guide.display(index);
    if (scene) site.hidden = false;
    if (group) {
      changeLight(light ?? group[index]![7]);
      const label = document.createElement("span");
      label.textContent = "   " + (gate?.name ?? scene?.name ?? place.value);
      el("caption").replaceChildren(index + 1 + " / " + group.length, label);
      return;
    }
    changeLight(0);
    el("caption").textContent = index + 1 + " / " + lenses.length + "   " + lenses[index]![0];
  };
  plinth.onclick = () => {
    const reading = place.value === inscription;
    place.value = reading ? statue : inscription;
    select(reading ? statueIndex : 1, lighting.selectedIndex);
  };
  function openView(angle: number, light?: number) {
    menu.close();
    bar.hidden = false;
    el("hud").hidden = true;
    select(angle, light);
  }
  el("photos").onclick = () => openView(0);
  function readInscription() {
    place.value = inscription;
    openView(1, game.daylight);
  }
  const search = new URLSearchParams(location.search);
  const key = "gate-" + search.get("gate");
  let requested = routes.has(key) ? key : (guide.requested(search) ?? viewpointName(search));
  // Prefer the original photo library when a tour shares a place name.
  if (requested && !Object.hasOwn(library, requested)) {
    const site = [...fieldVisits, ...stationVisits, ...diningStops].find(
      (p) => p.name === requested || p.aliases.some((a) => a === requested),
    );
    const visit = site?.view ?? exhibitByName(requested);
    if (visit) {
      const url = new URLSearchParams(visit);
      requested = guide.requested(url) ?? requested;
      if (!search.has("angle")) search.set("angle", url.get("angle") ?? "1");
    }
    for (const [id, { entry }] of guideEntries) {
      if (entry.name === requested || entry.aliases?.includes(requested)) {
        requested = id;
        break;
      }
    }
  }
  if (requested && Object.hasOwn(library, requested)) {
    place.value = requested;
    el("photos").click();
    const shot = Number(search.get("angle") || 1);
    if (Number.isSafeInteger(shot) && shot >= 1 && shot <= library[requested]!.length)
      select(shot - 1);
  }
  // The two crops of the same inscription share the player's chosen light.
  const step = (offset: number) =>
    select(index + offset, place.value === inscription ? lighting.selectedIndex : undefined);
  el("backView").onclick = () => step(-1);
  el("nextView").onclick = () => step(1);
  let bird: ReturnType<typeof import("./bird-view").birdView> | undefined;
  const close = () => {
    if (bird?.active()) bird.hide();
    index = -1;
    frame.reset();
    place.value = "";
    changeLight(0);
    bar.hidden = true;
    el("hud").hidden = false;
    sunlight(sun, 21);
    camera.near = 0.19;
    camera.fov = camera.aspect < 1 ? 66 : 61;
    camera.updateProjectionMatrix();
  };
  el("endView").onclick = close;
  const birdButton = el("birdOpen") as HTMLButtonElement;
  let visit = 0;
  menu.addEventListener("close", () => visit++);
  async function flyOver(site?: string, category?: string) {
    const now = visit;
    birdButton.disabled = true;
    try {
      const { birdView } = await import("./bird-view");
      if (visit !== now || (!menu.open && site === undefined)) return;
      bird ??= birdView(
        camera,
        sun,
        scene,
        game,
        sunlight,
        close,
        followPoint,
        requestStations,
        prepareArrival,
      );
      menu.close();
      el("hud").hidden = true;
      bar.hidden = false;
      bar.dataset.bird = "true";
      frame.reset();
      changeLight(0);
      bird.open(site, category);
    } catch (e) {
      if (site !== undefined) throw e;
      console.warn(e);
      el("mapHint").textContent = "鸟瞰地图载入失败，请重试";
    } finally {
      birdButton.disabled = false;
    }
  }
  birdButton.onclick = () => void flyOver();
  el("sportsTour").onclick = () => void flyOver(undefined, "运动");
  const initial = requested === "思明鸟瞰" ? flyOver(search.get("site") ?? "") : undefined;
  window.addEventListener(
    "keydown",
    (e) => {
      if (index < 0) return;
      if (e.code === "Tab") return;
      if (
        (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) &&
        e.code !== "Escape"
      )
        return;
      if (e.target instanceof HTMLButtonElement && (e.code === "Enter" || e.code === "Space"))
        return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (e.code === "Escape") close();
      else if (e.code === "ArrowRight") step(1);
      else if (e.code === "ArrowLeft") step(-1);
    },
    true,
  );
  function update() {
    if (bird?.active()) {
      bird.update();
      return true;
    }
    if (index < 0) return false;
    const shot = library[place.value]?.[index];
    if (shot) {
      const [x, y, z, tx, ty, tz, fov] = shot;
      const target = new T.Vector3(tx, ty, tz);
      camera.position.set(x, y, z);
      if (place.value === statue && index === 0 && camera.aspect < 1.3) {
        // The first landscape reference puts the statue to the left of the arch.
        // Reframe on the same tripod when the narrow crop would exclude it.
        const shift = 1 - T.MathUtils.smoothstep(camera.aspect, 0.75, 1.3);
        target.x = T.MathUtils.lerp(tx, -986.057, shift);
        target.z = T.MathUtils.lerp(tz, -230.611, shift);
      }
      if (place.value === dockView && index !== 1) {
        // Pull back along the same bearing on narrow screens. Fit the deck,
        // the skyline, the boats and the east-bank shelter in their own views.
        const halfWidth = [13.9, 0, 11.9, 25][index]!;
        const range = halfWidth / (Math.tan(T.MathUtils.degToRad(fov / 2)) * camera.aspect);
        const distance = camera.position.distanceTo(target);
        if (range > distance) camera.position.sub(target).setLength(range).add(target);
      }
      if (place.value === "科学艺术中心" && index === 0 && camera.aspect < 0.84) {
        // Across the drive, keep the two stone returns in the portrait frame.
        // Stay at eye level on the same axis, between the rows of trees.
        const d = Math.min(
          13,
          Math.max(0, 15.9 / (camera.aspect * Math.tan(T.MathUtils.degToRad(49))) - 18.7),
        );
        const heading = Math.atan2(x - tx, z - tz);
        camera.position.x += Math.sin(heading) * d;
        camera.position.z += Math.cos(heading) * d;
        camera.position.y = terrainHeight(camera.position.x, camera.position.z) + 1.8;
      }
      camera.lookAt(target);
      const above = camera.position.y - terrainHeight(camera.position.x, camera.position.z);
      const distance = camera.position.distanceTo(target);
      camera.near = Math.min(distance * 0.09, above > 120 ? 12 : above > 25 ? 0.72 : 0.12);
      // Widen the vertical angle on portrait screens without moving the
      // viewpoint behind trees or a neighbouring façade.
      const name = place.value;
      let fit = 0;
      if (
        name.startsWith("college-") ||
        name === "科学艺术中心" ||
        name === "科学艺术中心 · 二楼侧梯" ||
        name === "海韵实验楼" ||
        name === "联兴楼" ||
        name === "scene-kindergarten" ||
        guideEntries.get(name)?.entry.fitPortrait
      )
        fit = 1.08;
      if (name === inscription) fit = index === 0 ? 0.82 : 1.25;
      if (name === "scene-haiyun-gables") fit = 1.35;
      if (name === "scene-jiannan" && index >= 3) fit = 0.82;
      camera.fov = fov;
      if (camera.aspect < fit) {
        const half = Math.tan(T.MathUtils.degToRad(fov / 2));
        camera.fov = Math.min(
          98,
          T.MathUtils.radToDeg(2 * Math.atan((half * fit) / camera.aspect)),
        );
      }
      // The front photograph has the lowest line of gold near the lower edge.
      // Portrait controls sit below it. The landscape controls sit to its right.
      if (name === statue && index === 5 && camera.aspect < 1.5) {
        const top = el("photoTools").getBoundingClientRect().bottom;
        const bottom = el("lenses").getBoundingClientRect().top;
        const room = Math.max(0.25, (bottom - top) / innerHeight);
        const span = Math.max(2 * distance * Math.tan(T.MathUtils.degToRad(fov / 2)), 6.35 / room);
        camera.fov = T.MathUtils.radToDeg(2 * Math.atan(span / (2 * distance)));
        camera.translateY(((top + bottom - innerHeight) * span) / (2 * innerHeight) - 0.5);
      }
      // On short screens frame the lettering between the two toolbars.
      // Keep the optical axis perpendicular to the granite when shifting up.
      if (name === inscription && innerHeight < 560) {
        const tools = el("photoTools").getBoundingClientRect();
        const bottom = el("lenses").getBoundingClientRect().top - 5;
        // In landscape the compact zoom controls can sit beside the lettering.
        // Leave room for the full line at its projected width.
        const halfWidth = tools.left - innerWidth / 2 - 6;
        const beside = bottom - halfWidth / (index === 0 ? 0.45 : 1.15);
        const top = T.MathUtils.clamp(beside, tools.top + 5, tools.bottom + 5);
        const room = Math.max(0.14, (bottom - top) / innerHeight);
        const half = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
        const span = Math.max(half * 6, (index === 0 ? 1.42 : 0.49) / room);
        camera.fov = T.MathUtils.radToDeg(2 * Math.atan(span / 6));
        camera.translateY(((top + bottom - innerHeight) * span) / (2 * innerHeight));
      }
      camera.updateProjectionMatrix();
      const extent = T.MathUtils.clamp(camera.position.distanceTo(target) * 0.93, 22, 750);
      sunlight(sun, extent);
      sun.target.position.set(tx, ty, tz);
      sun.position.copy(sun.target.position).addScaledVector(sunVector, extent * 3.18);
    } else compose(camera, sun, index);
    frame.adjust();
    return true;
  }
  function focus() {
    return bird?.active() ? bird.focus() : camera.position;
  }
  // Fixed photographs often face away from a nearby landmark. Use a
  // conservative sphere around its entire mesh, including the pier arms.
  // Aerial views already use the selected ground focus for proximity.
  const frustum = new T.Frustum();
  const matrix = new T.Matrix4();
  const bounds = new T.Sphere();
  function inFrame(x: number, y: number, z: number, radius: number) {
    if (bird?.active()) return true;
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix);
    bounds.center.set(x, y, z);
    bounds.radius = radius;
    return frustum.intersectsSphere(bounds);
  }
  return { update, capture: frame.capture, initial, focus, inFrame, readInscription };
}

function compose(camera: T.PerspectiveCamera, sun: T.DirectionalLight, index: number) {
  const [x, y, z, tx, ty, tz, fov] = surveyLenses[index]!;
  camera.position.set(x, y, z);
  const above = y - terrainHeight(x, z);
  camera.near = above > 100 ? 15 : above > 9 ? 0.72 : 0.16;
  camera.lookAt(tx, ty, tz);
  camera.fov = Math.min(94, fov * Math.max(1, 0.92 / camera.aspect));
  camera.updateProjectionMatrix();
  const extent = [25, 149, 89, 31, 52, 113, 230, 32, 127, 56, 39, 98, 100, 39, 634][index] ?? 95;
  sunlight(sun, extent);
  sun.target.position.set(tx, ty, tz);
  sun.position.copy(sun.target.position).addScaledVector(sunVector, extent * 3.18);
}

function sunlight(sun: T.DirectionalLight, extent: number) {
  const shadow = sun.shadow.camera;
  if (shadow.right === extent) return;
  Object.assign(shadow, {
    left: -extent,
    right: extent,
    bottom: -extent,
    top: extent,
    far: extent * 5.48,
  });
  sun.shadow.normalBias = extent * 0.0019;
  shadow.updateProjectionMatrix();
}
