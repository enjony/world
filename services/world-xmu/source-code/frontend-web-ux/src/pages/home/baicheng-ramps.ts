import type { BridgeDecks } from "./bridge-decks";
import { yanwuOpening } from "./yanwu-ramps";
import * as T from "three";
import { distanceToSegment, inside, map, type Outline, type Pair } from "./geography";
import { road, terrainHeight } from "./relief";
import { crossesRoad } from "./paving";
import { inGateApproach } from "./gate-clearance";

// The two outer slips meet ground roads 560160679 and 166294755.
// The intermediate OSM ways in the second slip are ordered from the high
// merge to the ground junction, opposite their one-way traffic direction.
export const baichengRamp = (id: number) =>
  id === 127162288 || id === 1551188289 || id === 177433002;

// The main deck's outer rail has to open where the slip branches off.
// The first three spans of 152446096 end at (-510,246.5). The complete
// 41 m span of 1551188283 borders the other merge.
export function openRampRail(id: number, side: number, x: number) {
  return (
    yanwuOpening(id, side, x) ||
    (side === 1 && (id === 1551188283 || (id === 152446096 && x < -510)))
  );
}

type Section = {
  x: number;
  z: number;
  nx: number;
  nz: number;
  s: number;
  h: number;
  inner: number;
  end: number;
};
type Point = [number, number, number];

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

// Constant grade with short, tangent parabolas at the flat viaduct and
// the lower tie-in. All heights are game estimates, not survey levels.
function descent(s: number, span: number) {
  const t = clamp(s / span) * span,
    ease = 12;
  return t < ease
    ? (t * t) / (2 * ease * (span - ease))
    : span - t < ease
      ? 1 - (span - t) ** 2 / (2 * ease * (span - ease))
      : (t - ease / 2) / (span - ease);
}

