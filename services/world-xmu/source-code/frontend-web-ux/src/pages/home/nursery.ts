import { BufferGeometry, Float32BufferAttribute } from "three";
import { type Campus, cube, post, round } from "./campus";
import { doors } from "./college-kit";
import { blockOutline, type Block } from "./east-plan";
import { GradedPaving } from "./graded-paving";
import { buildLot, gradedWalk, nurseryYard, siteView as view } from "./mapped-lots";
import { hedge, shadeTree } from "./postcard-garden";
import { terrainHeight } from "./relief";
import type { GuidedScene } from "./scene-guide";

// Official map 390053 and 390044, east shore of the reservoir. The bright
// roofs and rows of beds can be traced in the aerial photo. Construction,
// heights, sign and seasonal colour are illustrative.
export const nurseryScene: GuidedScene = {
  id: "nursery",
  name: "厦大花圃",
  area: "思源谷 · 水库东岸",
  aliases: ["花圃", "厦门大学花圃", "思源谷花圃"],
  building: "湖畔苗床 · 坡上棚房",
  note: "从水库东岸的岔口往里走，路旁是成排的花苗，几座浅色棚房沿山坡错落排开。花色和棚架为示意。",
  fitPortrait: true,
  views: [
    view(145, -277.6, 1.87, 133, -289.7, 1.27, 59),
    view(142.8, -284.1, 1.41, 128, -293.5, 0.96, 55, 1),
    view(190, -205, 61, 152, -284, 1, 55),
    view(165, -266, 1.7, 181, -283, 2.75, 58, 3),
  ],
};

export const nurseryRoofs: Block[] = [
  [143, -305, -0.55, 8.6, 15],
  [190, -321, -0.5, 16, 8],
  [184, -284, -0.6, 7.3, 17],
  [181, -255, -0.45, 8.8, 17],
  [172, -308, -0.6, 7, 16],
];
const fern = "#356350",
  trim = "#e3e2d0",
  stone = "#a49a89",
  metal = "#bac7ba";
const beds: Block[] = [
  [134, -291, -0.46, 18, 6.5],
  [161, -283, -0.55, 12, 9],
];

