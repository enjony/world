import { terrainHeight } from "./relief";
import type { Campus } from "./campus";

// Levels identify overlapping rooms, never a trusted altitude. Zero is outside.
// A flight belongs to its lower floor up to the far edge of the last tread.
export type Floor = 0 | 1 | 2 | 3;
interface Rect {
  oval?: boolean;
  x: number;
  z: number;
  c: number;
  s: number;
  half: number;
  depth: number;
}
interface Deck extends Rect {
  // A turn between floors has no floor number of its own.
  platform?: boolean;
  // College stairs flare towards the square, with a deeper top course.
  profile?: { first: number; flare: number };
  // Optional distances from the top landing for irregular tread depths.
  nosings?: readonly number[];
  floor: Floor;
  top: number;
  run: number;
  rise: number;
  count: number;
}
interface Barrier extends Rect {
  low: number;
  high: number;
}
export interface Support {
  floor: Floor;
  y: number;
  deck: Deck;
}
const cell = (x: number) => Math.floor(x / 8);
const key = (x: number, z: number) => x * 8192 + z;
const at = <T>(grid: Map<number, T[]>, x: number, z: number) => grid.get(key(cell(x), cell(z)));

function index<T extends Rect>(grid: Map<number, T[]>, item: T) {
  const { x, z, c, s, half, depth } = item;
  const w = Math.abs(c) * half + Math.abs(s) * depth + 1.2;
  const d = Math.abs(s) * half + Math.abs(c) * depth + 1.2;
  for (let u = cell(x - w); u <= cell(x + w); u++)
    for (let v = cell(z - d); v <= cell(z + d); v++) {
      const id = key(u, v);
      const list = grid.get(id);
      if (list) list.push(item);
      else grid.set(id, [item]);
    }
}
function rect(c: Campus, u: number, v: number, width: number, length: number): Rect {
  return {
    ...c.project(u, v),
    c: Math.cos(c.axis),
    s: Math.sin(c.axis),
    half: width / 2,
    depth: length / 2,
  };
}
function covers(p: Rect, x: number, z: number, r: number) {
  const dx = x - p.x,
    dz = z - p.z;
  const u = dx * p.c - dz * p.s,
    v = dx * p.s + dz * p.c;
  if (p.oval) return (u / (p.half + r)) ** 2 + (v / (p.depth + r)) ** 2 <= 1;
  return Math.abs(u) <= p.half + r && Math.abs(v) <= p.depth + r;
}
function height(p: Deck, x: number, z: number) {
  if (!p.count) return p.floor ? p.top : Math.max(p.top, terrainHeight(x, z));
  const v = (x - p.x) * p.s + (z - p.z) * p.c + p.depth - 1e-7;
  let step = 0;
  if (p.nosings) {
    // Share the actual mesh edges. Prefer the higher support at a joint.
    while (step < p.count - 1 && v > p.nosings[step]!) step++;
  } else {
    step = Math.floor((v - (p.profile?.first ?? p.run)) / p.run) + 1;
  }
  if (p.profile) {
    // Each underlying plinth extends back to the wall. The exposed strip
    // along a splayed side is one or more courses lower than the centre.
    const u = Math.abs((x - p.x) * p.c - (z - p.z) * p.s);
    step = Math.max(step, p.count - 1 - Math.floor((p.half - u + 1e-7) / p.profile.flare));
  }
  const y = p.top - p.rise * Math.max(0, Math.min(p.count - 1, step));
  return p.floor === 0 ? Math.max(y, terrainHeight(x, z)) : y;
}