export function rampSections(south: boolean) {
  const points: Outline = south
    ? road(127162288)
    : [...road(1551188289).slice().reverse(), ...road(177433002).slice(0, -1).reverse()];
  const main = south ? road(152446096) : [...road(152446094), ...road(1551188283).slice(1)];
  const merge = south ? 54 : 43;
  // Carry the north slip over Daxue Road before dropping toward the
  // eastern tie-in. A descent at the fork clips the traffic underneath.
  const gradeStart = south ? merge : 115;
  const side = south ? 1 : -1;
  const lengths = points
    .slice(1)
    .map(([x, z], i) => Math.hypot(x - points[i]![0], z - points[i]![1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  const target = terrainHeight(...points.at(-1)!) - 0.026;
  const sections: Section[] = [];
  let s = 0;
  const segmentNormal = (i: number): Pair => {
    const [x, z] = points[i]!,
      [a, b] = points[i + 1]!;
    return [(z - b) / lengths[i]!, (a - x) / lengths[i]!];
  };
  for (let k = 0; k < lengths.length; k++) {
    const [x0, z0] = points[k]!,
      [x1, z1] = points[k + 1]!;
    const [ax, az] = segmentNormal(k);
    const [bx, bz] = segmentNormal(Math.max(0, k - 1));
    const miter = 1 / (1 + ax * bx + az * bz);
    const count = Math.ceil(lengths[k]! / 2);
    for (let j = 0; j < count + (k === lengths.length - 1 ? 1 : 0); j++) {
      const t = j / count;
      const x = x0 + (x1 - x0) * t,
        z = z0 + (z1 - z0) * t;
      const nx = side * (j ? ax : (ax + bx) * miter),
        nz = side * (j ? az : (az + bz) * miter);
      const along = s + t * lengths[k]!;
      const h = 14.891 + (target - 14.891) * descent(along - gradeStart, total - gradeStart);
      // Only the widening part beyond the main carriageway is surfaced.
      let inner = -4;
      if (along < merge) {
        const distance = Math.min(
          ...main.slice(1).map((b, i) => distanceToSegment(x, z, main[i]!, b)),
        );
        inner = Math.min(3.92, Math.max(-4, 4.62 - distance));
      }
      sections.push({ x, z, nx, nz, s: along, h, inner, end: total - along });
    }
    s += lengths[k]!;
  }
  return sections;
}

export function rampVertex(row: Section, t: number, dy = 0): Point {
  const offset = row.inner + (4 - row.inner) * t;
  const x = row.x + row.nx * offset,
    z = row.z + row.nz * offset;
  const floor = terrainHeight(x, z) - 0.026;
  const follow = smooth(1 - row.end / 22);
  // Hold the crossfall of each receiving lane for a flush last section.
  const target = terrainHeight(row.x, row.z) - 0.026;
  const y = Math.max(floor, row.h + (floor - target) * follow);
  return [x, y + dy, z];
}

export function baichengApproaches(scene: T.Scene, decks?: BridgeDecks) {
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const palette = new Map<string, T.Color>();
  const ground = new T.Color("#696d70");
  const blend = new T.Color();
  function face(a: Point, b: Point, c: Point, d: Point, tint: string, from = 0, to = 0) {
    if (!palette.has(tint)) palette.set(tint, new T.Color(tint));
    const paint = palette.get(tint)!;
    const i = vertices.length / 3;
    vertices.push(...a, ...b, ...c, ...d);
    for (const t of [from, to]) {
      const { r, g, b: blue } = t > 0 ? blend.lerpColors(paint, ground, t) : paint;
      colors.push(r, g, blue, r, g, blue);
    }
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const stone = "#abaea9",
    cap = "#e5e0d3",
    base = "#929793";
  for (const south of [true, false]) {
    const sections = rampSections(south);
    let pier = south ? 64 : 55;
    for (let i = 1; i < sections.length; i++) {
      const a = sections[i - 1]!,
        b = sections[i]!;
      const at = (t: number, y = 0) => rampVertex(a, t, y);
      const bt = (t: number, y = 0) => rampVertex(b, t, y);
      const s = (a.s + b.s) * 0.5;
      const split = s > (south ? 54 : 43);
      decks?.add(
        south ? 127162288 : 1551188289,
        "演武大桥 · 白城匝道",
        at(0),
        at(1),
        bt(0),
        bt(1),
        a.end < 6,
        split ? 0.61 : 0,
        0.61,
      );
      const twoLanes = south || s > 131.3;
      // The receiving surface road lives on the terrain atlas. Match both
      // colour and crossfall gradually as the approach reaches pavement.
      const fadeA = smooth(1 - a.end / 19),
        fadeB = smooth(1 - b.end / 19);
      const tar = "#4b5562";
      const edge = split ? "#edbb61" : tar;
      const paint = twoLanes && split && Math.floor(s / 4) % 2 === 0 ? "#ececde" : tar;
      const white = s > 5 ? "#e8e9dc" : tar;
      const row = [0, 0.049, 0.076, 0.487, 0.513, 0.924, 0.951, 1];
      const bands = [tar, edge, tar, paint, tar, white, tar];
      for (let j = 0; j < bands.length; j++) {
        const x = row[j]!,
          z = row[j + 1]!;
        face(at(x), at(z), bt(z), bt(x), bands[j]!, fadeA, fadeB);
      }
      face(at(0, -1.22), bt(0, -1.22), bt(1, -1.22), at(1, -1.22), base);
      for (const side of [0, 1]) {
        face(at(side), bt(side), bt(side, -1.22), at(side, -1.22), stone);
        if ((!side && !split) || a.end < 6 || s < 5) continue;
        const inset = side ? 1 - 0.034 : 0.034;
        const ha = 0.46 * smooth(a.end / 14),
          hb = 0.46 * smooth(b.end / 14);
        face(at(side), at(side, ha), bt(side, hb), bt(side), stone);
        face(at(inset), bt(inset), bt(inset, hb), at(inset, ha), stone);
        face(at(side, ha), at(inset, ha), bt(inset, hb), bt(side, hb), cap);
      }
      if (s < pier || a.end < 29) continue;
      const floor = terrainHeight(a.x, a.z) - 0.12;
      if (
        a.h - floor < 2.2 ||
        crossesRoad(a.x, a.z, -1, 1.9) ||
        inGateApproach(a, 2) ||
        map.sand.some((r) => inside(r, a.x, a.z)) ||
        map.buildings.some(([, , r]) => inside(r, a.x, a.z))
      )
        continue;
      const post = (angle: number, y: number, r: number): Point => [
        a.x + Math.sin(angle) * r,
        y,
        a.z + Math.cos(angle) * r,
      ];
      for (let j = 0; j < 10; j++) {
        const u = (j * Math.PI) / 5,
          v = ((j + 1) * Math.PI) / 5;
        face(
          post(u, floor, 0.74),
          post(v, floor, 0.74),
          post(v, a.h - 2.06, 0.74),
          post(u, a.h - 2.06, 0.74),
          stone,
        );
        face(
          post(u, a.h - 2.06, 0.74),
          post(v, a.h - 2.06, 0.74),
          post(v, a.h - 1.22, 1.88),
          post(u, a.h - 1.22, 1.88),
          base,
        );
      }
      pier = s + 31;
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const mesh = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  mesh.receiveShadow = mesh.userData.ground = true;
  scene.add(mesh);
  return mesh;
}