// Set the threshold on the lower, downhill face. The back of the stone
// base is embedded in the slope and all glazing starts above the uphill cut.
function house(c: Campus, [x, z, yaw, w, d]: Block, idx: number) {
  c.place(x, z, yaw);
  const front = d / 2,
    entry = c.project(0, front);
  c.base = terrainHeight(entry.x, entry.z) + 0.06;
  const height = idx === 0 ? 4.48 : 4.02;
  c.support(0, 1.27, 0, w, 2.87, d, stone);
  c.box(0, height - 0.79, 0, w, 1.74, d, idx === 0 ? "#e8debf" : "#83a49e");
  c.solid(0, 0, w + 0.18, d + 0.21, height + 0.96);
  for (const side of [-1, 1]) {
    c.box(0, 2.61, side * (front + 0.04), w + 0.18, 0.18, 0.27, trim);
    c.box((side * w) / 2, 2.61, 0, 0.23, 0.18, d + 0.22, trim);
    c.box((side * w) / 2, height - 0.03, 0, 0.27, 0.19, d + 0.36, trim);
    const count = Math.ceil(d / 2.6);
    for (let j = 0; j <= count; j++) {
      const v = d * (j / count - 0.5);
      c.support((side * w) / 2, height / 2, v, 0.16, height, 0.15, trim);
      if (c.high && j < count)
        c.box(
          side * (w / 2 + 0.025),
          height - 0.64,
          v + d / count / 2,
          0.071,
          0.063,
          d / count,
          trim,
        );
    }
    c.box(side * w * 0.319, 3.3, front + 0.03, w * 0.281, 0.85, 0.15, "#4c6d71");
    if (c.high)
      for (let j = 0; j < 3; j++)
        c.box(side * w * (0.229 + j * 0.09), 3.32, front + 0.117, 0.083, 0.96, 0.11, metal);
  }
  doors(c, 0, 0, front + 0.06, 2.24, 2.28);
  // Shade panels, soil trays and potted stock along the downhill frontage.
  for (const side of [-1, 1]) {
    const u = side * w * 0.319;
    if (idx > 0) {
      c.box(u, 1.73, front + 0.052, w * 0.278, 1.51, 0.14, "#516e60");
      for (let j = -1; j <= 1; j++)
        c.box(u, 1.72 + j * 0.55, front + 0.17, w * 0.315, 0.071, 0.24, trim);
      c.box(u, 1.75, front + 0.185, 0.079, 1.51, 0.095, metal);
    }
    for (let j = -1; j <= 1; j++) {
      const px = u + j * 0.53,
        v = front + 0.48,
        at = c.project(px, v);
      const y = terrainHeight(at.x, at.z) - c.base;
      c.support(px, y + 0.23, v, 0.213, 0.49, 0.213, "#b65d39", 0, post);
      c.add(post, px, y + 0.43, v, 0.234, 0.127, 0.234, "#d6834f");
      c.add(round, px, y + 0.68, v, 0.34, 0.33, 0.35, j === 0 ? "#92a349" : "#557d39", j);
      if (c.high)
        for (let n = 0; n < 4; n++)
          c.add(
            round,
            px + 0.174 * Math.sin(n * 1.6),
            y + 0.93 + 0.065 * Math.cos(2 * n),
            v + 0.17 * Math.cos(n * 1.6),
            0.115,
            0.113,
            0.115,
            j % 2 ? "#ed8261" : "#f6cb56",
          );
    }
    c.solid(u, front + 0.48, 1.54, 0.6, 1.02);
  }
  c.rooftop = true;
  c.box(0, 2.73, front + 0.42, 3.37, 0.18, 1.26, trim);
  if (idx < 2) {
    c.box(0, height + 0.16, 0, w + 0.88, 0.34, d + 0.87, "#dedccc");
    c.box(0, height + 0.39, 0, w + 0.4, 0.14, d + 0.34, idx === 0 ? "#b9bbae" : "#ced4cd");
  } else {
    // A low six-panel translucent vault with separate metal ribs. Only the
    // continuous panes enter the landing index.
    const section = (i: number) =>
      [w * (i / 6 - 0.5) * 1.07, height + 1.14 * Math.sin((i * Math.PI) / 6)] as const;
    for (let i = 0; i < 6; i++) {
      const [a, b] = section(i),
        [u, v] = section(i + 1),
        length = Math.hypot(u - a, v - b) + 0.05,
        angle = Math.atan2(v - b, u - a);
      const panel = (z: number, y: number, depth: number, color: string) =>
        c.add(cube, (a + u) / 2, (b + v) / 2 + y, z, length, 0.164, depth, color, 0, angle);
      c.rooftop = true;
      panel(0, 0.04, d + 0.55, i % 2 ? "#cfdaca" : "#d4ded5");
      c.rooftop = false;
      const count = c.high ? 7 : 3;
      for (let j = 0; j <= count; j++)
        panel((j / count - 0.5) * (d + 0.52), 0.057, 0.103, "#939f98");
      for (const side of [-1, 1])
        c.box(
          (a + u) / 2,
          (b + v) / 4 + height / 2 - 0.028,
          side * front,
          length,
          0.15 + (b + v) / 2 - height,
          0.129,
          metal,
        );
    }
  }
  c.rooftop = false;
  if (idx === 0) {
    c.box(0, 2.35, front + 0.4, 3.1, 0.42, 0.09, fern);
    if (typeof document !== "undefined")
      c.sign("花圃卫生间", 0, 2.35, front + 0.453, 2.39, 0.36, "transparent", "#ffffe7");
  }
}