// Built with each district. No global registrations survive a reload or failed
// district assembly. Use the same local frame and top planes as the draw calls.
export class WalkSurfaces {
  // Counter staff and their collision volumes move with the district.
  // Do not register them as walkers on the outdoor route network.
  readonly attendants: { x: number; z: number; y: number; angle: number; cashier: boolean }[] = [];
  // Public interiors have a slower walking pace than open galleries. Index each
  // room on its own floor so its directions also work when restoring a save.
  // Keep them separate from an explicit route chosen on the map.
  private readonly rooms = new Map<
    number,
    (Rect & { y: number; hint: string; code?: string; openAir?: boolean })[]
  >();
  room(
    c: Campus,
    l: number,
    r: number,
    back: number,
    front: number,
    y: number,
    hint: string,
    options: { code?: string; openAir?: boolean } = {},
  ) {
    index(this.rooms, {
      ...rect(c, (l + r) / 2, (back + front) / 2, r - l, front - back),
      y: c.base! + y,
      hint,
      ...options,
    });
  }
  roomAt(x: number, z: number, y: number) {
    return at(this.rooms, x, z)?.find((p) => Math.abs(y - p.y) < 0.05 && covers(p, x, z, 0));
  }
  private readonly decks = new Map<number, Deck[]>();
  private readonly barriers = new Map<number, Barrier[]>();

  landing(
    c: Campus,
    u: number,
    v: number,
    width: number,
    length: number,
    top: number,
    floor: Floor = 0,
    platform = false,
  ) {
    index(this.decks, {
      ...rect(c, u, v, width, length),
      top,
      floor,
      platform,
      count: 0,
      run: 0,
      rise: 0,
    });
  }
  oval(c: Campus, u: number, v: number, rx: number, rz: number, top: number) {
    index(this.decks, {
      ...rect(c, u, v, rx * 2, rz * 2),
      oval: true,
      top,
      floor: 0,
      count: 0,
      run: 0,
      rise: 0,
    });
  }
  flight(
    c: Campus,
    u: number,
    front: number,
    width: number,
    run: number,
    count: number,
    top: number,
    rise: number,
    floor: Floor = 0,
    profile?: Deck["profile"],
    nosings?: readonly number[],
  ) {
    const length = nosings?.at(-1) ?? run * (count - 1) + (profile?.first ?? run);
    const span = width + 2 * (profile?.flare ?? 0) * (count - 1);
    index(this.decks, {
      ...rect(c, u, front - length / 2, span, length),
      top,
      floor,
      run,
      count,
      rise,
      profile,
      nosings,
    });
  }
  wall(c: Campus, u: number, v: number, width: number, length: number, low: number, high: number) {
    index(this.barriers, { ...rect(c, u, v, width, length), low, high });
  }
  nearby(x: number, z: number) {
    return !!(at(this.decks, x, z) || at(this.barriers, x, z));
  }
  blocked(x: number, z: number, low: number, high: number, r: number) {
    const rows = at(this.barriers, x, z);
    if (!rows) return false;
    for (const row of rows)
      if (row.high > low && row.low < high && covers(row, x, z, r)) return true;
    return false;
  }
  camera(x: number, z: number, y: number) {
    if (this.blocked(x, z, y - 0.16, y + 0.16, 0.14)) return true;
    const decks = at(this.decks, x, z);
    if (decks)
      for (const p of decks) {
        if (!covers(p, x, z, 0.1)) continue;
        const h = height(p, x, z);
        if (y < h + 0.22 && (p.floor === 0 || y > h - 0.5)) return true;
      }
    return false;
  }
  // At a seam take the higher nosing on the same storey. Only a connection
  // within one riser can lead to a different storey, even on a diagonal.
  sample(x: number, z: number, floor: Floor = 0, from?: number): Support | undefined {
    const list = at(this.decks, x, z);
    if (!list) return;
    let found: Support | undefined;
    for (const p of list) {
      if (from === undefined && (floor > 1 ? p.floor !== floor : p.floor > 1)) continue;
      if (!covers(p, x, z, 1e-6)) continue;
      const y = height(p, x, z);
      if (from !== undefined && Math.abs(y - from) > 0.245) continue;
      if (!found || y > found.y || (y === found.y && p.floor > found.floor))
        found = { floor: p.floor, y, deck: p };
    }
    return found;
  }
}

export function walks(c: Campus) {
  return (c.game.walks ??= new WalkSurfaces());
}
