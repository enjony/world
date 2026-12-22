import { bamboo, gardenEdges } from "./bamboo";
import * as T from "three";
import * as survey from "./park";
import { registerGarden } from "./walking";
import type { Shade } from "./contact";
import { Work } from "./workshop";
import { buildBridge } from "./bridges";
import { bridges, sample, type Pose } from "./geography";
import { styles, groves, clear, floor, gardenWalls, rockBeds } from "./park-plan";
import { building } from "./pavilions";
import { crossings, lakeBorders, lotusBeds, crag } from "./pools";
import { Leaves, tree, shrub } from "./foliage";
import { Lime, Tile } from "./finishes";

interface Sector {
  x: number;
  z: number;
  build: ((work: Work, leaves: Leaves) => void)[];
  group?: T.Group;
}
export function garden(material: T.Material, leaf: T.Material) {
  const root = new T.Group();
  root.name = "拙政园";
  const waterEdge = new Work(),
    banks = new Leaves();
  buildBridge(waterEdge, bridges.find((b) => b.roof)!);
  crossings(waterEdge);
  lakeBorders(waterEdge, banks);
  const edges = waterEdge.build("小飞虹与荷池", material);
  banks.addTo(edges, leaf);
  root.add(edges);
  const cells = new Map<string, Sector>();
  const side = 34;
  function cell(x: number, z: number, build: Sector["build"][number]) {
    const u = Math.floor(x / side),
      v = Math.floor(z / side),
      key = u + "-" + v;
    let c = cells.get(key);
    if (!c) {
      c = { x: (u + 0.5) * side, z: (v + 0.5) * side, build: [] };
      cells.set(key, c);
    }
    c.build.push(build);
  }
  for (const plan of styles) {
    const h = plan.h;
    const central = Math.hypot(h.x + 538, h.z + 1255) < 58;
    cell(h.x, h.z, (work) => building(work, plan, central));
  }
  for (const { x, z, id, size, willow } of groves)
    cell(x, z, (work, leaves) => {
      tree(work, leaves, x, z, id, size, willow, Math.hypot(x + 538, z + 1252) > 34);
      for (let k = 0; k < 7; k++) {
        const a = k * 2.3999 + id;
        shrub(
          leaves,
          [x + Math.cos(a) * 1.41, 0.017, z + Math.sin(a) * 1.41],
          0.66 + 0.69 * sample(k + id),
          k + id,
        );
      }
    });
  for (const { x, z, id: i, size } of rockBeds)
    cell(x, z, (work, leaves) => {
      if (i % 5 === 0) {
        crag(work, x, z, -0.289, 0.54 + size, 0.761 + size, i);
        if (i % 3 === 0) bamboo(work, leaves, x, z, i, 2.4 + size * 1.817);
      }
      for (let k = 0; k < 4; k++) {
        const a = k * 2.3999;
        shrub(
          leaves,
          [x + Math.cos(a) * 0.847, 0.015, z + Math.sin(a) * 0.847],
          0.818 + size * 0.683,
          i + k,
          i % 3 ? 0x63813c : 0x849849,
        );
      }
    });
  for (const [[x, z], [u, v]] of gardenWalls) {
    const d = Math.hypot(u - x, v - z),
      a = Math.atan2(v - z, u - x);
    const n = Math.ceil(d / 16);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        px = x + (u - x) * t,
        pz = z + (v - z) * t;
      cell(px, pz, (work) => {
        work.surface = Lime;
        work.box(px, 1.296, pz, d / n, 0.118 + 2.593, 0.311, 0xefe9d6, a);
        work.surface = Tile;
        work.box(px, 2.756, pz, d / n + 0.014, 0.221, 0.657, 0x3c4646, a);
      });
    }
  }
  gardenEdges(cell);
  lotusBeds(cell);
  registerGarden({ clear, floor });
  let px = 1e4,
    pz = 1e4,
    previous = false;
  function focus(p: Pose, attach: (g: T.Group) => void, aerial: boolean) {
    if (Math.hypot(px - p.x, pz - p.z) < 4 && previous === aerial) return false;
    px = p.x;
    pz = p.z;
    previous = aerial;
    let changed = false;
    for (const [id, c] of cells) {
      const range = Math.hypot(c.x - px, c.z - pz);
      const show = range < (aerial ? 164 : 98) + (c.group?.visible ? 9 : 0);
      if (!c.group && show) {
        const work = new Work(),
          leaves = new Leaves();
        for (const build of c.build) build(work, leaves);
        const g = work.build("园林 " + id, material);
        leaves.addTo(g, leaf);
        root.add(g);
        c.group = g;
        attach(g);
        changed = true;
      }
      if (c.group && c.group.visible !== show) {
        c.group.visible = show;
        changed = true;
      }
    }
    return changed;
  }
  function shadow({ spot, house }: Shade) {
    for (const { h, pillars } of styles) {
      house(h, 0.52);
      for (const [x, z] of pillars) spot(x, z, 0.862, 0.867);
    }
    for (const { x, z, size } of groves) {
      spot(x, z, 5.41 * size, 0.529);
      spot(x, z, 1.36, 0.859);
    }
    for (const { x, z, size } of rockBeds) spot(x, z, size + 1.887, 0.657);
    for (const ring of survey.ponds.flat()) for (const [x, z] of ring) spot(x, z, 2.44, 0.351);
  }
  return { root, survey, focus, shadow };
}