// One instanced mesh for all five-petalled flowers. Vary the radius and
// height of each lobe so it keeps its silhouette in the low sun.
function blossom() {
  const p: number[] = [0, -0.4, 0, 0, -1, 0],
    index: number[] = [];
  for (let j = 0; j < 20; j++) {
    const a = (Math.PI * j) / 10,
      r = [0.41, 0.86, 1, 0.86][j % 4]!;
    p.push(r * Math.sin(a), j % 4 === 2 ? 0.38 : 0, r * Math.cos(a));
    const i = j + 2,
      k = 2 + ((j + 1) % 20);
    index.push(0, i, k, 1, k, i);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(p, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
const petalsMesh = blossom();

function seedlings(c: Campus, [x, z, a, w, d]: Block, production: boolean) {
  c.place(x, z, a);
  c.base = undefined;
  const path = new GradedPaving(c),
    rows = production ? 5 : 7;
  const step = w / rows,
    width = step - 0.67;
  path.box(0, 0.01, 0, w + 0.97, 0.036, d + 1.1, "#ad9779");
  for (let i = 0; i < rows; i++) {
    const u = (i + 0.5) * step - w / 2;
    path.box(u, 0.105, 0, width, 0.21, d, "#9c7454");
    path.box(u, 0.22, 0, width - 0.19, 0.036, d - 0.21, "#584435");
    c.solid(u, 0, width, d, 0.64);
    const petals = ["#f1b539", "#f27c53", "#ffe58b", "#cd494a", "#efaace", "#ed882e", "#dc5365"];
    const count = production ? 12 : 10;
    for (let j = 0; j < count; j++) {
      const v = ((j + 0.5) * d) / count - d / 2;
      for (const side of [-1, 1]) {
        const px = u + side * width * 0.202 + Math.sin(3.47 * j + i) * 0.065;
        const phase = i * 3.48 + j * 2.55 + side * 0.71,
          h = 0.47 + 0.063 * Math.sin(phase);
        c.add(
          round,
          px,
          h - 0.11,
          v,
          width * 0.309,
          0.269,
          (d / count) * 0.643,
          (j + i) % 3 ? "#517d34" : "#789b3c",
          phase,
        );
        if (production && i !== 2) continue;
        const color = petals[i % petals.length]!;
        // Small grouped heads read as strips of colour in the aerial view.
        // More stems and individual flower centres appear on desktop.
        for (let k = 0; k < (c.high ? 4 : 2); k++) {
          const t = phase + 2.4 * k,
            tx = px + Math.cos(t) * 0.19,
            tz = v + Math.sin(t) * 0.171;
          const y = h + 0.201 + 0.036 * Math.sin(2.6 * t);
          c.add(
            petalsMesh,
            tx,
            y,
            tz,
            0.183,
            0.154,
            0.183,
            color,
            t,
            0.51 * Math.cos(t),
            0.62 * Math.sin(t),
          );
          if (c.high) c.add(round, tx, y - 0.019, tz, 0.064, 0.059, 0.064, "#ffd85b", t);
        }
      }
    }
  }
  path.finish();
}

export function plantNursery(c: Campus) {
  buildLot(c, () => {
    c.game.areas.push(
      {
        name: "花圃卫生间",
        en: "Nursery WC",
        rebuilt: true,
        outline: blockOutline([142, -303, -0.55, 10.2, 20.5]),
      },
      { name: nurseryScene.name, en: "Plant Nursery", rebuilt: true, outline: nurseryYard },
    );
    nurseryRoofs.forEach((r, i) => house(c, r, i));
    beds.forEach((b, i) => seedlings(c, b, i === 1));
    const tan = "#bdb098";
    gradedWalk(
      c,
      [
        [146, -283],
        [136, -285],
        [125, -289],
        [120, -292],
      ],
      2.23,
      tan,
    );
    gradedWalk(
      c,
      [
        [147.5, -288.7],
        [142, -294],
        [139, -296],
        [138, -298],
      ],
      2.2,
      tan,
    );
    gradedWalk(
      c,
      [
        [149, -288],
        [158, -298],
        [168, -300],
        [174, -302],
        [183, -308],
        [188, -317],
      ],
      3.48,
      tan,
    );
    gradedWalk(
      c,
      [
        [149, -283],
        [157, -274],
        [166, -270],
        [174, -271],
        [179, -277],
      ],
      2.82,
      tan,
    );
    gradedWalk(
      c,
      [
        [167, -270],
        [164, -259],
        [168, -251],
        [177, -247],
      ],
      2.03,
      tan,
    );
    c.place(138.5, -281.4, 1.04);
    c.base = terrainHeight(c.ox, c.oz);
    for (const side of [-1, 1]) c.support(side * 1.52, 0.89, 0, 0.111, 2.14, 0.111, fern, 0, post);
    c.box(0, 1.29, 0, 3.74, 1.23, 0.17, fern);
    c.box(0, 1.985, 0, 3.92, 0.134, 0.38, trim);
    c.box(0, 0.8, 0.093, 2.91, 0.038, 0.036, "#c1cf8e");
    if (typeof document !== "undefined")
      c.sign("厦大花圃", 0, 1.34, 0.096, 2.88, 0.691, "transparent", "#fff9d8");
    c.solid(0, 0, 3.71, 0.25, 1.95);
    c.place();
    c.base = undefined;
    shadeTree(c, 121, -285, 1.19);
    shadeTree(c, 154, -309, 1.22);
    shadeTree(c, 136, -315, 1.51);
    shadeTree(c, 160, -321, 1.37);
    shadeTree(c, 171, -321, 1.12);
    shadeTree(c, 195, -298, 1.24);
    shadeTree(c, 158, -266, 1.02);
    shadeTree(c, 187, -242, 1.37);
    hedge(c, 156, -269, 5, 2, 0.67);
    hedge(c, 174, -268, 10, 1, 0.82);
    hedge(c, 188, -274, 3, -10, 0.7);
    shadeTree(c, 171, -288, 1.27);
    shadeTree(c, 190, -270, 1.36);
    hedge(c, 124, -300, 8, -1, 0.81);
    hedge(c, 149, -273, 10, 4, 0.66);
  });
}
