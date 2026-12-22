import { type Campus, post } from "./campus";
import { doors } from "./college-kit";
import type { Block } from "./east-plan";
import { GradedPaving } from "./graded-paving";
import { buildLot, factoryYard, gradedWalk, siteView as view } from "./mapped-lots";
import { hedge, shadeTree } from "./postcard-garden";
import { terrainHeight } from "./relief";
import type { GuidedScene } from "./scene-guide";

// Siming 390058. Keep the elbow between the long roofs over the original
// pin. The campus illustration shows a multi-storey works at this turn.
const yaw = -0.81,
  c0 = Math.cos(yaw),
  s0 = Math.sin(yaw);
const site = (u: number, v: number): [number, number] => [
  -190.5 + c0 * u + s0 * v,
  -756.8 - s0 * u + c0 * v,
];
export const factoryRoofs: Block[] = [
  [...site(0, 0), yaw, 40.9, 14.6],
  [...site(10.5, 24.7), yaw - Math.PI / 2, 34.8, 12],
  [...site(-12, 14), yaw, 10, 13.4],
];
const lime = "#e5e2d6",
  trim = "#fcf4de",
  sill = "#afbaa9",
  glass = "#4b6771",
  slate = "#3c5055";
export const factoryScene: GuidedScene = {
  id: "jiannan-water",
  name: "建南矿泉水公司",
  area: "凌云路 · 后山",
  aliases: ["建南矿泉水厂", "厦门建南矿泉水有限公司", "矿泉水厂", "校内矿泉水厂"],
  fitPortrait: true,
  building: "坡地厂房 · 内院",
  note: "沿凌云路向山道闸门走，路东是校图标出的矿泉水厂。两座长厂房在坡地上围出一个院子，越过屋脊能看到高尔夫练习场。",
  views: [
    view(-211.8, -740.35, 1.76, -196, -750, 4.44, 57),
    view(-203.8, -746.9, 1.68, -196, -752, 3.2, 52, 3),
    view(-267, -693, 62, -191, -749, 5, 48, 1),
  ],
};

