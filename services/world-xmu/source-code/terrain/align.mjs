// The static Blender viewer preserves the original survey. Bake vertical offsets
// for the game only, one level per building, in the verified GLB node order.
import { terrainHeight as original } from "../blender/master-relief.ts";
import { branch, referenceBranch } from "../frontend-web-ux/src/pages/home/zengcuoan-plan.ts";
import { hall } from "../frontend-web-ux/src/pages/home/fengyu-plan.ts";
import { foundations } from "./foundations.mjs";
import { resolve } from "node:path";
import { terrainHeight, lakeLevel, tunnelFloor } from "../frontend-web-ux/src/pages/home/relief.ts";
import { map, span } from "../frontend-web-ux/src/pages/home/geography.ts";
import { gates } from "../frontend-web-ux/src/pages/home/gates.ts";
import * as plan from "../frontend-web-ux/src/pages/home/east-plan.ts";
import east from "../../data/survey/east-neighbors/footprints.json";
import haiyun from "../../data/survey/haiyun-neighbors/footprints.json";
import roofSurvey from "../../data/survey/xmu-map/roofs.json";
import manifest from "../../models/manifest.json";

const groups = await Bun.file(process.argv[2]).json();
const levels = new Map();
const offsets = new Map();
const origins = new Map();
const transforms = new Map();
function place(name, a, b, x, z, yaw) {
  if (a === x && b === z && yaw === 0) return;
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  offsets.set(name, [x - a, z - b]);
  transforms.set(name, [x - a * cos - b * sin, z - b * cos + a * sin, cos, sin]);
}
place("海韵图书馆", referenceBranch.x, referenceBranch.z, branch.x, branch.z, 0);
for (const [label, source, target] of [
  ["海韵学生住宿", plan.masterResidences, plan.residencePlan],
  ["海韵北区教工住宿", plan.masterStaff, plan.staffPlan],
]) {
  source.forEach(([a, b, angle], i) => {
    const [x, z, yaw] = target[i];
    place(label + " · " + (i + 1), a, b, x, z, yaw - angle);
  });
}
function lot(name, x, z) {
  const [dx, dz] = offsets.get(name) ?? [0, 0];
  origins.set(name, original(x - dx, z - dz));
  levels.set(name, terrainHeight(x, z) - origins.get(name));
}
for (const [id, , poly] of map.buildings) {
  const { x, z } = span(poly);
  lot(manifest.mapping[id], x, z);
}
for (const { name, x, z } of gates) lot(name, x, z);
for (const [label, group] of [
  ["海韵学生住宿", plan.residencePlan],
  ["海韵北区教工住宿", plan.staffPlan],
  ["海滨东区教工住宅", plan.coastalHousing],
  ["海韵教学实验楼", plan.academics],
])
  group.forEach(([x, z], i) => lot(label + " · " + (i + 1), x, z));
for (const b of haiyun.buildings) lot("海韵周边 · " + b.id, b.x, b.z);
for (const b of east.buildings)
  lot(
    (b.name ?? "海滨周边住宅") + " · " + b.id,
    b.x - (Math.sin(b.yaw) * b.depth) / 2,
    b.z - (Math.cos(b.yaw) * b.depth) / 2,
  );
for (const [name, x, z] of [
  ["大南校门公交场站", -757, -542],
  ["南普陀寺", -853, -703],
  ["演武场看台", -974.7, -92.8],
  ["学生公寓第一餐厅", 803, -330],
  ["学生公寓第二餐厅", 1154, -342],
  ["海韵图书馆", branch.x, branch.z],
  ["海滨餐厅", 156.8, 228.5],
  ["勤业餐厅", -461, -409],
  ["明培体育馆", -1140, -234],
  ["王清明游泳馆", -1240, -150],
  ["公交候车亭", -1278.4, -115],
  ["群贤楼群 · 156122784", -975, -252],
  ["艺术学院 · 1486350758", 479, 389],
  ["法学院 · 1486350759", 266, 294],
])
  lot(name, x, z);
levels.set("芙蓉隧道", tunnelFloor);
levels.set("芙蓉隧道西口上盖 · 560033609", tunnelFloor);
levels.set("情人谷亭廊", lakeLevel - 41);
for (const [
  name,
  {
    origin: [x, z],
  },
] of Object.entries(manifest.entries))
  if (name.startsWith("厦门软件园一期")) lot(name, x, -z);

