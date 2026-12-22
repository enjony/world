import * as T from "three";
import { bank, bridges, houses, tea, type Pose, type Vec } from "./geography";
import { Work } from "./workshop";
import { house, teahouse } from "./townhouses";
import { massHouse } from "./terrain";
import { trees, westWillow, planterPoints } from "./walking";
import { Leaves, shrub, tree } from "./foliage";
import { buildBridge, curb } from "./bridges";
import { lanes, riverTerrace } from "./lanes";
import { boat } from "./skiffs";
import { Wood } from "./finishes";

export function street(material: T.Material, leaf: T.Material) {
  const root = new T.Group();
  root.name = "平江历史街区";
  const span = 32;
  const cells = new Map<string, T.Group>();
  function cell(i: number, lod: number) {
    const key = i + "-" + lod;
    let group = cells.get(key);
    if (group) return group;
    const b = new Work(),
      leaves = new Leaves();
    const start = i * span,
      end = start + span;
    const here = (z: number) => z >= start && z < end;
    for (const h of houses) {
      if (!here(h.z)) continue;
      if (lod === 0) massHouse(b, h);
      else house(b, h, lod === 2);
      if (lod === 2)
        planterPoints(h).forEach(([x, z], i) =>
          potted(b, leaves, [x, 0.02, z], h.id + (i ? 1 : -1)),
        );
    }
    if (here(tea.z)) teahouse(b);
    if (here(-232)) riverTerrace(b, leaves);
    lanes(b, leaves, start, lod === 2);
    for (const z of [-1030, -730, -534, -399, -304, -222, -158, -94, 36, 127, 188, 285])
      if (here(z)) boat(b, z, z === -222 ? 0.72 : -0.64, z % 3 === 0);
    if (here(westWillow.z)) {
      const { x, z, id, size, lean } = westWillow;
      tree(b, leaves, x, z, id, size, false, false, lean);
    }
    for (const bridge of bridges) if (!bridge.roof && here(bridge.z)) buildBridge(b, bridge);
    curb(b, Math.max(-1150, start), Math.min(370, end));
    trees.forEach(({ x, z }, j) => {
      if (!here(z)) return;
      const side = x < bank(z).center ? -1 : 1;
      tree(b, leaves, x, z, j + 131, 0.86 + (j % 7) * 0.055, j % 3 !== 1, lod !== 2, -0.81 * side);
      if (lod > 0) shrub(leaves, [x, 0.033, z], 0.47, j + 66);
    });
    group = b.build("河岸 " + key, material);
    leaves.addTo(group, leaf);
    cells.set(key, group);
    return group;
  }
  const active = new Map<number, T.Group>();
  let last = -10000,
    previousX = 1e4;
  function focus(p: Pose, place: (g: T.Group) => void, initial = false) {
    if (Math.abs(p.z - last) < 4 && Math.abs(p.x - previousX) < 4 && !initial) return false;
    last = p.z;
    previousX = p.x;
    let change = false;
    const wanted = new Map<number, number>();
    // Near and far rings move with the player. A larger leave radius keeps
    // trim stable at transitions when a player hesitates on a cell boundary.
    if (p.x > -323)
      for (let j = -5; j <= 5; j++) {
        const i = Math.floor(p.z / span) + j;
        if (i < -36 || i > 10) continue;
        const d = Math.abs(p.z - (i + 0.5) * span);
        const prev = active.get(i);
        const detail = d < (prev && cells.get(i + "-2") === prev ? 56 : 47);
        wanted.set(i, detail ? 2 : d < 83 ? 1 : 0);
      }
    for (const [i, g] of active)
      if (!wanted.has(i)) {
        root.remove(g);
        active.delete(i);
        change = true;
      }
    for (const [i, lod] of wanted) {
      if (active.has(i) && cells.get(i + "-" + lod) === active.get(i)) continue;
      const g = cell(i, lod);
      const old = active.get(i);
      if (old) root.remove(old);
      root.add(g);
      active.set(i, g);
      place(g);
      change = true;
    }
    if (cells.size > 22)
      for (const [key, g] of cells) {
        if (g.parent) continue;
        root.remove(g);
        g.traverse((o) => {
          if (o instanceof T.InstancedMesh) o.dispose();
          else if (o instanceof T.Mesh) o.geometry.dispose();
        });
        cells.delete(key);
        if (cells.size <= 16) break;
      }
    return change;
  }
  return { root, focus };
}

function potted(b: Work, leaves: Leaves, p: Vec, id: number) {
  const [x, y, z] = p;
  b.surface = Wood;
  b.pole(x, y, z, 0.134, 0.29, 0x724931, 9, 0.234);
  b.pole(x, y + 0.25, z, 0.238, 0.068, 0x986345, 9, 0.238);
  b.pole(x, y + 0.318, z, 0.196, 0.008, 0x35271d, 9);
  shrub(leaves, [x, y + 0.318, z], 0.54, id);
}
