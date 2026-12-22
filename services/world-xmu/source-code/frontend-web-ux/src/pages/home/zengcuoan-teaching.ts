import { type Campus, post } from "./campus";
import { doors, pave, plinth } from "./college-kit";
import { terrainHeight } from "./relief";
import type { GuidedScene } from "./scene-guide";

// XMU map fireBound/390034 locates the teaching building. The library confirms
// its branch on site. The massing, storeys and south frontage are estimates.
import { shadeTree, hedge } from "./postcard-garden";
import { blockOutline } from "./east-plan";
import { GradedPaving } from "./graded-paving";
import { branch, teachingSite, teachingPoint as local, teachingAliases } from "./zengcuoan-plan";
export { teachingSite };
const [east, south, yaw] = teachingSite;
const entry = local(0, 6.45);
const floor = terrainHeight(entry.x, entry.z) + 0.06;
const brick = "#ac533d",
  clay = "#88412e",
  cream = "#efe2ca",
  ash = "#9b9281",
  shadow = "#463f38",
  glass = "#45616a",
  bronze = "#4f4c41";

function view(
  u: number,
  h: number,
  v: number,
  a: number,
  y: number,
  b: number,
  fov: number,
  light = 0,
): GuidedScene["views"][number] {
  const eye = local(u, v),
    target = local(a, b);
  return [eye.x, terrainHeight(eye.x, eye.z) + h, eye.z, target.x, floor + y, target.z, fov, light];
}

export const teachingScene: GuidedScene = {
  id: "zengcuoan-teaching",
  name: "曾厝垵学生公寓教学楼",
  aliases: teachingAliases,
  fitPortrait: true,
  area: "海韵学生公寓",
  building: "教学楼 · 海韵学生公寓分馆",
  note: "从教学楼的南廊向西走，绕到圆厅南面，就能进入海韵学生公寓分馆。楼址依据校图，外观为示意。",
  views: [
    view(28, 6.8, 61, -3, 5.6, 1, 46),
    view(1.85, 1.72, 19.5, 0, 3.12, 7.1, 43, 3),
    view(-36, 59, 75, -6, 4.6, 3.3, 45, 1),
    view(-30, 1.8, 41, -36, 2.7, 26.8, 49),
  ],
};

// Recesses share a single wall. The reveals, dividers and dropped head shades
// retain the depth of a window bay with fewer instances on low graphics.
function bay(c: Campus, x: number, y: number, w: number, h: number, tint: string) {
  c.box(x, y, 0.055, w, h, 0.13, tint);
  c.box(x, y - h / 2 - 0.05, 0.16, w + 0.23, 0.14, 0.51, cream);
  c.box(x, y + h / 2 + 0.08, 0.25, w + 0.41, 0.18, 0.77, cream);
  c.box(x, y, 0.144, 0.095, h, 0.105, bronze);
  if (!c.high) return;
  for (const side of [-1, 1]) {
    c.box(x + (side * w) / 2, y, 0.157, 0.114, h, 0.37, ash);
    c.box(x + side * w * 0.25, y, 0.153, 0.049, h, 0.088, "#b5b8aa");
  }
  c.box(x, y + h * 0.27, 0.166, w, 0.075, 0.11, "#b5b8aa");
}

function elevations(c: Campus) {
  for (const side of [1, -1]) {
    const p = local(0, side > 0 ? 6.2 : -7.2);
    c.place(p.x, p.z, yaw + (side > 0 ? 0 : Math.PI));
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const x = sign * (5.65 + j * 3.68);
        for (let level = 0; level < 3; level++) {
          const bottom = level === 0;
          const tint = (j + level) % 3 === 0 ? "#385461" : glass;
          bay(
            c,
            x,
            bottom ? 2.25 : 6.25 + (level - 1) * 3.68,
            bottom ? 3.02 : 2.72,
            bottom ? 2.78 : 2.04,
            tint,
          );
        }
      }
    }
    if (side < 0) for (const y of [2.3, 6.25, 9.93]) bay(c, 0, y, 5.38, 2.22, glass);
  }
}

