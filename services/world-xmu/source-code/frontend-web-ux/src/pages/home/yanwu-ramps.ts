import type { BridgeDecks } from "./bridge-decks";
import * as T from "three";
import { road, terrainHeight } from "./relief";
import { distanceToSegment, type Pair } from "./geography";

export type SurfacePoint = { x: number; z: number; y: number };
export const viaductHeight = 14.886;

// Ground-to-deck order, including the separate one-way carriageways of
// the two loops. The upper deck crosses both loops after their first 90 m.
// Keep their lower approaches under the girders. The grades are estimates.
const links = {
  fromYanwu: [127162291, 1178645235, 127162378, 127162366],
  toYanwu: [-1178645234, -127162575],
  westbound: [1178645237, 662747831],
  eastbound: [-1178645236, -127162298],
};
export type YanwuRamp = keyof typeof links;
const slips = new Set(Object.values(links).flat().map(Math.abs));
export const yanwuRamp = (id: number) => slips.has(id);

// The viewing platforms are a low pedestrian structure below the
// interchange. In OSM these three footways are layer 1.
export const lookout = (id: number) => id === 488970153 || id === 488970155 || id === 1178645233;
export const deckCenter = (id: number) => (lookout(id) ? 3.8 : id === 300926349 ? 11.2 : 14.2);

export function yanwuOpening(id: number, side: number, x: number) {
  if (side !== 1) return false;
  return (
    (id === 1551188286 && (x < -1660 || (x > -1515 && x < -1360))) ||
    (id === 1551188281 && (x < -1550 || x > -1320))
  );
}

export function yanwuProfile(key: YanwuRamp) {
  const points: Pair[] = [];
  for (const id of links[key]) {
    const segment = road(Math.abs(id));
    points.push(...(id < 0 ? segment.slice().reverse() : segment).slice(points.length ? 1 : 0));
  }
  const path: SurfacePoint[] = [];
  const [x0, z0] = points[0]!;
  const ground = terrainHeight(x0, z0) + 0.006;
  const run = { fromYanwu: 288, toYanwu: 191, westbound: 183, eastbound: 288 }[key];
  // Parabolic vertical curves at the kerb and the merge.
  function height(s: number) {
    const t = Math.min(run, s),
      r = 15;
    const rise =
      t < r ? (t * t) / (2 * r) : run - t < r ? run - r - (run - t) ** 2 / (2 * r) : t - r / 2;
    return ground + ((viaductHeight - ground) * rise) / (run - r);
  }
  let s = 0;
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1]!,
      [u, v] = points[i]!;
    const d = Math.hypot(u - x, v - z);
    const n = Math.ceil(d / 3);
    for (let j = 0; j < n; j++) {
      const a = j / n;
      path.push({ x: x + (u - x) * a, z: z + (v - z) * a, y: height(s + d * a) });
    }
    s += d;
  }
  const [x, z] = points.at(-1)!;
  path.push({ x, z, y: height(s) });
  if (key === "toYanwu" || key === "eastbound") path.reverse();
  return path;
}