// Courtyard plants and hardscape are regenerated from the current ground.
// Match the surveyed local centres, including lots on the old hillside.
const roofIds = new Set(Object.values(roofSurvey).flat());
const roofLots = new Map(
  map.buildings
    .filter(([id]) => roofIds.has(id))
    .map(([id, h, poly]) => {
      const { x, z } = span(poly);
      // Heights in the master include the hillside under the original lot.
      return ["OSM " + id, { h: h + original(x, z), count: 0 }];
    }),
);
if (roofLots.size !== roofIds.size) throw Error("Unknown roof lot");
let aprons = 0;
let hallInstances = 0;
let dananFittings = 0;
const coastalLots = new Map(
  plan.coastalHousing.map((_, i) => ["海滨东区教工住宅 · " + (i + 1), 0]),
);
function offset(name, x, z, localHeight) {
  // The old eight blocks straddled the actual alleys. The game now
  // generates individual numbered shells on the grade, including roofs.
  if (coastalLots.has(name)) {
    coastalLots.set(name, coastalLots.get(name) + 1);
    return null;
  }
  // One original shell and foundation. Replace only the generic trim,
  // windows and pitched roof, which would break through the new flat roof.
  if (name === "OSM 560033648" && localHeight !== 0) {
    dananFittings++;
    return null;
  }
  // The slab and 30 mortar joints between Song’en and the water now
  // follow the measured grade in furong-walks. Retain the tower steps.
  if (name === "OSM 156122776" && localHeight < 0.03) {
    const u = (x + 757) * Math.cos(1.16) - (z + 337) * Math.sin(1.16);
    const v = (x + 757) * Math.sin(1.16) + (z + 337) * Math.cos(1.16);
    if (v >= 49.7 && v <= 69.4 && Math.abs(u) < 33.4) return null;
  }
  // These lots used the standard hip plus twelve trim pieces. Preserve
  // every facade fitting and the exact shape of the footprint below.
  const roof = roofLots.get(name);
  if (roof && localHeight > roof.h + 0.02) {
    roof.count++;
    return null;
  }
  // The gym is one clear span with a pitched metal roof. Sink the solid
  // Blender shell to eave level and let fengyu.ts supply the doors, windows,
  // portico and roof. Its 13 default roof parts were already counted above.
  if (name === "OSM 152570634") {
    hallInstances++;
    return localHeight === 0 ? levels.get(name) - hall.inset : null;
  }
  // Nanguang Canteen has two storeys at this gable. The runtime entrance
  // replaces the three generic window rows and the hedge on this face.
  if (name === "OSM 154987224") {
    const dx = x + 514.65,
      dz = z + 80.7;
    const depth = (dx * 17.4 - dz * 3.7) / Math.hypot(17.4, 3.7);
    if (depth > -0.05) return null;
  }
  const staff = name.startsWith("海韵北区教工住宿 · ");
  if (staff || name.startsWith("海韵学生住宿 · ")) {
    const [a, b, angle, w, d] = (staff ? plan.staffPlan : plan.residencePlan)[
      Number(name.split(" · ")[1]) - 1
    ];
    const u = (x - a) * Math.cos(angle) - (z - b) * Math.sin(angle);
    const v = (x - a) * Math.sin(angle) + (z - b) * Math.cos(angle) - d / 2;
    if (
      Math.hypot(u, v - 4) < 0.05 ||
      (!staff && Math.hypot(Math.abs(u) - w * 0.26, v - 2.4) < 0.05)
    ) {
      aprons++;
      return null;
    }
  }
  // Runtime steps, walls and the upper bore are remeshed along their full length.
  if (name === "OSM 560033573" || name === "凌云隧道" || name.startsWith("外围墙 · ")) return null;
  // Long entrance aprons and OSM walks formerly crossed the new surface
  // at head height. Repaint these footprints directly on the grade.
  if (name === "海韵园") return null;
  if (name === "海韵园塔楼与门廊" && Math.hypot(x - 845.921, z - 427.951) < 0.05) return null;
  if (name === "学生公寓主入口" && Math.hypot(x - 1103.689, z + 131.178) < 0.05) return null;
  if (name === "厦门软件园一期 · 西侧入口") return null;
  if (name === "艺术学院 · 1486350758" && x > 526 && z > 433) return null;
  if (name === "大南校门公交场站" && x < -880) return terrainHeight(-915, -582.44);
  if (levels.has(name)) return levels.get(name);
  if (name === "海韵园塔楼与门廊") {
    for (const [a, b] of [
      [929, 446],
      [867, 414],
    ])
      if (Math.hypot(x - a, z - b) < 6) return terrainHeight(a, b);
  } else if (name !== "三家村及校门附属") throw Error("Unregistered lot " + name);
  return terrainHeight(x, z) - original(x, z);
}
// Sparse horizontal runs in original (pre-compaction) GLB instance order.
const placements = {};
const shifts = groups.map((group, index) => {
  const runs = [];
  for (const [j, [name, [x, y, z]]] of group.entries()) {
    const transform = transforms.get(name);
    let u = x,
      v = z;
    if (transform) {
      const steps = (placements[index] ??= []);
      const [dx, dz, cos, sin] = transform;
      u = x * cos + z * sin + dx;
      v = z * cos - x * sin + dz;
      if (j > 0 && group[j - 1][0] === name) steps[steps.length - 5]++;
      else steps.push(j, 1, ...transform);
    }
    const dy = offset(name, u, v, y);
    if (dy !== null && !Number.isFinite(dy)) throw Error(name);
    const mm = dy === null ? null : Math.round(dy * 1000);
    if (runs.length && runs.at(-1) === mm) runs[runs.length - 2]++;
    else runs.push(1, mm);
  }
  return runs;
});
for (const [name, roof] of roofLots)
  if (roof.count !== 13) throw Error("Unexpected roof detail " + name);
for (const [name, removed] of coastalLots)
  if (!removed || removed !== manifest.entries[name].parts)
    throw Error("Unexpected residential group " + name);
if (dananFittings + 1 !== manifest.entries["OSM 560033648"].parts)
  throw Error("Unexpected Danan kindergarten shell or fittings");
if (hallInstances + 13 !== manifest.entries["OSM 152570634"].parts)
  throw Error("Unexpected Fengyu Hall shell or fittings");
console.log("Terrain aprons", aprons);
const count = groups.reduce((n, b) => n + b.length, 0);
if (shifts.length !== manifest.drawGroups || count !== manifest.instances)
  throw Error("Batch mismatch");
const bases = await foundations(
  resolve(import.meta.dir, "../..", manifest.glb),
  groups,
  shifts,
  placements,
  origins,
);
await Bun.write(
  resolve(import.meta.dir, "../../data/survey/terrain/buildings.json"),
  JSON.stringify({ glb: manifest.glbSHA256, shifts, placements, bases }) + "\n",
);
console.log("Registered", count, shifts.length, shifts.flat().length / 2);
