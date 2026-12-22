import { crossings, deckHeight } from "./crossings";
import { islands, lamps, seats } from "./site-plan";
import { beds } from "./beds";
import { sportsColliders } from "./sports-sites";
import { inside, Land, Surface } from "./land";
import {
  arcadeBays,
  stairTower,
  colonnades,
  gateZ,
  monumentZ,
  pool,
  poolDeck,
  local,
  toLocal,
  wings,
  type Point,
  type Wing,
} from "./survey";
import type { Plant } from "./plantings";

const bucket = 24;
const radius = 0.36;
type Solid = {
  x: number;
  z: number;
  rx: number;
  rz: number;
  low: number;
  high: number;
  cos: number;
  sin: number;
  roof?: Wing;
};
function key(x: number, z: number) {
  return Math.floor(x / bucket) + Math.floor(z / bucket) * 512;
}
function covers(b: Solid, x: number, z: number, body = radius) {
  const dx = x - b.x,
    dz = z - b.z;
  return (
    Math.abs(b.cos * dx - b.sin * dz) < b.rx + body &&
    Math.abs(b.sin * dx + b.cos * dz) < b.rz + body
  );
}
export function roofLevel(w: Wing, x: number, z: number) {
  const at = toLocal(w, { x, z });
  const u = Math.abs(at.x),
    v = Math.abs(at.z);
  if (w.kind === "tower") return w.h + w.rise + 0.155;
  if (!w.rise) return w.h + (w.kind === "utility" ? 1.54 : 0.19);
  if (w.kind === "library" || w.kind === "rear" || w.kind === "entry") {
    // Upper envelopes of the stepped roofs, which have no walkable deck.
    return w.h + w.rise + (w.kind === "library" ? 2.3 : 1.2);
  }
  const ratio = Math.min(1, (0.5 - v / (w.d + 1.8)) / 0.487, (0.5 - u / (w.w + 1.35)) / 0.17);
  return w.h + 0.27 + w.rise * Math.max(0, ratio);
}

