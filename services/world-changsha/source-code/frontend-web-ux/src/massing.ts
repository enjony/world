import * as T from "three";
import type { Block, Street } from "./district-data";
import { buildBridge } from "./bridge";
import { batchBlock } from "./blocks";
import { Grass } from "./finishes";
import { islandLevel, riverLevel, survey, lerp, type Point, type Vec } from "./geography";
import { Batch } from "./mesh";
import {
  bend,
  east,
  end,
  entry,
  gate,
  ground,
  half,
  halls,
  head,
  hip,
  kiosks,
  outer,
  porchPiers,
  riser,
  run,
  side,
  steps,
  terrace,
  west,
  wingEnd,
  wingHalf,
} from "./site";
import { backing, fullSurvey, Sheet } from "./survey-sheet";
import { land, roads, stripRoad, waterMesh } from "./terrain";
import { westApproach } from "./waterfront";

class WhiteSheet extends Sheet {
  override patch(path: Point[], holes: Point[][], y: number, tint: number) {
    if (this.surface === Grass) tint = y === islandLevel ? 0xb2c9ae : 0xc5d5bf;
    if (y === riverLevel) tint = 0x86b8c2;
    super.patch(path, holes, y, tint);
  }
}

export async function whiteModel() {
  const { rows, streets } = await fullSurvey();
  return whitebox(rows, streets);
}

// Keep the walking model's step heights and overhangs without importing
// its joinery, fixtures, individual tiles or textured building modules.
function pavilion(b: Batch, c: number) {
  b.box((west + east) / 2, terrace / 2, 0, east - west, terrace, side * 2, c);
  b.box((hip + east) / 2, terrace / 2, 0, hip - east, terrace, entry * 2, c);
  for (const s of [-1, 1]) {
    b.box((outer + east) / 2, half / 2, (s * (bend + end)) / 2, outer - east, half, end - bend, c);
    for (let i = 0; i < steps * 2; i++) {
      const h = ground + (i + 1) * riser,
        d = (i + 0.5) * run;
      b.box(head(s), h / 2, s * (wingEnd - d), wingHalf * 2, h, run, c);
      if (i >= steps) continue;
      b.box((outer + hip) / 2, h / 2, s * (entry + d), outer - hip, h, run, c);
      b.box(
        (hip + east) / 2,
        (h + half - ground) / 2,
        s * (bend - d),
        hip - east,
        h + half - ground,
        run,
        c,
      );
    }
  }
  const shade = 0xd8d8d4;
  for (let level = 0; level < 3; level++) {
    const top = level === 2,
      y = terrace + level * 6.12;
    const x = 11.71 - 1.411 * level,
      z = 14.46 - 1.493 * level;
    const height = top ? 5.36 : 6;
    b.box(0, y + height / 2, 0, 2 * (8.45 - level * 0.761), height, 2 * (12.31 - level * 1.02), c);
    const outerX = top ? 11.16 : 16.22 - 1.994 * level,
      outerZ = 20.15 - 2.28 * level;
    const innerX = top ? 5.76 : x - 0.111,
      innerZ = top ? 9.15 : z - 0.037;
    const roof = (s: number, t: number) =>
      4.628 +
      (top ? 1.13 : 1.28) * (0.34 * t + 0.66 * t * t) +
      (top ? 1.63 : 1.267) * Math.abs(s) ** 5.38 * (1 - t) ** 1.7;
    for (const [u, v] of porchPiers) {
      const a = (u * x) / 11.71,
        d = (v * z) / 14.46;
      const tx = (outerX - Math.abs(a)) / (outerX - innerX),
        tz = (outerZ - Math.abs(d)) / (outerZ - innerZ);
      const t = Math.min(tx, tz);
      const s = tx < tz ? d / lerp(outerZ, innerZ, t) : a / lerp(outerX, innerX, t);
      b.pole(a, y, d, 0.23, roof(s, t) - 0.09, c, 6);
    }
    if (!top) b.box(0, y + 5.917, 0, innerX * 2 + 0.485, 0.406, innerZ * 2 + 0.61, c);
    for (let face = 0; face < 4; face++) {
      const at = (s: number, t: number, offset = 0): Vec => {
        const w = lerp(outerX, innerX, t),
          d = lerp(outerZ, innerZ, t);
        const h = y + roof(s, t) + offset;
        if (face === 0) return [w * s, h, d];
        if (face === 1) return [w, h, -d * s];
        if (face === 2) return [-w * s, h, -d];
        return [-w, h, d * s];
      };
      for (let i = 0; i < 12; i++) {
        const l = i / 6 - 1,
          r = (i + 1) / 6 - 1;
        for (const t of [0, 0.5]) {
          b.quad(at(l, t), at(r, t), at(r, t + 0.5), at(l, t + 0.5), c);
          b.quad(
            at(l, t + 0.5, -0.25),
            at(r, t + 0.5, -0.25),
            at(r, t, -0.25),
            at(l, t, -0.25),
            shade,
          );
        }
        b.quad(at(l, 0, -0.25), at(r, 0, -0.25), at(r, 0), at(l, 0), shade);
      }
    }
    if (top) {
      const crest = y + 9.241,
        eaves = y + 5.758;
      for (const s of [-1, 1]) {
        const w = innerX * s,
          d = innerZ * s;
        b.quad([w, eaves, d], [w, eaves, -d], [0, crest, -d], [0, crest, d], c);
        b.tri([-w, eaves, d], [w, eaves, d], [0, crest, d], shade);
      }
      b.box(0, crest + 0.22, 0, 0.55, 0.6, 18.6, shade);
    }
  }
}

export function whitebox(rows: Block[], streets: Street[]) {
  const b = new Batch(),
    ground = new WhiteSheet(true),
    c = 0xf4f2ee;
  land(ground, true);
  roads(ground, streets, true);
  stripRoad(ground, westApproach, 20, 0.015, 0xb0b5b3);
  waterMesh(ground);
  for (const row of rows) batchBlock(b, row, c);
  buildBridge(b, true);
  pavilion(b, c);
  for (const path of [survey.southGallery, survey.northGallery]) {
    b.patch(path, [], 4.2, c);
    for (const [x, z] of path.slice(1)) b.pole(x, 0, z, 0.17, 4.2, c, 6);
  }
  for (const { x, z, w, d, a } of kiosks) b.box(x, 1.85, z, w, 3.7, d, c, a);
  for (const { x, z, r, edges, a } of halls) {
    b.pole(x, 3.61, z, r * 1.37, 2.53, c, edges, 0.2, a);
    for (let i = 0; i < edges; i++)
      b.pole(
        x + r * Math.cos(a + (2 * Math.PI * i) / edges),
        0,
        z + r * Math.sin(a + (2 * Math.PI * i) / edges),
        0.18,
        3.66,
        c,
        6,
      );
  }
  for (const x of [-6, -3.4, 3.4, 6])
    b.box(gate.x + x, 2.81, gate.z + x * gate.angle, 0.69, 5.62, 1.32, c, gate.angle);
  b.box(gate.x, 6.52, gate.z, 13.2, 2.38, 1.96, c, gate.angle);
  const model = b.finish("湘江 · 测绘白模");
  const terrain = ground.finish("白模 · 河岸与街道", model.material);
  const edge = backing(true).finish("白模底座", model.material);
  terrain.castShadow = edge.castShadow = false;
  const root = new T.Group();
  root.add(model, terrain, edge);
  return root;
}
