import * as T from "three";
import { gardenEdges } from "./bamboo";
import { buildBridge } from "./bridges";
import { courtyard } from "./courts";
import { blocks, cornerHouses } from "./dongbei-plan";
import { Flags, Glass, Lime, Rock, Wood } from "./finishes";
import { bank, bridges, entryWay, houses, sample, tea, transform, type Lot } from "./geography";
import { lanes, riverTerrace } from "./lanes";
import { Batch, frame, tone } from "./mesh";
import { details } from "./museum";
import { museumShell } from "./museum-shell";
import { base, canalWings, rearWings } from "./city-board";
import { gardenWalls, groves, rockBeds, styles } from "./park-plan";
import { building } from "./pavilions";
import { crag, crossings, lotusBeds, patch } from "./pools";
import { gable } from "./roofs";
import { crownGeometry, Crowns, Section } from "./sandbox-green";
import { shore, quays } from "./sandbox-shore";
import { boat } from "./skiffs";
import { house, teahouse } from "./townhouses";
import { trees, westWillow } from "./walking";

// Trees, roofs and yards are static. Store their normals and linear colors
// compactly once instead of retaining two float triplets per vertex.
function pack(g: T.BufferGeometry) {
  const colors = g.getAttribute("color"),
    normals = g.getAttribute("normal");
  const finish = g.getAttribute("finish");
  const c = new Uint8Array(colors.count * 3),
    n = new Int8Array(normals.count * 3);
  for (let i = 0; i < colors.count; i++) {
    const glass = finish.getX(i) === Glass;
    const k = 3 * i;
    c[k] = Math.round(colors.getX(i) * 255);
    c[k + 1] = Math.round(colors.getY(i) * 255);
    c[k + 2] = Math.round(colors.getZ(i) * 255);
    if (glass) {
      c[k] = Math.max(c[k]!, 9);
      c[k + 1] = Math.max(c[k + 1]!, 19);
      c[k + 2] = Math.max(c[k + 2]!, 22);
    }
    n[k] = Math.round(normals.getX(i) * 127);
    n[k + 1] = Math.round(normals.getY(i) * 127);
    n[k + 2] = Math.round(normals.getZ(i) * 127);
  }
  g.setAttribute("color", new T.BufferAttribute(c, 3, true));
  g.setAttribute("normal", new T.BufferAttribute(n, 3, true));
  g.deleteAttribute("finish");
}

function entrance(b: Section) {
  const [x, z] = entryWay[1]!,
    angle = -0.12;
  gable(b, { x, z, angle, width: 6.36, depth: 2.64, height: 4.22, id: 17372 }, true, "hall");
  const { at, box } = frame(b, x, z, angle);
  for (const s of [-1, 1]) {
    b.surface = Lime;
    box(7.321 * s, 1.53, 0, 10.388, 3.06, 0.52, 0xf0e7d1);
    box(7.321 * s, 3.11, 0, 10.443, 0.281, 0.746, 0x333a3c);
    b.surface = Wood;
    box(0, 3.93, 0.96 * s, 6.279, 0.38, 0.303, 0x47291b);
    for (const side of [-1, 1]) {
      const [px, , pz] = at(2.13 * s, 0, 0.541 * side);
      b.pole(px, 0, pz, 0.175, 4.24, 0x822f20, 8);
      b.lantern(at(s * 2.13, 4.03, side * 1.68));
    }
  }
}

function shops(b: Section, leaves: Crowns) {
  entrance(b);
  for (const h of rearWings()) infill(b, leaves, h);
  for (const block of blocks) {
    b.surface = Flags;
    for (const { corners } of block.pavings) b.quad(...corners, 0xa79f8b);
    for (const { shop, bed } of block.fronts) {
      if (shop) courtyard(b, shop, true);
      if (!bed) continue;
      const { x, z, width, depth, angle, id, size } = bed;
      b.surface = Rock;
      b.box(x, 0.122, z, width, 0.286, depth, 0x978c7e, angle);
      leaves.tree(b.trunks, x, z, id, size, id % 5 === 3);
    }
  }
  for (const h of cornerHouses) {
    courtyard(b, h, true);
    leaves.tree(b.trunks, h.x, -1189, h.id, 1.13);
  }
}

function garden(b: Section, leaves: Crowns) {
  for (const plan of styles) building(b, plan, false);
  for (const [[x, z], [u, v]] of gardenWalls) {
    b.beam([x, 1.296, z], [u, 1.296, v], 0.311, 2.711, 0xefe9d6);
    b.beam([x, 2.756, z], [u, 2.756, v], 0.657, 0.221, 0x3c4646);
  }
  gardenEdges((x, z) => {
    const id = Math.round(41 * x + 67 * z);
    if (x < -550 && z > -1190) return; // museum court
    leaves.tree(b.trunks, x, z, id, 1.69 + sample(id) * 0.67, false, 0, true);
  });
  for (const { x, z, id, size, willow } of groves)
    leaves.tree(b.trunks, x, z, id, size * 1.14, willow);
  for (const { x, z, id, size } of rockBeds) {
    if (id % 5 === 0) crag(b, x, z, -0.289, 0.54 + size, 0.761 + size, id);
    leaves.bush(x, z, 1.08 + size, id % 3 ? 0x678746 : 0x829846);
  }
}

