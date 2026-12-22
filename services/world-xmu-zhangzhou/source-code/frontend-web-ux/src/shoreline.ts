import { type Land, resolution, width, xMin, zMin, Surface } from "./land";

export type Edge = { x: number; z: number; nx: number; nz: number; paved: boolean };
export type Section = { a: Edge; b: Edge };

// March the same half-resolution, linearly sampled wet coverage as terrain.ts.
// The edge cache keeps consecutive stones connected, including on diagonals.
export function shoreline(land: Land) {
  const pitch = 2 * resolution;
  const i0 = Math.floor((-266 - xMin) / pitch);
  const j0 = Math.floor((-486 - zMin) / pitch);
  const columns = Math.ceil((221 + 266) / pitch);
  const rows = Math.ceil((486 - 128) / pitch);
  const wet = new Uint8Array(columns * rows);
  const points = new Map<number, Edge>();
  const sections: Section[] = [];
  const threshold = (0.49 * 255) / 63;
  const water = (k: number) => Number(land.data[k] === Surface.Water);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const k = 2 * ((j + j0) * width + i + i0);
      wet[i + j * columns] = water(k) + water(k + 1) + water(k + width) + water(k + width + 1);
    }
  function cut(k: number, vertical: boolean): Edge {
    const id = k * 2 + Number(vertical);
    const previous = points.get(id);
    if (previous) return previous;
    const behind = wet[k]!,
      ahead = wet[k + (vertical ? columns : 1)]!;
    const t = (threshold - behind) / (ahead - behind);
    const x = xMin + (i0 + (k % columns) + 0.5 + (vertical ? 0 : t)) * pitch;
    const z = zMin + (j0 + Math.floor(k / columns) + 0.5 + (vertical ? t : 0)) * pitch;
    const point = { x, z, nx: 0, nz: 0, paved: false };
    points.set(id, point);
    return point;
  }
  function connect(a: Edge, b: Edge, dx: number, dz: number) {
    const x = b.z - a.z,
      z = a.x - b.x;
    const sign = x * dx + z * dz >= 0 ? 1 : -1;
    for (const p of [a, b]) {
      p.nx += sign * x;
      p.nz += sign * z;
    }
    sections.push(sign > 0 ? { a, b } : { a: b, b: a });
  }
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < columns - 1; i++) {
      const k = i + j * columns;
      const a = wet[k]!,
        b = wet[k + 1]!,
        c = wet[k + columns + 1]!,
        d = wet[k + columns]!;
      const key = Number(a >= 2) + 2 * Number(b >= 2) + 4 * Number(c >= 2) + 8 * Number(d >= 2);
      if (key === 0 || key === 15) continue;
      const dx = b + c - a - d,
        dz = d + c - a - b;
      const q: Edge[] = [];
      if ((key & 1) !== ((key >> 1) & 1)) q.push(cut(k, false));
      if (((key >> 1) & 1) !== ((key >> 2) & 1)) q.push(cut(k + 1, true));
      if (((key >> 2) & 1) !== ((key >> 3) & 1)) q.push(cut(k + columns, false));
      if (((key >> 3) & 1) !== (key & 1)) q.push(cut(k, true));
      if (q.length === 2) connect(q[0]!, q[1]!, dx, dz);
      else if (key === 5) {
        connect(q[0]!, q[3]!, -1, -1);
        connect(q[1]!, q[2]!, 1, 1);
      } else {
        connect(q[0]!, q[1]!, 1, -1);
        connect(q[2]!, q[3]!, -1, 1);
      }
    }
  // Trim each corner on both incident segments. The displacement is
  // bounded by the stone cap width, even on a very short diagonal.
  const near = new Map<Edge, Edge>(),
    far = new Map<Edge, Edge>();
  function inset(a: Edge, b: Edge) {
    const t = Math.min(0.28, 0.27 / Math.hypot(a.x - b.x, a.z - b.z));
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, nx: 0, nz: 0, paved: false };
  }
  const straight = sections.splice(0);
  for (const { a, b } of straight) {
    near.set(a, inset(a, b));
    far.set(b, inset(b, a));
  }
  for (const { a, b } of straight) {
    const first = near.get(a)!,
      last = far.get(b)!;
    connect(first, last, b.z - a.z, a.x - b.x);
    const next = near.get(b);
    if (next) connect(last, next, next.z - last.z, last.x - next.x);
  }
  for (const p of [...near.values(), ...far.values()]) {
    const n = Math.hypot(p.nx, p.nz) || 1;
    p.nx /= n;
    p.nz /= n;
    const s = land.at(p.x - p.nx * 1.05, p.z - p.nz * 1.05);
    p.paved = s === Surface.Plaza || s === Surface.Path || s === Surface.Kerb;
  }
  return sections;
}