function shed(c: Campus, lot: Block, index: number) {
  const [x, z, a, w, d] = lot,
    lean = index === 2;
  c.place(x, z, a);
  const front = d / 2;
  const entry = c.project(0, front);
  c.base = terrainHeight(entry.x, entry.z) + 0.05;
  const floors = lean ? 1 : 3,
    h = 4.41 + (floors - 1) * 3.24;
  c.support(0, 0.36, 0, w + 0.23, 1.16, d + 0.22, "#989789");
  c.box(0, h / 2 + 0.39, 0, w, h - 0.75, d, lime);
  c.solid(0, 0, w + 0.18, d + 0.22, h + 1.37);
  for (let i = 0; i < floors; i++) {
    c.box(0, 4.2 + i * 3.24, 0, w + 0.29, 0.17, d + 0.32, sill);
  }
  // Projected window reveals and transoms distinguish long elevations,
  // but use the exact same shell and landing footprint on phones.
  for (const [side, width, depth] of [
    [0, w, d],
    [1, d, w],
    [2, w, d],
    [3, d, w],
  ] as const) {
    if ((index === 1 && side === 3) || (lean && side === 2)) continue;
    const turn = (side * Math.PI) / 2;
    c.place(x + (Math.sin(a + turn) * depth) / 2, z + (Math.cos(a + turn) * depth) / 2, a + turn);
    const count = Math.max(3, Math.round((width - 1) / 4) | 1),
      step = (width - 0.76) / count;
    for (let k = 0; k < count; k++) {
      const u = (k - (count - 1) / 2) * step;
      if (index === 0 && side === 0 && u > 4 && u < 17) continue;
      for (let level = 0; level < floors; level++) {
        if (!side && !level && (!u || (index === 1 && Math.abs(u) < 10) || (index === 0 && u < -6)))
          continue;
        const y = 2.54 + level * 3.24;
        c.box(u, y, 0.038, step * 0.73, 1.58, 0.12, glass);
        c.box(u, y - 0.87, 0.12, step * 0.8, 0.14, 0.38, sill);
        c.box(u, y, 0.115, 0.094, 1.63, 0.093, trim);
        if (c.high) {
          c.box(u, y + 0.38, 0.12, step * 0.75, 0.076, 0.088, trim);
          c.box(u, y + 0.89, 0.176, step * 0.81, 0.12, 0.54, trim);
        }
      }
    }
  }
  c.place(x, z, a);
  if (index === 0) {
    doors(c, 0, 0, front + 0.06, 3.56, 2.87);
    for (const j of [-1, 1]) {
      c.support(j * 2.83, 1.56, front + 1.63, 0.175, 3.35, 0.175, slate, 0, post);
      c.solid(j * 2.83, front + 1.63, 0.38, 0.38, 3.4);
    }
    c.box(0, 3.3, front + 1, 6.99, 0.31, 2.43, trim);
    c.box(0, 3.47, front + 2.18, 7.2, 0.94, 0.185, "#285063");
    if (typeof document !== "undefined")
      c.sign(factoryScene.name, 0, 3.48, front + 2.281, 6.48, 0.76, "transparent", "#f6f2ce");
    c.rooftop = true;
    c.box(0, 3.95, front + 1, 7.33, 0.154, 2.64, slate);
    c.rooftop = false;
  } else {
    // Corrugated rolling doors with a narrow row of daylight panes.
    for (const u of lean ? [0] : [-6.75, 0, 6.75]) {
      const width = lean ? 3.7 : 5.5;
      c.support(u, 1.78, front + 0.138, width, 3.58, 0.105, "#a69c86");
      for (const s of [-1, 1]) {
        c.support(u + s * width * 0.5, 1.78, front + 0.16, 0.14, 3.56, 0.23, slate);
        for (let j = 0; j < 3; j++)
          c.box(u + s * width * 0.5, 0.74 + j * 0.27, front + 0.28, 0.15, 0.139, 0.04, "#e1bd60");
      }
      c.box(u, 3.63, front + 0.19, width + 0.35, 0.2, 0.55, slate);
      for (let j = -2; j <= 2; j++)
        c.box(u + j * width * 0.174, 2.63, front + 0.202, width * 0.144, 0.37, 0.07, "#344e55");
      if (c.high)
        for (let j = 0; j < 13; j++)
          c.box(u, 0.25 + j * 0.173, front + 0.204, width, 0.035, 0.044, "#807461");
    }
  }
  // Both pitches, including the ridge, are continuous landing surfaces.
  const rise = lean ? 0.58 : 1.45,
    length = d / 2 + 0.52;
  const pitch = Math.atan2(rise, length);
  for (const sign of [-1, 1]) {
    const z = (sign * length) / 2,
      y = h + rise / 2 + 0.13;
    const tint = ["#988b78", "#a56852", "#c1c6bb"][index]!;
    c.rooftop = true;
    c.box(0, y, z, w + 0.92, 0.254, Math.hypot(length, rise) + 0.08, tint, 0, 0, sign * pitch);
    c.rooftop = false;
    if (c.high) {
      const count = Math.ceil(w / 0.92);
      for (let j = 0; j <= count; j++)
        c.box(
          (j * w) / count - w / 2,
          y + 0.15,
          z,
          0.071,
          0.079,
          Math.hypot(length, rise),
          j % 4 ? "#b4a896" : sill,
          0,
          0,
          sign * pitch,
        );
    }
    // Segment the triangular gable under the pitches.
    for (let j = 0; j < 9; j++) {
      const k = rise * (1 - (j + 0.25) / 9);
      c.box((sign * w) / 2, h + k / 2 - 0.04, 0, 0.19, k + 0.17, (d * (j + 1)) / 9, lime);
    }
  }
  c.box(0, h + rise + 0.25, 0, w + 1, 0.15, 0.34, trim);
}
export function bottlingPlant(c: Campus) {
  buildLot(c, () => {
    c.game.areas.push({
      name: factoryScene.name,
      en: "Jiannan Water",
      outline: factoryYard,
      rebuilt: true,
    });
    factoryRoofs.forEach((lot, i) => shed(c, lot, i));
    const yard = new GradedPaving(c);
    c.place(...site(0, 0), yaw);
    yard.box(-1.25, 0.01, 24.08, 12.24, 0.078, 34.1, "#b1aa9c");
    yard.box(-9.74, 0.014, 26.45, 6.11, 0.071, 12.35, "#b1aa9c");
    for (const u of [1.18, 3.67]) yard.box(u, 0.053, 25, 0.119, 0.012, 27.5, "#e8d5a9");
    for (const v of [14.6, 21.5, 28.4, 35.3])
      yard.box(2.43, 0.055, v, 2.48, 0.012, 0.113, "#e8d5a9");
    yard.finish();
    gradedWalk(
      c,
      [
        [-224, -740],
        [-213, -742],
        [-208, -742],
      ],
      6.82,
      "#afa99b",
    );
    c.place();
    c.base = undefined;
    hedge(c, -211, -717, 17, -12, 1.2);
    shadeTree(c, -202, -719, 1.17);
    shadeTree(c, -179, -732, 1.28);
    shadeTree(c, -215, -726, 1.04);
    shadeTree(c, -216, -749, 1.14);
    hedge(c, -217, -759, 2, -6, 0.84);
    shadeTree(c, -204, -777, 1.27);
    shadeTree(c, -183, -766, 1.11);
  });
}
