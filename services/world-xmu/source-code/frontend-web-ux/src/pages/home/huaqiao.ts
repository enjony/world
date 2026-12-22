import type { Campus } from "./campus";
import { doors } from "./college-kit";
import type { Block } from "./east-plan";
import { GradedPaving } from "./graded-paving";
import { flatRoof, frameAt, wall } from "./lot-kit";
import { buildLot, huaqiaoYard, gradedWalk, siteView as view } from "./mapped-lots";
import { shadeTree, hedge } from "./postcard-garden";
import { terrainHeight } from "./relief";
import type { GuidedScene } from "./scene-guide";

// Siming 393354. Stagger the tall brick rooms around a projecting stair bay
// and put the smaller light-coloured annex uphill, as in the campus aerial.
const a = -0.327,
  at = frameAt(-353.7, -302.2, a);
export const huaqiaoRoofs: Block[] = [
  [...at(-5, 0), a, 10, 11],
  [...at(4.93, 1.15), a, 9.85, 10.3],
  [...at(-0.12, 6.32), a, 6.18, 3.81],
  [...at(2.35, -8.82), a, 5.23, 8.55],
];
export const huaqiaoScene: GuidedScene = {
  id: "huaqiao",
  name: "华侨之家",
  area: "东苑球场北 · 凌云路",
  building: "红砖小楼 · 转角窗",
  aliases: ["厦大华侨之家", "厦门大学华侨之家"],
  fitPortrait: true,
  note: "从东苑球场往北过路，灰顶红砖小楼就在岔路内侧。绕到背后，林子里还能看见一座浅色的小楼。",
  views: [
    view(-371.4, -285.9, 2.5, -355, -300, 4.71, 60),
    view(...at(5.8, 15.7), 1.66, ...at(-0.28, 7), 3.42, 61, 3),
    view(-309, -328, 38, -355, -297, 3.95, 47, 1),
  ],
};

const sill = "#e7e1d4",
  slate = "#626469",
  brick = "#ac5841",
  glass = "#2e4751";
function bay(c: Campus, block: Block, i: number) {
  const [x, z, yaw, w, d] = block,
    stair = i === 2,
    annex = i === 3;
  const floors = annex ? 2 : 3,
    height = 3.43 * floors + 0.53 + (stair ? 0.27 : i === 0 ? 0.12 : 0);
  c.base = terrainHeight(...(annex ? at(2.35, -4.55) : at(-0.2, 8.3))) + 0.118;
  c.place(x, z, yaw);
  c.support(0, 0.315, 0, w + 0.16, 1.27, d + 0.16, "#827a70");
  c.box(0, (height + 0.55) / 2, 0, w, height - 0.55, d, annex ? "#e3dac8" : brick);
  c.solid(0, 0, w + 0.16, d + 0.16, height + 0.1);
  flatRoof(c, height, w, d, sill, slate);
  if (annex) c.box(0, height - 0.56, 0, w + 0.045, 0.48, d + 0.045, brick);
  for (const face of stair ? [0, 3] : annex ? [1, 2, 3] : [0, i === 0 ? 3 : 1, 2]) {
    const width = wall(c, block, face);
    if (stair && face === 0) {
      doors(c, -0.52, 0, 0.05, 2.64, 2.79, true);
      c.box(-0.13, 3.21, 0.59, 6.21, 0.21, 1.53, slate);
      c.box(-0.13, 3.49, 1.3, 6.26, 0.84, 0.16, "#70382f");
      c.rooftop = true;
      c.box(-0.13, 3.93, 0.71, 6.31, 0.107, 1.53, sill);
      c.rooftop = false;
      if (typeof document !== "undefined")
        c.sign(huaqiaoScene.name, -0.13, 3.49, 1.386, 3.76, 0.69, "transparent", "#ffe7aa");
      c.box(1.54, 1.76, 0.092, 0.43, 1.37, 0.16, "#ccb07b");
    }
    for (let level = stair ? 1 : 0; level < floors; level++) {
      const y = 2.2 + level * 3.43,
        ribbon = (face === 0 && !annex) || stair;
      const count = ribbon ? 1 : Math.max(2, Math.floor(width / 3.1));
      const step = width / count;
      for (let j = 0; j < count; j++) {
        const u = stair
          ? face === 3
            ? 0.83
            : -0.15
          : ribbon
            ? i === 0
              ? -1.36
              : 1.34
            : step * (j - (count - 1) / 2);
        const span = stair
          ? face === 3
            ? 2.12
            : width - 0.33
          : ribbon
            ? width - 3.63
            : step * 0.61;
        const point = c.project(u, 0);
        if (!level && terrainHeight(point.x, point.z) - c.base > 1.36) continue;
        c.box(u, y, 0.054, span, 1.76, 0.154, glass);
        c.box(u, y - 0.943, 0.126, span + 0.21, 0.14, 0.34, sill);
        c.box(u, y + 0.968, 0.154, span + 0.19, 0.185, 0.39, slate);
        const panes = span > 4 ? 6 : 2;
        for (let k = 0; k <= panes; k++)
          c.box(u + span * (k / panes - 0.5), y, 0.14, 0.071, 1.83, 0.082, "#d7d2c7");
        if (c.high) c.box(u, y + 0.412, 0.159, span, 0.071, 0.073, sill);
      }
    }
  }
}

export function huaqiaoHome(c: Campus) {
  buildLot(c, () => {
    c.game.areas.push({
      name: huaqiaoScene.name,
      en: "Huaqiao",
      outline: huaqiaoYard,
      rebuilt: true,
    });
    huaqiaoRoofs.forEach((block, i) => bay(c, block, i));
    c.place(...at(0, 0), a);
    c.base = undefined;
    const apron = new GradedPaving(c);
    apron.box(-0.15, 0.012, 10.05, 17.15, 0.05, 8.11, "#ccc1ac");
    for (let i = -4; i <= 4; i++) apron.box(i * 1.75, 0.045, 10.05, 0.042, 0.009, 8.12, "#958777");
    apron.finish();
    c.place();
    gradedWalk(c, [at(-0.3, 13), at(-2, 18), [-365.5, -278.4]], 3.24, "#cdbda4");
    gradedWalk(c, [at(-7.2, 10.4), [-365, -294], [-374, -296]], 2.62, "#cdbda4");
    shadeTree(c, -339, -290, 1.26);
    shadeTree(c, -344, -317, 1.14);
    shadeTree(c, -331, -305, 1.23);
    shadeTree(c, -350, -281, 0.84);
    hedge(c, -349, -287, 6, -2, 0.73);
    hedge(c, -338, -302, 1, 10, 0.68);
  });
}
