import * as T from "three";
import { ringOf, batchBlock } from "./blocks";
import type { Block } from "./district-data";
import { type Point, type Vec, sample, lerp } from "./geography";
import { registerShop } from "./market-plan";
import { markets } from "./markets";
import { Batch, distance, tone } from "./mesh";
import { skyline } from "./skyline";
import { southHall } from "./south-hall";
import { type Work } from "./workshop";

const walls = [0xead9be, 0xddc9b8, 0xd7c4ad, 0xe8e0cd, 0xe2c7a4, 0xc3b6a6, 0xbca899];
const ceramics = [0x606971, 0x757677, 0x606568, 0x89695b, 0x955c43, 0x726f6a];
const pick = (tints: number[], id: number) => tints[Math.floor(sample(id) * tints.length)]!;

// The walk uses the same tint on vertical faces and flat tops. Give the
// roofs their own stone or ceramic finish for the much higher camera.
class Parcels extends Batch {
  roof = 0;
  override patch(path: Point[], holes: Point[][], y: number) {
    const wall = this.surface;
    this.surface = 0;
    super.patch(path, holes, y, this.roof);
    this.surface = wall;
  }
}

// A hipped roof fits inside the surveyed height of a simple low house.
// Irregular courtyards and shop fronts retain their measured wall outlines.
function house(b: Parcels, row: Block) {
  const [id, h, source, flat] = row;
  const path = ringOf(flat);
  const shop = registerShop(path, h);
  const glass = h > 42;
  const wall = shop ? 0xc2b09e : glass ? 0x8aa7ae : pick(walls, id);
  b.roof = shop ? 0x50555b : glass ? 0x879ca2 : tone(wall, 0.65 + sample(16 + id) * 0.26);
  b.surface = shop ? 1 : glass ? 11 : 10;
  const low = !shop && source !== "tag" && h <= 11 && path.length === 4;
  if (low && distance(path[0]!, path[1]!) < distance(path[1]!, path[2]!)) path.push(path.shift()!);
  const span = low ? distance(path[0]!, path[3]!) : 0;
  const hip =
    low &&
    span > 3 &&
    span < 17 &&
    sample(id + 104) < 0.69 &&
    path.every((p, i) => {
      const q = path[(i + 1) % 4]!,
        r = path[(i + 2) % 4]!;
      return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]) > 0;
    });
  const y = hip ? h - Math.min(1.6, span * 0.15) : h;
  batchBlock(b, [id, y, source, flat], wall, tone(wall, 0.55));
  if (!hip) return;
  const e = (i: number): Vec => [path[i]![0], y, path[i]![1]];
  function ridge(t: number): Vec {
    const along = (i: 0 | 2) => (lerp(e(0)[i], e(1)[i], t) + lerp(e(3)[i], e(2)[i], t)) / 2;
    return [along(0), h, along(2)];
  }
  const a = ridge(0.14),
    c = ridge(0.86);
  const roof = pick(ceramics, id + 392),
    edge = tone(roof, 0.73);
  b.surface = 0;
  b.quad(e(1), e(0), a, c, roof, edge);
  b.quad(e(3), e(2), c, a, roof, edge);
  b.tri(e(0), e(3), a, edge);
  b.tri(e(2), e(1), c, edge);
}

export function buildings(rows: Block[], material: T.Material) {
  const group = new T.Group();
  group.name = "长沙街区";
  const bins = new Map<number, Parcels>();
  for (const row of rows) {
    const [id, h, , p] = row;
    if (id === 1548347941) {
      group.add(southHall(row).build("江阁南厢", material));
      continue;
    }
    if (h > 140) continue; // skyline() owns all eight surveyed towers, including IFS.
    const key = Math.floor(p[0]! / 520) * 10 + Math.floor(p[1]! / 570);
    if (!bins.has(key)) bins.set(key, new Parcels());
    house(bins.get(key)!, row);
  }
  for (const [key, bin] of bins) group.add(bin.finish("街坊 " + key, material));
  const high = skyline(material);
  high.castShadow = true;
  group.add(high);
  return group;
}

// Each walking batch reaches 144 m. Split the overlap in Taiping's long
// central straight so its paving and shop fronts are drawn exactly once.
function marketWindow(work: Work, name: string, material: T.Material, side: number) {
  const group = work.build(name, material);
  const body = group.children[0] as T.Mesh;
  if (side) {
    const geo = body.geometry,
      pos = geo.getAttribute("position"),
      idx = geo.getIndex()!;
    const keep: number[] = [];
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i),
        b = idx.getX(i + 1),
        c = idx.getX(i + 2);
      const z = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
      if (z < -944 === side < 0) keep.push(a, b, c);
    }
    geo.setIndex(keep);
  }
  return group;
}
export function oldStreets(material: T.Material) {
  const district = new T.Group();
  district.name = "天心老街";
  district.add(
    marketWindow(markets({ x: 316, z: -1058 }), "太平老街北口", material, -1),
    marketWindow(markets({ x: 306, z: -831 }), "太平老街南口", material, 1),
    marketWindow(markets({ x: 176, z: -635 }), "坡子街", material, 0),
  );
  return district;
}
