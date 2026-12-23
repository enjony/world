import { downloads } from "./downloads";
import regional from "./assets/sepang-region.bin?url&campus";
import { support } from "./landform";
import type { Point } from "./survey";

export type Lot = [id: string, role: string, height: number, rings: number[][]];
export type Street = [type: string, layer: number, points: number[]];
export type Landmark = [
  code: string,
  x: number,
  z: number,
  xx: number,
  xz: number,
  yx: number,
  yz: number,
  footings: number[][],
];
export type Board = [
  lot: string,
  code: string,
  label: string,
  tone: string,
  x: number,
  z: number,
  frontX: number,
  frontZ: number,
];
export type Region = {
  scale: number;
  landmarks: Landmark[];
  signs: Board[];
  boundary: number[];
  roads: Street[];
  areas: [string, number[][]][];
  blocks: Record<string, number[][][]>;
  buildings: Lot[];
};

export async function expand(data: ArrayBuffer) {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}

// Decimetre pairs on disk. Expand once for drawing, searches and collision.
export async function readPlan(bytes: ArrayBuffer): Promise<Region> {
  const plan: Region = JSON.parse(new TextDecoder().decode(await expand(bytes)));
  if (
    plan.landmarks.length !== 10 ||
    Object.keys(plan.blocks).length !== 16 ||
    !plan.buildings.length ||
    !plan.roads.length
  )
    throw Error("Incomplete Sepang chart");
  function metres(points: number[]) {
    if (points.length % 2 || points.length < 4) throw Error("Invalid Sepang polyline");
    for (let i = 0; i < points.length; i++) points[i] = points[i]! * 0.1;
  }
  metres(plan.boundary);
  plan.roads.forEach(([, , line]) => metres(line));
  plan.buildings.forEach(([, , , p]) => p.forEach(metres));
  plan.areas.forEach(([, p]) => p.forEach(metres));
  Object.values(plan.blocks).forEach((parts) => parts.forEach((p) => p.forEach(metres)));
  plan.landmarks.forEach((l) => l[7].forEach(metres));
  return plan;
}
export function openPlan() {
  return downloads.decode(regional, false, readPlan);
}
export function bounds(row: number[]) {
  let l = Infinity,
    t = Infinity,
    r = -Infinity,
    b = -Infinity;
  for (let i = 0; i < row.length; i += 2) {
    const x = row[i]!,
      z = row[i + 1]!;
    l = Math.min(l, x);
    r = Math.max(r, x);
    t = Math.min(t, z);
    b = Math.max(b, z);
  }
  return { l, t, r, b, x: (l + r) * 0.5, z: (t + b) * 0.5 };
}
export function contains(row: number[], x: number, z: number) {
  let hit = false;
  for (let i = 0, j = row.length - 2; i < row.length; j = i, i += 2) {
    const a = row[i + 1]!,
      b = row[j + 1]!;
    if (a > z !== b > z && x < row[i]! + ((row[j]! - row[i]!) * (z - a)) / (b - a)) hit = !hit;
  }
  return hit;
}

export function nearLine(row: number[], x: number, z: number, radius: number, closed = true) {
  const limit = radius * radius;
  for (let i = closed ? 0 : 2, j = closed ? row.length - 2 : 0; i < row.length; j = i, i += 2) {
    const u = row[j]!,
      v = row[j + 1]!,
      a = row[i]! - u,
      b = row[i + 1]! - v;
    const f = Math.min(1, Math.max(0, ((x - u) * a + (z - v) * b) / (a * a + b * b || 1)));
    if ((x - u - a * f) ** 2 + (z - v - b * f) ** 2 < limit) return true;
  }
  return false;
}

export type Trunk = Point & { h: number; w: number };
type Footing = {
  bounds: ReturnType<typeof bounds>;
  p: number[][];
  base: number;
  top: number;
  water?: boolean;
};
export function boundaries(plan: Region, plants: Trunk[] = []) {
  const cells = new Map<number, Footing[]>();
  const size = 32;
  const index = (x: number, z: number) => Math.floor(x / size) + 128 * Math.floor(z / size);
  function register(p: number[][], top: number, base = -10, water = false) {
    const rect = bounds(p[0]!);
    const item = { bounds: rect, p, top, base, water };
    for (let i = Math.floor((rect.l - 2) / size); i <= Math.floor((rect.r + 2) / size); i++)
      for (let j = Math.floor((rect.t - 2) / size); j <= Math.floor((rect.b + 2) / size); j++) {
        const key = i + j * 128;
        const list = cells.get(key);
        if (list) list.push(item);
        else cells.set(key, [item]);
      }
  }
  const heroes = new Map(plan.landmarks.map((l) => [l[0], l]));
  for (const [, , height, poly] of plan.buildings) {
    if (!Number.isFinite(height) || height <= 0 || !poly[0]) throw Error("Invalid building");
  }
  for (const [, kind, h, poly] of plan.buildings) {
    const hero = heroes.get(kind);
    const { x, z } = bounds(poly[0]!);
    const y = support(x, z);
    if (hero) {
      for (const row of hero[7]) register([row], y + h + 1.3);
      // The retail arcade crosses a through passage at ground level only.
      register(poly, y + h + 4.9, y + (kind === "erl" ? 3.6 : kind === "avenue" ? 3.72 : 2.74));
    } else register(poly, y + h + 1, kind === "roof" ? y + h - 0.32 : -10);
  }
  for (const [kind, p] of plan.areas)
    if (kind === "water") {
      const { x, z } = bounds(p[0]!);
      register(p, support(x, z) + 1, -10, true);
    }
  for (const { x, z, h, w } of plants) {
    const r = Math.min(0.25, w * 0.036);
    register([[x - r, z - r, x + r, z - r, x + r, z + r, x - r, z + r]], support(x, z) + h * 0.54);
  }
  function test(x: number, z: number, feet: number, radius: number, height: number) {
    if (x < -1335 || x > 1175 || z < -1280 || z > 1060) return false;
    const list = cells.get(index(x, z));
    if (!list) return true;
    for (const { bounds: q, p, base, top, water } of list) {
      if (
        feet + height < base ||
        (feet > top && !water) ||
        x < q.l - radius ||
        x > q.r + radius ||
        z < q.t - radius ||
        z > q.b + radius
      )
        continue;
      if (water && feet > support(x, z) + 0.74) continue;
      if (p.some((row) => nearLine(row, x, z, radius))) return false;
      if (contains(p[0]!, x, z) && !p.some((hole, i) => i > 0 && contains(hole, x, z)))
        return false;
    }
    return true;
  }
  return test;
}
