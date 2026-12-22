import type { Campus } from "./campus";
import { doors } from "./college-kit";
import type { Block } from "./east-plan";
import { GradedPaving } from "./graded-paving";
import { tiledGable } from "./kindergarten-roofs";
import { windowBay } from "./living-kit";
import { flatRoof, frameAt, wall } from "./lot-kit";
import { buildLot, gradedWalk, siteView as view, yifuYard } from "./mapped-lots";
import { hedge, shadeTree } from "./postcard-garden";
import { terrainHeight } from "./relief";
import type { GuidedScene } from "./scene-guide";

// Siming 382466. OSM 156166981 supplies the long east wing, ending
// at local u = 24.2. Follow its axis across the split-level courtyard.
// Wing dimensions, storeys and finishes are estimated from the two aerials.
const a = -0.416,
  at = frameAt(-620, -389, a);
export const yifuRoofs: Block[] = [
  [...at(-21.6, -38.6), a, 46.4, 14.5],
  [...at(-29.3, -26), a, 8.9, 11.25],
  [...at(-29.3, -12.6), a, 10.9, 15.9],
  [...at(-29.35, -0.43), a, 10.74, 8.52],
  [...at(-20.1, 5.04), a, 7.9, 13.7],
  [...at(-12.38, 6.49), a, 7.71, 14.75],
  [...at(-0.56, 5.2), a, 16.02, 14.17],
  [...at(15.86, 0.77), a, 16.9, 20.57],
  [...at(9.81, 17.63), a, 28.89, 13.29],
];
export const yifuScene: GuidedScene = {
  id: "yifu",
  name: "逸夫楼",
  aliases: ["厦大逸夫楼", "逸夫楼大堂"],
  area: "芙蓉湖北 · 丰庭南侧",
  building: "红瓦高楼 · 连廊内院",
  fitPortrait: true,
  note: "从湖边往北走，沿东翼转进内院。抬头能看到一排排阳台，西边的玻璃雨棚下面是大堂入口。",
  views: [
    view(...at(21, -17), 8.24, ...at(-16, -38.5), 19, 70),
    view(...at(-7.8, -16), 1.75, ...at(-25, -13.5), 3.12, 59, 1),
    view(...at(-26, 35), 14.42, ...at(-6, 8), 8, 60),
    view(...at(52, 86), 89, ...at(-7, -12), 6.8, 53),
  ],
};
const sand = "#d9c4a6",
  cream = "#f0e3ce",
  glass = "#365364",
  stone = "#887767";
function upper(c: Campus, block: Block) {
  const [x, z, yaw, w, d] = block;
  c.place(x, z, yaw);
  c.base = terrainHeight(...at(-19, -31.4)) + 0.25;
  const pitch = 3.34,
    top = 8 * pitch + 0.53;
  c.support(0, top / 2, 0, w, top, d, sand);
  c.solid(0, 0, w, d, top);
  tiledGable(c, -w / 2 - 0.56, w / 2 + 0.56, 0, d / 2 + 0.8, 3.54, top);
  for (const face of [0, 1, 2, 3]) {
    const length = wall(c, block, face);
    const count = face % 2 ? 1 : 11,
      step = (length - 1.45) / count;
    for (let row = 0; row < 8; row++) {
      const y = 0.37 + row * pitch;
      if (face % 2) {
        if (row > 0) windowBay(c, 0.18, y + 1.61, 0.035, 1.38, 1.59, cream);
        continue;
      }
      const front = face === 0;
      for (let i = 0; i < count; i++) {
        const u = step * (i - (count - 1) / 2);
        if (front && row === 0 && i === 7) doors(c, u, 0.03, 0.032, 2.82, 2.79);
        else {
          const p = c.project(u, 0);
          if (!row && terrainHeight(p.x, p.z) - c.base > 1.28) continue;
          const width = front ? 2.88 : 2.1;
          c.box(u, y + 1.52, 0.037, width, 1.93, 0.119, glass);
          if (c.high) {
            for (const sign of [-1, 1])
              c.box(u + sign * width * 0.21, y + 1.53, 0.115, 0.075, 1.93, 0.058, cream);
            c.box(u, y + 1.99, 0.11, width, 0.063, 0.073, cream);
          }
          c.box(u, y + 0.517, 0.12, width + 0.24, 0.135, 0.244, cream);
        }
      }
      if (front && row > 0) {
        c.box(0, y, 0.7, w - 0.97, 0.19, 1.45, cream);
        c.box(0, y + 0.455, 1.37, w - 0.92, 0.76, 0.165, "#c5b69f");
        c.box(0, y + 0.967, 1.38, w - 0.89, 0.076, 0.086, "#625a4d");
        for (let i = 0; i <= count; i++)
          c.box(step * (i - count / 2), y + pitch / 2, 0.74, 0.23, pitch, 1.42, cream);
      }
    }
    if (face % 2 === 0) c.box(0, top - 0.46, 0.43, w + 0.3, 0.5, 0.96, cream);
  }
}
function lower(c: Campus, block: Block, i: number) {
  const [x, z, yaw, w, d] = block;
  const lobby = i === 2,
    link = i === 1,
    courtyard = i === 7;
  const storeys = link ? 1 : i === 8 ? 3 : 2;
  const top = storeys * 3.64 + 0.44;
  c.place(x, z, yaw);
  c.base = (lobby ? terrainHeight(...at(-23.8, -13)) : terrainHeight(x, z)) + 0.15;
  c.support(0, top / 2, 0, w, top, d, i === 8 ? "#d5b69d" : "#dbcbb7");
  c.solid(0, 0, w, d, top);
  if (link || lobby || courtyard) flatRoof(c, top, w, d, cream, "#777a78");
  else tiledGable(c, -w / 2 - 0.33, w / 2 + 0.33, 0, d / 2 + 0.38, Math.min(3.21, d * 0.19), top);
  const exposed = [[0], [1, 3], [1, 3], [0, 3], [2, 0], [2, 0], [0, 2], [2, 3], [0, 3]][i]!;
  for (const side of exposed) {
    const length = wall(c, block, side);
    const count = Math.max(1, Math.floor(length / 3.1));
    for (let j = 0; j < count; j++) {
      const u = length * ((j + 0.5) / count - 0.5);
      if (lobby && side === 1 && Math.abs(u) < 5.2) continue;
      for (let level = 0; level < storeys; level++) {
        const py = 2.12 + level * 3.64,
          p = c.project(u, 0);
        if (!level && terrainHeight(p.x, p.z) - c.base > 1.22) continue;
        if (c.high) windowBay(c, u, py, 0.046, 1.87, 1.96, cream);
        else c.box(u, py, 0.047, 1.87, 1.96, 0.124, glass);
      }
    }
    c.box(0, top - 0.42, 0.104, length + 0.12, 0.23, 0.33, cream);
    if (lobby && side === 1) entry(c);
  }
}