export class Navigation {
  private cells = new Map<number, Solid[]>();
  constructor(
    readonly land: Land,
    trees: readonly Plant[] = [],
  ) {
    const add = (
      x: number,
      z: number,
      w: number,
      d: number,
      high: number,
      low = 0,
      yaw = 0,
      roof?: Wing,
    ) => {
      const item = {
        x,
        z,
        rx: w / 2,
        rz: d / 2,
        high,
        low,
        cos: Math.cos(yaw),
        sin: Math.sin(yaw),
        roof,
      };
      const reach = Math.hypot(w, d) / 2 + 1;
      for (let i = Math.floor((x - reach) / bucket); i <= Math.floor((x + reach) / bucket); i++)
        for (let j = Math.floor((z - reach) / bucket); j <= Math.floor((z + reach) / bucket); j++) {
          const k = i + j * 512,
            group = this.cells.get(k);
          if (!group) this.cells.set(k, [item]);
          else group.push(item);
        }
    };
    sportsColliders(add);
    for (const p of crossings) {
      const span = p.length / p.bays;
      for (let i = 0; i < p.bays; i++) {
        const x = (i + 0.5 - p.bays / 2) * span;
        const high = deckHeight(p, x) + 1.18;
        for (const side of [-1, 1]) {
          const at = local(p, x, side * (p.width / 2 - 0.16));
          add(at.x, at.z, span + 0.12, 0.236, high, 0, p.yaw);
        }
      }
    }
    for (const p of islands) add(p.x, p.z, p.w + 0.055, p.d + 0.055, p.h + 0.61, 0, p.yaw);
    for (const p of seats) add(p.x, p.z, 1.9, 0.68, 0.91, 0, p.yaw);
    for (const p of lamps) add(p.x, p.z, 0.315, 0.315, 4.51);
    for (const bed of beds) add(bed.x, bed.z, bed.w + 0.14, bed.d + 0.14, bed.h + 0.35);
    for (const wing of wings) {
      const tower = stairTower(wing);
      if (tower) add(tower.x, tower.z, tower.w + 1, tower.d + 1, tower.h + 1.6, 0, tower.yaw);
      if (wing.id === "music") {
        add(wing.x, wing.z, wing.w + 1.1, 22.8, 15.53, 0, wing.yaw);
        continue;
      }
      if (wing.kind === "dining" || wing.id === "south-hall-1" || wing.id === "activity-3")
        continue;
      if (wing.id === "north-dining-1") {
        for (const [x, z, w, d, h] of [
          [-20, -2.5, 36, 32, 21.4],
          [12, 3.5, 33, 31.4, 21.4],
          [28, 0.4, 15, 25, 21.4],
          [37, -1, 12, 15, 22.8],
          [41, -1.6, 6.7, 7.7, 7.75],
        ] as const) {
          const p = local(wing, x, z);
          add(p.x, p.z, w, d, h, 0, wing.yaw);
        }
        continue;
      }
      if (wing.kind === "teaching" && wing.id.startsWith("main-")) {
        const q = local(wing, -wing.w / 2 + 3.92, 0);
        add(q.x, q.z, 11.1, 13.23, wing.h + 5.2, 0, wing.yaw);
      }
      if (wing.kind === "rear") add(wing.x, wing.z - 10.03, 65.2, 1.36, 18.2);
      if (wing.kind === "gym") {
        add(wing.x, wing.z, wing.w + 10, wing.d + 7, 18.58, 0, wing.yaw);
        add(wing.x, wing.z, wing.w + 7.5, wing.d + 11.95, 18.58, 13.3, wing.yaw);
        continue;
      }
      add(
        wing.x,
        wing.z,
        wing.w + 0.64,
        wing.d + 0.58,
        wing.h + wing.rise + 2.4,
        0,
        wing.yaw,
        wing,
      );
    }
    function fan(x: number, z: number, r0: number, r1: number, a: number, b: number, h: number) {
      for (let i = 0; i < 32; i++) {
        const phi = a + ((b - a) * (i + 0.5)) / 32;
        add(
          x + ((r0 + r1) / 2) * Math.sin(phi),
          z + ((r0 + r1) / 2) * Math.cos(phi),
          (r1 * (b - a)) / 32 + 0.1,
          r1 - r0 + 0.1,
          h,
          0,
          phi,
        );
      }
    }
    fan(-516, -15, 0, 21.46, 0, Math.PI * 2, 18.2);
    fan(-516, -15, 23, 35.65, -2.41, -0.88, 9.4);
    add(-513.86, 12.41, 5.9, 5.9, 13.66);
    fan(620, -447, 14.55, 25.8, -2.94, -0.2, 15.6);
    fan(621.7, -448.04, 0, 13.4, 0, Math.PI * 2, 14.3);
    add(625, -448, 44, 43, 17, 14.5);
    add(633.7, -427, 6.14, 5.97, 28.68);
    add(642.8, -469, 6.14, 5.97, 28.68);
    for (const s of [-1, 1]) {
      add(s * 11.68, gateZ, 8.7, 9.35, 3.9);
      add(s * 11.68, gateZ, 11, 11, 14.91, 9.6);
      for (const t of [-1, 1])
        for (const k of [-1, 1]) add(s * 11.68 + t * 2.38, gateZ + k * 2.61, 1.6, 1.6, 10.5);
      add(s * 37, gateZ, 42, 1.05, 3.68);
      add(s * 6.74, 151.32, 3.14, 1.29, 1.9);
      add(s * 5.22, 151.22, 0.59, 0.25, 5.33);
      for (const q of [0, 1]) add(s * (12.26 + q * 6.6), 154.45, 2.42, 1.61, 0.76);
      for (let i = 0; i < 10; i++) add(s * 32.3, 45 + i * 8.7, 0.87, 0.87, 4.05);
      for (let i = 0; i < 4; i++) add(s * (16 + i * 4.75), 18.32, 3.48, 6.57, 4.68);
      add(s * 36, 8.31, 5.11, 14.21, 2.9);
      for (const [x, w, d] of [
        [6.95, 7.9, 2.6],
        [19.06, 6.37, 1.8],
        [27.3, 7.8, 1.3],
      ] as const)
        add(s * x, d / 2, w, d, 36);
    }
    add(0, 0.42, 7.1, 0.84, 10.2);
    add(0, 2.35, 7.23, 4.86, 7.66, 7.17);
    add(0, -46, 38, 18, 16.85, 13);
    add(-8.29, 154.54, 1, 1, 3.66);
    add(-1.6, 71, 1.4, 1.4, 20);
    add(0, monumentZ, 2.45, 2.45, 6.6);
    add(0, monumentZ, 4, 4, 0.48);
    for (const [a, end, z] of colonnades) {
      const w = end - a;
      add((a + end) * 0.5, z, w, 5, 5.18, 2.52);
      for (const x of [a, end]) add(x, z, 0.46, 3.63, 3.29);
      for (const bay of arcadeBays(a, end))
        for (const s of [-1, 1]) {
          add(bay.x, z + s * 1.86, 0.53, 0.53, 3.6);
          if (bay.closed) {
            add(bay.center, z + s * 1.86, bay.pitch, 0.44, 0.97);
            add(bay.center, z + s * 1.86, 0.26, 0.26, 3.1);
          }
        }
    }
    for (const tree of trees)
      if (tree.height >= 3.3 && tree.species !== "topiary") {
        const span = Math.min(0.66, 0.043 * tree.height);
        add(tree.x, tree.z, span, span, tree.y + tree.height * 0.72, tree.y);
      }
  }
  // A floor is valid if the whole body can stand there. Water, voids,
  // non-walkable eaves and the gap between roof and ground have no support.
  support(x: number, z: number, feet = 0, fromAir = false) {
    if (this.land.at(x, z) === Surface.Outside) return null;
    const obstacles = this.cells.get(key(x, z));
    let floor = this.land.elevation(x, z);
    let onRoof = false;
    if (feet > 4 && obstacles) {
      for (const b of obstacles) {
        if (!b.roof || !covers(b, x, z, -0.75)) continue;
        const w = b.roof;
        if (w.kind === "library" || w.kind === "rear" || w.kind === "entry" || w.kind === "utility")
          continue;
        const top = roofLevel(w, x, z);
        if (top <= feet + 0.44 && top > floor) {
          onRoof = true;
          floor = top;
        }
      }
    }
    if (
      !onRoof &&
      (this.land.water(x, z) || (inside(x, z, pool, 0.74) && !inside(x, z, poolDeck, -0.32)))
    )
      return null;
    if (!fromAir && (floor > feet + 0.41 || feet > floor + 0.71)) return null;
    if (obstacles)
      for (const b of obstacles) {
        if (b.low > floor + 1.92 || !covers(b, x, z)) continue;
        if (b.roof && onRoof && roofLevel(b.roof, x, z) <= floor + 0.06) continue;
        if (b.high > floor + 0.04) return null;
      }
    return floor;
  }
  canFly(x: number, z: number, feet: number) {
    if (this.land.at(x, z) === Surface.Outside || this.land.elevation(x, z) > feet + 0.01)
      return false;
    const obstacles = this.cells.get(key(x, z));
    if (obstacles)
      for (const b of obstacles) {
        if (b.low > feet + 2 || feet > b.high + 0.5 || !covers(b, x, z, 0.58)) continue;
        if ((b.roof ? roofLevel(b.roof, x, z) : b.high) > feet + 0.04) return false;
      }
    return true;
  }
  // Follow the line of sight using the same oriented walls, bridge rails,
  // vaulted passages and terrain as the walker. The camera can look over water.
  cameraClear(x: number, y: number, z: number) {
    const pad = 0.21;
    if (y < this.land.elevation(x, z) + pad) return false;
    const group = this.cells.get(key(x, z));
    if (group)
      for (const b of group) {
        if (y < b.low - pad || y > b.high + pad || !covers(b, x, z, pad)) continue;
        if (!b.roof || y < roofLevel(b.roof, x, z) + pad) return false;
      }
    return true;
  }
  nearest(p: Point, range = 30) {
    for (let r = 0; r <= range; r += 0.75)
      for (let i = 0, n = Math.max(1, Math.ceil(7 * r)); i < n; i++) {
        const x = p.x + Math.sin((2 * Math.PI * i) / n) * r,
          z = p.z + Math.cos((2 * Math.PI * i) / n) * r;
        const y = this.support(x, z, this.land.elevation(x, z));
        if (y !== null) return { x, y, z };
      }
    return null;
  }
}
