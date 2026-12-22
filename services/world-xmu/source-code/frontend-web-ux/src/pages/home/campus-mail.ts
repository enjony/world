import type { Campus } from "./campus";
import { doors } from "./college-kit";
import type { Block } from "./east-plan";
import { GradedPaving } from "./graded-paving";
import { tiledGable } from "./kindergarten-roofs";
import { flatRoof, frameAt } from "./lot-kit";
import { buildLot, mailYard, gradedWalk, siteView as view } from "./mapped-lots";
import { shadeTree, hedge } from "./postcard-garden";
import { terrainHeight } from "./relief";
import type { GuidedScene } from "./scene-guide";

// University 391447, 389940 and 389963. The building and its POI share
// the red roof. The small flat-roofed section is northwest of the ridge.
const a = 0.39,
  at = frameAt(-1147.55, -349.95, a);
export const mailRoofs: Block[] = [
  [...at(0, 0), a, 13.1, 6.3],
  [-1153.02, -358.08, -0.46, 5.6, 6.3],
];
export const mailScene: GuidedScene = {
  id: "mail",
  name: "厦大信箱",
  area: "群贤校门 · 西村",
  aliases: ["西村信箱", "厦大收发室", "群贤门信箱"],
  building: "红瓦小楼 · 信箱格",
  note: "从群贤校门沿校墙往北走，路弯处有一座红瓦小楼。屋檐下的信箱排成几行，绕过西侧可以看见另一座平顶小屋。",
  fitPortrait: true,
  views: [
    view(...at(0.2, 15.5), 1.73, ...at(0, 2.9), 2.38, 56),
    view(...at(4.9, 7.83), 1.64, ...at(1.75, 3.2), 1.86, 52, 3),
    view(-1175, -342, 29, -1148.7, -352.2, 2.6, 47, 1),
  ],
};

const ink = "#203e3a",
  ivory = "#efdfc4",
  teal = "#327061",
  granite = "#89796c";

// Alternate doors and small enamel numbers are modeled on the facade.
// The boxes are illustrative, never real mailbox or recipient records.
function boxes(c: Campus, side: number) {
  const x = side * 3.78;
  c.box(x, 1.58, 3.19, 4.56, 2.13, 0.26, ink);
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 8; i++) {
      const u = x + (i - 3.5) * 0.552,
        y = 0.775 + j * 0.398;
      c.box(u, y, 3.333, 0.526, 0.368, 0.052, (i + j) % 4 === 0 ? "#427f72" : teal);
      c.box(u, y + 0.066, 3.364, 0.345, 0.045, 0.016, "#112c29");
      c.box(u, y - 0.066, 3.365, 0.145, 0.068, 0.023, ivory);
      if (c.high) c.box(u - 0.201, y - 0.048, 3.372, 0.043, 0.046, 0.022, "#d3b98b");
    }
  c.box(x, 0.483, 3.275, 4.83, 0.127, 0.48, granite);
}
export function campusMail(c: Campus) {
  buildLot(c, () => {
    c.game.areas.push({
      name: mailScene.name,
      en: "Campus Mail",
      outline: mailYard,
      rebuilt: true,
    });
    const [x, z, heading, w, d] = mailRoofs[0]!;
    c.place(x, z, heading);
    c.base = terrainHeight(...at(0, 3.15));
    c.support(0, 1.94, 0, w, 4, d, "#c07457");
    c.solid(0, 0.075, w, d + 0.15, 5.06);
    c.support(0, 0.184, 0, w + 0.11, 0.426, d + 0.11, granite);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        c.support(side * 6.4, 1.89, end * 3.06, 0.382, 3.99, 0.35, ivory);
        const u = side * (3.53 + end * 1.37);
        c.box(u, 1.95, -3.16, 1.87, 1.7, 0.14, "#385060");
        c.box(u, 1.95, -3.263, 0.072, 1.75, 0.091, ivory);
        c.box(u, 1.09, -3.234, 1.988, 0.11, 0.31, ivory);
      }
      // A recessed transom on each gable, with two small sconces by the doors.
      c.box(side * 6.596, 2.17, 0, 0.16, 1.98, 3.45, ivory);
      c.box(side * 6.67, 2.17, 0, 0.12, 1.75, 3.23, "#36535b");
      for (const k of [-1, 0, 1]) c.box(side * 6.74, 2.17, k * 0.81, 0.09, 1.75, 0.066, ivory);
      c.box(side * 6.74, 2.58, 0, 0.08, 0.063, 3.25, ivory);
      c.box(side * 6.678, 1.123, 0, 0.48, 0.127, 3.72, granite);
      c.box(side * 1.24, 2.13, 3.26, 0.121, 0.56, 0.28, ink);
      c.box(side * 1.24, 2.13, 3.416, 0.184, 0.43, 0.11, "#ffe0a8");
      boxes(c, side);
    }
    doors(c, 0, 0.044, 3.169, 2.09, 2.58, true);
    c.box(0, 3.165, 3.24, 4.22, 0.853, 0.17, ink);
    c.sign(mailScene.name, 0, 3.165, 3.335, 3.79, 0.784, "transparent", "#fbdf9d");
    tiledGable(c, -7.16, 7.16, 0, 4.07, 1.36, 3.98);
    const [u, v, turn, width, depth] = mailRoofs[1]!;
    c.place(u, v, turn);
    c.base = terrainHeight(u, v);
    c.support(0, 1.55, 0, width, 3.33, depth, "#e4d4c1");
    c.solid(0, 0, width, depth, 3.35);
    flatRoof(c, 3.22, width + 0.29, depth + 0.29, ivory, "#827e7a");
    for (const s of [-1, 1]) {
      c.box(0, 2.53, s * 3.17, 3.97, 0.56, 0.19, "#4e646c");
      c.box(0, 2.22, s * 3.29, 4.18, 0.088, 0.33, granite);
      c.box(-2.79, 1.11, s * 0.89, 0.19, 2.36, 1.32, teal);
    }
    c.sign("卫生间", -2.909, 2.642, 0, 2.55, 0.55, ink, "#f7ebd9", -Math.PI / 2);
    c.place(x, z, a);
    c.base = undefined;
    const patio = new GradedPaving(c);
    patio.box(0, 0.014, 5.45, 14.3, 0.045, 4.73, "#d6c7ad");
    for (let k = -6; k <= 6; k++) patio.box(k * 0.99, 0.04, 5.45, 0.03, 0.01, 4.73, "#a99583");
    c.place(u, v, turn);
    patio.box(-4.21, 0.011, 0, 3.19, 0.044, 5.14, "#c8bda9");
    patio.finish();
    c.place();
    gradedWalk(
      c,
      [at(0, 7.1), [-1143.8, -340.4], [-1145, -333], [-1147.4, -318.4]],
      2.94,
      "#c8bda9",
    );
    gradedWalk(
      c,
      [at(-5, 6.92), [-1155.52, -344], [-1156.78, -349.75], [-1158.61, -358.66]],
      2.17,
      "#cec4ad",
    );
    hedge(c, -1153.8, -338.9, 5.06, 1.07, 0.71);
    hedge(c, -1158.98, -349.4, 1.46, 3.18, 0.57);
    hedge(c, -1155.55, -364.68, 7.59, 3.84, 0.74);
    shadeTree(c, -1154.46, -335.55, 1.31);
    shadeTree(c, -1157.75, -362.65, 1.03);
    shadeTree(c, -1149.67, -329.73, 1.27);
  });
}