function entry(c: Campus) {
  c.box(0, 4.1, 0.056, 9.26, 6.76, 0.166, "#315869");
  for (const s of [-1, 1]) {
    doors(c, s * 1.73, -0.07, 0.18, 3.28, 3.32);
    c.support(s * 4.59, 3.73, 0.34, 0.72, 7.58, 1, cream);
    c.support(s * 4.64, 2.02, 4.86, 0.42, 4.28, 0.49, stone);
    c.solid(s * 4.64, 4.86, 0.42, 0.49, 4);
    c.box(0, 4.27, 2.66 + s * 2.67, 10.6, 0.27, 0.22, cream);
  }
  for (let k = -4; k <= 4; k++) {
    c.box(k * 1.01, 5.46, 0.17, 0.074, 4.28, 0.113, "#adbcb9");
    c.box(k * 1.09, 4.32, 2.71, 0.056, 0.19, 5.34, cream);
    c.box(k * 1.09, 4.19, 2.71, 1.055, 0.12, 5.31, "#407990");
  }
  c.box(0, 6.95, 0.175, 9.38, 0.09, 0.117, cream);
  c.box(0, 4.61, 5.425, 9.55, 1.15, 0.18, "#30474b");
  c.box(0, 5.21, 5.425, 9.68, 0.092, 0.26, cream);
  if (typeof document !== "undefined")
    c.sign("逸 夫 楼", 0, 4.62, 5.535, 4.16, 1.07, "transparent", "#f4d58d");
}

export function yifuHall(c: Campus) {
  buildLot(c, () => {
    c.game.areas.push({ name: yifuScene.name, en: "Yifu Hall", outline: yifuYard, rebuilt: true });
    yifuRoofs.forEach((block, i) => (i === 0 ? upper(c, block) : lower(c, block, i)));
    c.place(-620, -389, a);
    c.base = undefined;
    const court = new GradedPaving(c);
    court.box(-12, 0.015, -14.95, 25, 0.053, 20, "#bbad9c");
    for (let i = 0; i < 11; i++)
      court.box(-12, 0.049, -24.32 + i * 1.86, 25, 0.011, 0.067, "#968571");
    for (const u of [-22, -17, -12, -7, -2]) court.box(u, 0.055, -14.95, 0.08, 0.01, 20, "#dcd0b8");
    court.finish();
    c.place();
    gradedWalk(c, [at(-9, -21), at(-9, -28), at(-19, -28), at(-19, -31.5)], 4.06, "#c7bdae");
    gradedWalk(c, [at(-1, -16), at(8, -17), at(20, -22), at(26, -25)], 4.3, "#c9ba9f");
    gradedWalk(c, [at(-61, -9), at(-47, -12), at(-34, -12)], 3.44, "#bdb29e");
    gradedWalk(c, [at(-61, 15), at(-37, 15), at(-28, 13), at(-23, 13)], 2.9, "#cabfa9");
    for (const [u, v, s] of [
      [-43, -16, 1.18],
      [-39, 6, 1.02],
      [-14, 19, 1.27],
      [-9, 23, 1.1],
      [2, -25, 0.87],
      [11, -11.5, 0.84],
      [-35, -48, 0.89],
    ] as const)
      shadeTree(c, ...at(u, v), s);
    hedge(c, ...at(-22, -26), 8.5, 3.78, 0.98);
    hedge(c, ...at(2.6, -11.6), 10.4, 4.57, 0.84);
  });
}