// Author the deck, kerbs and route from the same 3D centre line. Existing
// horizontal viaducts remain the high through lanes at both crossings.
export function yanwuApproaches(scene: T.Scene, decks?: BridgeDecks) {
  const xyz: number[] = [],
    rgb: number[] = [],
    indices: number[] = [];
  const colors = ["#4c5661", "#bbbdb9", "#ede5d9", "#ebbc61", "#edece3"].map((c) => new T.Color(c));
  for (const key of Object.keys(links) as YanwuRamp[]) {
    const path = yanwuProfile(key);
    type Vertex = [number, number, number];
    const edges = path.slice(1).map(({ x, z }, i) => {
      const p = path[i]!,
        d = Math.hypot(x - p.x, z - p.z);
      return [(p.z - z) / d, (x - p.x) / d] as const;
    });
    const main = road(key === "fromYanwu" || key === "eastbound" ? 1551188286 : 1551188281);
    // Blend the outer edge out to the width of the through deck only at a
    // shared merge. The two curves also cross under that deck farther back.
    const gap = path.map(({ x, z, y }) =>
      y < viaductHeight - 0.9
        ? Infinity
        : Math.min(...main.slice(1).map((p, i) => distanceToSegment(x, z, main[i]!, p))),
    );
    const edge = 2.37,
      rail = edge - 0.2;
    function vertex(i: number, u: number, dy: number): Vertex {
      const p = path[i]!;
      const [ax, az] = edges[Math.max(0, i - 1)]!,
        [bx, bz] = edges[Math.min(i, edges.length - 1)]!;
      const widening = Math.max(0, 5 - edge - gap[i]!);
      const k = (u + widening * Math.sign(u)) / (1 + ax * bx + az * bz);
      return [p.x + (ax + bx) * k, p.y + dy, p.z + (az + bz) * k];
    }
    let pier = 0;
    for (let i = 1; i < path.length; i++) {
      const { x, z, y } = path[i]!,
        a = path[i - 1]!;
      const d = Math.hypot(x - a.x, z - a.z);
      const strip = (u: number, h: number, v: number, k: number, color: number) => {
        const n = xyz.length / 3,
          { r, g, b } = colors[color]!;
        xyz.push(
          ...vertex(i - 1, u, h),
          ...vertex(i - 1, v, k),
          ...vertex(i, u, h),
          ...vertex(i, v, k),
        );
        for (let j = 0; j < 4; j++) rgb.push(r, g, b);
        indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
      };
      // Crossings use different levels. Along the merge leave a gap in
      // the inner rail so the slip road opens onto the through lane.
      const merge = Math.min(gap[i]!, gap[i - 1]!) < 5 + edge + 0.3;
      const atGrade = y < 5 && y - terrainHeight(x, z) < 0.65;
      // Each of these is one lane. Two full dual carriageways would put
      // the innermost barriers through the opposite return loop.
      decks?.add(
        Math.abs(links[key][0]!),
        "演武大桥 · 演武路匝道",
        vertex(i - 1, -edge, 0),
        vertex(i - 1, edge, 0),
        vertex(i, -edge, 0),
        vertex(i, edge, 0),
        atGrade,
        merge ? 0 : 0.54,
        0.54,
      );
      strip(-edge, 0, edge, 0, 0);
      strip(edge, -1.23, -edge, -1.23, 1);
      for (const sign of [-1, 1]) {
        strip(edge * sign, 0, edge * sign, -1.23, 1);
        if (atGrade || (merge && sign < 0)) continue;
        strip((edge - 0.5) * sign, 0.012, (edge - 0.37) * sign, 0.012, sign < 0 ? 3 : 4);
        strip(rail * sign, 0, rail * sign, 0.69, 1);
        strip(edge * sign, 0, edge * sign, 0.69, 1);
        strip(rail * sign, 0.69, edge * sign, 0.69, 2);
      }
      pier -= d;
      if (pier <= 0 && y > 6.3 && y - terrainHeight(x, z) > 2 && !merge) {
        // Do not put a column of the upper return loop in a lower lane.
        if (key === "fromYanwu" && x > -1491 && z > 135) continue;
        for (let j = 0; j < 10; j++) {
          const v = (k: number, y: number): Vertex => [
            x + Math.sin((k * Math.PI) / 5),
            y,
            z + Math.cos((k * Math.PI) / 5),
          ];
          const n = xyz.length / 3,
            { r, g, b } = colors[1]!;
          xyz.push(...v(j, -0.4), ...v(j + 1, -0.4), ...v(j, y - 1.18), ...v(j + 1, y - 1.18));
          for (let k = 0; k < 4; k++) rgb.push(r, g, b);
          indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
        }
        pier = 32;
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const deck = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  deck.name = "演武路 · 互通匝道";
  deck.receiveShadow = deck.castShadow = true;
  scene.add(deck);
}