function infill(b: Section, leaves: Crowns, h: Lot) {
  const { x, z, width, depth, angle, id } = h;

  courtyard(b, h, false);
  const { at } = frame(b, x, z, angle);
  const w = width / 2 + 0.86,
    d = depth / 2 + 1.45,
    y = 0.008 + sample(id + 6) * 0.012;
  b.surface = Flags;
  b.quad(
    at(-w, y, d),
    at(w, y, d),
    at(w, y, -d),
    at(-w, y, -d),
    tone(0xbeb59e, 0.82 + 0.22 * sample(id + 1)),
  );
  if (sample(id + 64) < 0.471) {
    const [a, c] = transform(x, z, angle, width * 0.38, depth / 2 + 1.959);
    leaves.tree(b.trunks, a, c, id, 0.79 + sample(id + 35) * 0.66, false, 0, true);
  }
}

const moorings = [-1030, -730, -534, -399, -304, -222, -158, -94, 36, 127, 188, 285];

function canal(b: Section, leaves: Crowns, row: number) {
  const lo = row * 64,
    hi = lo + 128;
  const within = (z: number) => z >= lo && z < hi;
  for (const h of canalWings(row)) infill(b, leaves, h);
  for (const h of houses) {
    if (!within(h.z)) continue;
    if (Math.abs(h.z + 206) < 9 || Math.abs(h.z + 232) < 4) house(b, h, false);
    else
      courtyard(
        b,
        h,
        bridges.some((q) => Math.abs(q.z - h.z) < 19),
      );
  }
  // Keep the same branch origins as the walking scene without generating
  // hundreds of sub-pixel twigs for each lane tree.
  for (let z = lo; z < Math.min(hi, 352); z += 32)
    lanes(b, leaves, z, false, (_batch, _leaves, x, v, id, size, willow, _low, lean) =>
      leaves.tree(b.trunks, x, v, id, size, willow, lean),
    );
  if (within(tea.z)) teahouse(b);
  if (within(-232)) riverTerrace(b, leaves);
  for (const z of moorings) if (within(z)) boat(b, z, z === -222 ? 0.72 : -0.64, z % 3 === 0);
  for (const bridge of bridges) if (!bridge.roof && within(bridge.z)) buildBridge(b, bridge);
  b.surface = Rock;
  quays(b, Math.max(-1150, lo), Math.min(370, hi));
  for (const [i, { x, z }] of trees.entries()) {
    if (within(z))
      leaves.tree(
        b.trunks,
        x,
        z,
        i + 131,
        0.86 + (i % 7) * 0.055,
        i % 3 !== 1,
        x < bank(z).center ? 0.81 : -0.81,
      );
  }
  const { x, z, id, size, lean } = westWillow;
  if (within(z)) leaves.tree(b.trunks, x, z, id, size, true, lean);
}

export async function sandboxModel(): Promise<{ root: T.Group; vegetation: T.Group }> {
  const root = new T.Group(),
    vegetation = new T.Group();
  root.name = "苏州古城";
  vegetation.name = "林木与荷花";
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const crown = crownGeometry();
  const green = new T.MeshLambertMaterial({ vertexColors: true });
  root.add(vegetation);
  base(root, material);
  function add(batch: Batch, name: string, parent = root) {
    if (!batch.count) return;
    const m = batch.finish(name, material);
    pack(m.geometry);
    parent.add(m);
  }
  async function sector(name: string, make: (b: Section, leaves: Crowns) => void) {
    // Keep the page responsive during CPU construction on mobile Safari.
    if (typeof window !== "undefined") await new Promise<void>((resolve) => setTimeout(resolve, 0));
    const b = new Section(),
      leaves = new Crowns();
    make(b, leaves);
    b.surface = Wood;
    for (const {
      part,
      p: [x, y, z],
      color,
      size,
    } of b.mounts) {
      if (part === "silk") b.pole(x, y, z, 0.26 * size, 0.6 * size, color, 8);
      if (part === "foot") b.pole(x, y, z, 0.231 * size, 0.277 * size, color, 8, 0.184 * size);
    }
    add(b, name);
    add(b.trunks, "树干", vegetation);
    vegetation.add(leaves.mesh(crown, green));
  }
  await sector("苏州博物馆", (b, leaves) => {
    museumShell(b, true);
    details(b, leaves);
  });
  await sector("东北街", shops);
  await sector("拙政园", garden);
  await sector("小飞虹与荷池", (b, leaves) => {
    buildBridge(b, bridges.find((q) => q.roof)!);
    crossings(b);
    shore(b, leaves);
    const lotus = new Section();
    let id = 0;
    lotusBeds((x, z) => patch(lotus, x, z, id++, false));
    add(lotus, "荷叶", vegetation);
  });
  for (let row = -18; row < 6; row += 2)
    await sector("平江路 " + row, (b, leaves) => canal(b, leaves, row));
  return { root, vegetation };
}