// The square west wing joins the round branch of the library. The eastern
// end is shallower. Expose the glazed stair bays only at the two free ends.
function ends(c: Campus) {
  for (const side of [-1, 1]) {
    const west = side < 0,
      w = west ? 25 : 23,
      d = west ? 18 : 14.5,
      z = west ? -3 : -0.5;
    const x = side * (22.5 + w / 2);
    c.place(...teachingSite);
    plinth(c, x, z, w + 0.18, d + 0.27, 0.84, ash);
    c.box(x, 6.36, z, w, 11.27, d, west ? "#bc6b52" : brick);
    c.solid(x, z, w + 0.1, d + 0.38, 13.2);
    for (const y of [4.06, 7.95, 11.86]) {
      c.box(x, y, z, w + 0.2, 0.28, d + 0.76, cream);
    }
    c.box(x, 12.28, z, w + 0.39, 0.63, d + 0.88, clay);
    c.rooftop = true;
    c.box(x, 12.68, z, w + 0.72, 0.22, d + 1.26, west ? "#ae9e89" : "#b65a3e");
    if (west) {
      // Raised stair head above the west roof.
      c.box(x - 6.5, 13.67, z - 4, 5.6, 1.76, 6.2, cream);
      c.box(x - 6.5, 14.64, z - 4, 6.01, 0.22, 6.52, "#928a7b");
    }
    c.rooftop = false;
    for (const sign of [-1, 1]) {
      c.box(x, 12.97, z + (sign * d) / 2, w, 0.4, 0.25, cream);
      const q = local(x, z + (sign * d) / 2);
      c.place(q.x, q.z, yaw + (sign === 1 ? 0 : Math.PI));
      for (let col = 0; col < 6; col++) {
        const u = ((col - 2.5) * w) / 6;
        c.box(u - w / 12, 6.35, 0.095, 0.31, 11.4, 0.39, cream);
        for (let level = 0; level < 3; level++) {
          if (west && sign === 1 && level === 0) continue;
          bay(
            c,
            u,
            [2.35, 6.24, 9.92][level]!,
            w / 6 - 1.03,
            2.14,
            (col + level) % 3 ? glass : "#344953",
          );
        }
      }
      c.place(...teachingSite);
    }
    const p = local(x + (side * w) / 2, z);
    c.place(p.x, p.z, yaw + (side * Math.PI) / 2);
    c.box(0, 6.19, 0.12, 5.04, 12.25, 0.29, cream);
    for (let j = 0; j < 5; j++) {
      c.box(0, 2.15 + j * 1.94, 0.28, 3.76, 1.46, 0.12, glass);
      if (c.high) c.box(0, 2.55 + j * 1.94, 0.43, 3.94, 0.097, 0.42, ash);
    }
    for (let j = -2; j <= 2; j++) c.box(j * 0.87, 6.13, 0.53, 0.15, 11.93, 0.55, cream);
    for (const x of [-4.62, 4.62])
      for (const y of [2.51, 6.25, 9.93]) bay(c, x, y, 2.06, 1.99, glass);
  }
}

function gallery(c: Campus) {
  // The paving and foot collisions use the same terrain. Keep the shaded
  // space between the façade and the columns open along its entire length.
  pave(c, 0, 8.32, 44.8, 4.04, "#b9ae9c");
  for (const side of [-1, 1]) {
    doors(c, side * 1.29, 0.01, 6.29, 2.41, 3.04);
    for (let j = 0; j <= 5; j++) {
      const x = side * (3.79 + j * 3.68);
      const at = c.project(x, 9.2);
      const low = terrainHeight(at.x, at.z) - c.base! - 0.14;
      c.add(post, x, (low + 4.07) / 2, 9.2, 0.274, 4.07 - low, 0.274, cream);
      c.box(x, 3.91, 9.2, 0.76, 0.31, 0.76, cream);
      plinth(c, x, 9.2, 0.72, 0.72, 0.46, ash);
      c.solid(x, 9.2, 0.72, 0.72, 4.4);
    }
  }
  c.box(0, 3.6, 6.32, 7.72, 1, 0.25, shadow);
  c.box(0, 8.04, 6.35, 7.43, 7.06, 0.36, glass);
  for (let i = -4; i <= 4; i++) c.box(i * 0.88, 8.08, 6.74, 0.164, 7.16, 0.79, cream);
  for (const y of [5.32, 7.96, 9.24]) c.box(0, y, 6.61, 7.43, 0.11, 0.13, bronze);
  c.box(0, 4.11, 8, 45.56, 0.278, 3.5, clay);
  c.box(0, 3.705, 9.79, 8.83, 0.86, 0.19, shadow);
  if (typeof document !== "undefined") {
    c.sign("曾厝垵学生公寓教学楼", 0, 3.705, 9.898, 7.72, 0.72, "transparent", "#ffd890");
    c.sign("← 海韵学生公寓分馆", 0, 3.58, 6.459, 4.71, 0.56, "transparent", "#fff1c6");
  }
}

