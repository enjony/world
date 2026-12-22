import * as T from "three";
import { entryWay, type Lot, type Pose, type Point, sample } from "./geography";
import { frame } from "./mesh";
import { avenueWalk, blocks, cornerHouses, footway, zAt } from "./dongbei-plan";
import { registerAvenue } from "./walking";
import { Work } from "./workshop";
import { shrub, tree, Leaves } from "./foliage";
import { courtyard } from "./courts";
import { house } from "./townhouses";
import { gable } from "./roofs";
import { Flags, Lime, Rock, Tile, Wood } from "./finishes";

// The two surveyed footway exits and the playable entrance remain open.
// The gate is an interpretation of a Suzhou entrance, not an exact survey.
const point = entryWay[1]!;
const a = -0.12;
function doorway(b: Work, leaves: Leaves) {
  const { at, box } = frame(b, ...point, a);
  const building: Lot = {
    x: point[0],
    z: point[1],
    width: 6.36,
    depth: 2.64,
    height: 4.22,
    angle: a,
    id: 17372,
  };
  gable(b, building, true, "hall");
  b.surface = Wood;
  for (const i of [-1, 1]) {
    box(0, 4.004, i * 0.981, 6.279, 0.355, 0.303, 0x47291b);
    for (const u of [-2.13, 2.13]) {
      const [x, , z] = at(u, 0, i * 0.541);
      b.pole(x, 0.129, z, 0.148, 3.923, 0x642d19, 14);
      b.part("foot", [x, 0.057, z], a, 0x99947b, 1.05);
      b.part("bracket", at(u, 3.631, i * 0.614), a + i * Math.PI * 0.5, 0x643626, 1.27);
      b.lantern(at(u, 4.035, i * 1.681), 1.046);
    }
    box(i * 2.13, 3.71, 0, 0.256, 0.223, 2.968, 0x6a361c);
    box(0, 3.566, i * 0.59, 4.31, 0.127, 0.152, 0x4e2d1c);
    for (let j = 0; j < 23; j++)
      box(j * 0.179 - 1.969, 3.786, i * 0.61, 0.049, 0.427, 0.084, 0x713c22);
    b.plaque(
      i === 1 ? "拙政园" : "东北街",
      at(0, 3.418, i * 1.138),
      a + (i === 1 ? 0 : Math.PI),
      2.381,
      0.919,
    );
    b.surface = Rock;
    box(7.321 * i, 0.284, 0, 10.388, 0.57, 0.583, 0x797467);
    b.surface = Lime;
    box(7.321 * i, 1.824, 0, 10.388, 2.56, 0.407, 0xf0e7d1);
    b.surface = Tile;
    box(7.321 * i, 3.11, 0, 10.443, 0.281, 0.746, 0x333a3c);
    for (let j = 0; j < 52; j++)
      box((2.12 + j * 0.201) * i, 3.263, 0, 0.094, 0.064, 0.766, 0x49494a);
    for (const u of [4.861, 8.79]) {
      b.surface = Wood;
      box(u * i, 1.836, 0.222, 1.81, 1.36, 0.056, 0x3e4442);
      for (const s of [-1, 1]) {
        box(u * i + s * 0.914, 1.836, 0.269, 0.097, 1.528, 0.195, 0x7c7366);
        box(u * i, 1.836 + 0.689 * s, 0.269, 1.93, 0.138, 0.184, 0x7c7366);
      }
      for (let j = 0; j <= 8; j++)
        box(u * i + (j - 4) * 0.192, 1.836, 0.296, 0.053, 1.263, 0.051, 0xa19581);
      for (const v of [-0.456, -0.37, 0.456, 0.37])
        box(u * i, 1.836 + v, 0.297, 1.77, 0.038, 0.063, 0x998d7c);
    }
    for (let j = 0; j < 16; j++) {
      const k = j + (i < 0 ? 19 : 0);
      shrub(
        leaves,
        at(i * (j * 0.55 + 2.832), 0.013, 0.744 + sample(k) * 0.53),
        0.53 + sample(451 + k) * 0.53,
        k * 122,
      );
    }
    b.surface = Wood;
  }
}
export function avenue(material: T.Material, foliage: T.Material) {
  const root = new T.Group();
  const plots: { x: number; z: number; group?: T.Group; build: (b: Work, l: Leaves) => void }[] =
    [];
  const add = (x: number, z: number, build: (b: Work, l: Leaves) => void) =>
    plots.push({ x, z, build });
  add(...point, doorway);
  // The far side of Dongbei Street is built in short sections so walking
  // through the garden never instantiates a 430-metre row of shops.
  registerAvenue(avenueWalk);
  for (let i = 0; i < blocks.length; i += 3) {
    const center = blocks[i]!.x;
    add(center, zAt(center), (b, l) => {
      for (const block of blocks.slice(i, i + 3)) {
        for (const { shop, bed, sign } of block.fronts) {
          if (shop) {
            const { x, z, angle, id, depth: d } = shop;
            if (block.detailed) house(b, shop, false);
            else courtyard(b, shop, false);
            b.surface = Wood;
            const { at } = frame(b, x, z, angle);
            if (sign)
              b.plaque(
                ["雅集", "点心", "苏绣", "书局", "茶社", "花房"][id % 6]!,
                at(0, 2.416, d / 2 + 0.252),
                angle,
                1.701,
                0.613,
              );
            for (const edge of [-1, 1]) {
              b.lantern(at(edge * 3.814, 2.991, d / 2 + 0.705), 0.846);
              b.beam(
                at(edge * 3.814, 2.995, d / 2 - 0.101),
                at(edge * 3.814, 2.995, d / 2 + 0.773),
                0.081,
                0.076,
                0x452723,
              );
            }
          }
          if (bed) {
            const { x, z, angle, width, depth, id, size } = bed;
            tree(b, l, x, z, id, size, id % 5 === 3, true);
            b.surface = Rock;
            b.box(x, 0.122, z, width, 0.286, depth, 0x978c7e, angle);
            for (let k = 0; k < 4; k++) shrub(l, [x + k * 0.637 - 0.916, 0.23, z], 0.79, k + id);
          }
        }
        b.surface = Flags;
        for (const { corners } of block.pavings) b.quad(...corners, 0x9c9586);
      }
    });
  }
  // A view down Pingjiang Road needs a visible turn and a far edge.
  add(-211, -1177, (b, l) => {
    for (const [i, lot] of cornerHouses.entries()) {
      courtyard(b, lot, true);
      tree(b, l, lot.x, -1189, 613 + i, 1.02 + i * 0.049, false, true);
    }
    for (let i = 0; i < 3; i++) {
      courtyard(
        b,
        {
          x: -198.8,
          z: -1172 + i * 9.62,
          angle: 1.52,
          width: 9.239,
          depth: 9,
          id: 571 + i,
          height: 6.721,
        },
        true,
      );
      tree(b, l, -205.17, -1171 + i * 9.62, 538 + i, 1.09, false, false);
      tree(b, l, -237.76, -1172 + i * 8.52, 366 + i, 1.017, false, true);
    }
    b.surface = Wood;
    b.pole(-208.613, 0, -1176, 0.1, 3.04, 0x503420);
    b.plaque("← 拙政园", [-208.613, 2.667, -1175.863], 0, 2.431, 0.561, false);
    b.plaque("东北街", [-208.613, 2.031, -1175.863], 0, 1.967, 0.523);
  });
  add(-414, -1158, (b, l) => {
    for (let i = 1; i < 10; i++) {
      const x = -341 - i * 11.387;
      const z = zAt(x) - 8.558;
      if (Math.abs(x + 357) < 11 || footway(x, z, 4.12)) continue;
      tree(b, l, x, z, 3192 + i, 1.08 + sample(i) * 0.337, false, true);
      for (let j = 0; j < 7; j++)
        shrub(l, [x + (j - 3) * 1.019, 0.015, z], 1.06 + sample(j) * 0.648, j + 97);
    }
  });
  let last: Point = [1e4, 1e4];
  function focus(p: Pose, attach: (group: T.Group) => void) {
    if (Math.hypot(last[0] - p.x, last[1] - p.z) < 6) return false;
    last = [p.x, p.z];
    let changed = false;
    for (const c of plots) {
      const near = Math.hypot(c.x - p.x, c.z - p.z) < 126;
      if (!c.group && near) {
        const work = new Work(),
          leaves = new Leaves();
        c.build(work, leaves);
        c.group = work.build("东北街 · " + c.x, material);
        leaves.addTo(c.group, foliage);
        root.add(c.group);
        attach(c.group);
        changed = true;
      }
      if (c.group && c.group.visible !== near) {
        c.group.visible = near;
        changed = true;
      }
    }
    return changed;
  }
  return { root, focus };
}
