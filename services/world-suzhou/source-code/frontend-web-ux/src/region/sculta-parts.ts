import type { Landmark } from "./landmark";
import type { Vec } from "../geography";
import type { Batch } from "../mesh";
import { Glass } from "../finishes";

type Mesh = { p: number[]; i: number[]; c: number };
export type Kit = Record<string, Mesh>;
export type Decorate = (b: Batch) => void;
export function fitted(site: Landmark, parts?: Kit, decorate?: Decorate): Landmark {
  return {
    ...site,
    detailed: true,
    draw(b, detail) {
      site.draw(b, detail, detail ? parts : undefined);
      if (detail) decorate?.(b);
    },
  };
}
export type Position = (u: number, y: number, v: number) => Vec;
/** Baked, validated Sculta solids. World transforms and units were checked on
 * the workstation. No CAD engine, GLB parser or material library in a visit. */
export function addSolids(
  b: Batch,
  at: Position,
  parts: Kit,
  glazing?: (name: string) => boolean,
  paint?: (key: string, u: number, h: number, v: number, color: number) => number,
) {
  const surface = b.surface;
  for (const [name, { p, i, c }] of Object.entries(parts)) {
    const vertices: Vec[] = [];
    for (let j = 0; j < p.length; j += 3)
      vertices.push(at(p[j]! / 1000, p[j + 1]! / 1000, p[j + 2]! / 1000));
    b.surface = glazing?.(name) ? Glass : 0;
    const colors =
      paint &&
      vertices.map((_, j) =>
        paint(name, p[j * 3]! / 1000, p[j * 3 + 1]! / 1000, p[j * 3 + 2]! / 1000, c),
      );
    for (let t = 0; t < i.length; t += 3) {
      const a = i[t]!,
        e = i[t + 1]!,
        f = i[t + 2]!;
      b.tri(
        vertices[a]!,
        vertices[e]!,
        vertices[f]!,
        colors?.[a] ?? c,
        colors?.[e] ?? c,
        colors?.[f] ?? c,
      );
    }
  }
  b.surface = surface;
}