function court(c: Campus) {
  const path = new GradedPaving(c);
  c.place(...teachingSite);
  path.box(0, 0.01, 16.6, 18.6, 0.07, 12.7, "#c5bca9");
  for (const side of [-1, 1]) {
    path.box(side * 9.14, 0.032, 16.6, 0.22, 0.04, 12.6, ash);
    for (const x of [3.06, 6.12]) path.box(side * x, 0.03, 16.6, 0.06, 0.032, 12.6, "#afa38f");
  }
  // Connect the south-facing entrance to the library and the path to the
  // apartments. The crosswalk meets OSM 127162237 west of the reading room.
  const points = [
    local(0, 21),
    { x: 1102, z: -270 },
    { x: 1084, z: -266 },
    { x: 1067.8, z: -261.62 },
  ];
  for (let i = 1; i < points.length; i++) {
    const { x, z } = points[i - 1]!,
      q = points[i]!;
    c.place((x + q.x) / 2, (z + q.z) / 2, Math.atan2(z - q.z, q.x - x));
    path.box(
      0,
      0.006 + 0.005 * (i % 2),
      0,
      Math.hypot(x - q.x, z - q.z) + 1.4,
      0.04,
      3.48,
      "#bcaf96",
    );
  }
  c.place(branch.x, branch.z);
  path.box(0, 0.013, 14.1, 5.8, 0.044, 5.45, "#c4b9a4");
  path.finish();
  c.place(...teachingSite);
  c.base = undefined;
  // In the aerial reference the western lawn flanks the covered gallery
  // and the most substantial canopy sits east of the entrance court.
  for (const [x, z, s] of [
    [-16, 15, 0.99],
    [21, 19, 1.22],
    [34, 15, 1.15],
    [41, 27, 1.38],
    [28, 33, 1.14],
    [-46, 36, 1.12],
    [-30, -18, 1.29],
    [-15, -18, 1.13],
    [6, -18, 1.28],
    [21, -18, 1.1],
  ] as const)
    shadeTree(c, x, z, s);
  for (const side of [-1, 1]) {
    hedge(c, side * 10.32, 11.52, 0, 10.55, 0.79);
    hedge(c, side * 11.19, 11.37, side * 7.46, 0, 0.66, "#789a53");
  }
  hedge(c, 25, 8.48, 18.55, 0, 0.87);
}

export function zengcuoanTeaching(c: Campus) {
  c.game.areas.push(
    {
      name: "海韵学生公寓分馆",
      rebuilt: true,
      en: "Haiyun Library",
      outline: blockOutline([branch.x, branch.z + 7, 0, 26, 39]),
    },
    {
      name: teachingScene.name,
      rebuilt: true,
      en: "Zengcuo'an Classrooms",
      outline: blockOutline([east, south + 5, yaw, 98, 37]),
    },
  );
  const { ox, oz, axis, base, lot, finishKey, rooftop } = c;
  c.lot = c.finishKey = "";
  c.rooftop = false;
  c.place(...teachingSite);
  c.base = floor;
  plinth(c, 0, -0.5, 45.31, 13.63, 0.78, ash);
  c.box(0, 6.41, -0.5, 45, 11.44, 13.4, brick);
  c.solid(0, -0.5, 45.42, 13.78, 12.62);
  for (const y of [4.1, 7.99, 11.91]) {
    c.box(0, y, -0.5, 45.75, 0.24, 14.12, cream);
    if (c.high) c.box(0, y - 0.2, -0.5, 45.23, 0.14, 13.79, clay);
  }
  ends(c);
  elevations(c);
  c.place(...teachingSite);
  gallery(c);
  // Only horizontal accessible slabs enter the existing triangle roof index.
  // The centre is a continuous landing strip in both quality modes.
  c.box(0, 12.18, -0.5, 46.45, 0.33, 14.96, clay);
  c.rooftop = true;
  c.box(0, 12.38, -0.5, 46.78, 0.19, 15.28, "#a55339");
  c.box(0, 12.525, -0.5, 44.84, 0.13, 13.32, "#bfb2a1");
  c.box(0, 4.29, 8.06, 45.71, 0.14, 3.72, cream);
  c.rooftop = false;
  if (c.high) {
    // Shallow joints stop before the brick perimeter. They remain flush
    // with the terrace to within one centimetre.
    for (let i = -6; i <= 6; i++) c.box(i * 3.2, 12.592, -0.5, 0.055, 0.012, 13.26, "#8e8274");
    for (let i = -1; i <= 1; i++) c.box(0, 12.594, i * 3.33 - 0.5, 44.79, 0.012, 0.055, "#8e8274");
  }
  court(c);
  Object.assign(c, { ox, oz, axis, base, lot, finishKey, rooftop });
}
