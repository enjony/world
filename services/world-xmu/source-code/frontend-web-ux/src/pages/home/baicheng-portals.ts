import * as T from "three";
import type { Pair } from "./geography";
import { road, terrainHeight } from "./relief";

// Shared OSM nodes 1652660126 and 1652660123 are the western entrances
// of ways 152446095 and 152446097. The cross-section and finishes are
// visual estimates, anchored to the twin bridge decks rather than the
// higher campus road on top. This background feature has no driving layer.
const north = road(152446094),
  south = road(152446096);
const [ax, az] = north[0]!,
  [bx, bz] = south.at(-1)!;
const gap = Math.hypot(bx - ax, bz - az),
  half = gap / 2;
const ux = (bx - ax) / gap,
  uz = (bz - az) / gap;
const originX = (ax + bx) / 2,
  originZ = (az + bz) / 2;
const deck = 14.886;
type Point = [number, number, number];
function world(t: number, y: number, s: number): Point {
  return [originX + t * ux + s * uz, y, originZ + t * uz - s * ux];
}
function bore(t: number, anchor: Pair) {
  const dx = anchor[0] - originX,
    dz = anchor[1] - originZ;
  const run = dx * uz - dz * ux;
  const skew = (dx * ux + dz * uz - t) / run;
  const width = 4.97 * Math.hypot(1, skew);
  return { t, skew, width };
}
const tubes = [bore(-half, north[1]!), bore(half, south.at(-2)!)];
type Bore = (typeof tubes)[number];
function along(b: Bore, u: number, h: number, s: number) {
  return world(b.t + u + s * b.skew, deck + h, s);
}
function height(b: Bore, u: number, s: number) {
  const [x, , z] = along(b, u, 0, s);
  return terrainHeight(x, z) - deck;
}
const start = -20;
const back = 2.85;

// The grass mesh is clipped here without changing the shared terrain
// grid. Match its exposed approach and stop short of the covered portal.
export function approachGround(x: number, z: number, ground: number) {
  if (ground <= deck - 0.085 || x < -230 || x > -190 || z < 145 || z > 185) return ground;
  const dx = x - originX,
    dz = z - originZ;
  const s = dx * uz - dz * ux;
  if (s < start || s > -0.88) return ground;
  const t = dx * ux + dz * uz;
  return tubes.some((b) => Math.abs(t - b.t - s * b.skew) < b.width) ? deck - 0.085 : ground;
}

// Only the rendered turf is cut. Split intersecting triangles at the
// four edges of each approach so neighbouring slopes retain their original
// heights, UVs, shading and tile seams. No global height-grid mutation.
function clipTerrain(g: T.PlaneGeometry) {
  const attrs = ["position", "normal", "uv"].map((name) => {
    const a = g.getAttribute(name);
    return { name, size: a.itemSize, v: Array.from(a.array) };
  });
  const pos = attrs[0]!.v;
  const index = g.index!,
    out: number[] = [];
  const cross = (u: number, v: number, t: number) => {
    if (t <= 1e-7) return u;
    if (t >= 1 - 1e-7) return v;
    const key = pos.length / 3;
    for (const a of attrs)
      for (let k = 0; k < a.size; k++) {
        const x = a.v[a.size * u + k]!,
          y = a.v[a.size * v + k]!;
        a.v.push(x + (y - x) * t);
      }
    return key;
  };
  // Retain the original turf below the viaduct. A hole here would
  // expose the sea when viewed from a low angle beside the abutment.
  const lowered = new Map<number, number>();
  function beneath(i: number) {
    if (pos[3 * i + 1]! <= deck - 0.085) return i;
    if (lowered.has(i)) return lowered.get(i)!;
    const key = pos.length / 3;
    for (const a of attrs) for (let n = 0; n < a.size; n++) a.v.push(a.v[i * a.size + n]!);
    pos[key * 3 + 1] = deck - 0.085;
    lowered.set(i, key);
    return key;
  }
  function remove(poly: number[], b: Bore) {
    const keep: number[][] = [];
    const edges = [
      (s: number) => s - start,
      (s: number) => back - s,
      (_s: number, u: number) => u + b.width,
      (_s: number, u: number) => b.width - u,
    ];
    for (const edge of edges) {
      if (poly.length < 3) break;
      const side = poly.map((i) => {
        const dx = pos[3 * i]! - originX,
          dz = pos[3 * i + 2]! - originZ;
        const s = dx * uz - dz * ux;
        return edge(s, dx * ux + dz * uz - b.t - s * b.skew);
      });
      if (side.every((x) => x >= 0)) continue;
      if (side.every((x) => x <= 0)) {
        keep.push(poly);
        return keep;
      }
      const outside: number[] = [],
        inside: number[] = [];
      for (let i = 0; i < poly.length; i++) {
        const j = (i + 1) % poly.length;
        const a = side[i]!,
          c = side[j]!;
        if (a <= 0) outside.push(poly[i]!);
        if (a >= 0) inside.push(poly[i]!);
        if (a * c < 0) {
          const v = cross(poly[i]!, poly[j]!, a / (a - c));
          outside.push(v);
          inside.push(v);
        }
      }
      if (outside.length >= 3) keep.push(outside);
      poly = inside;
    }
    if (poly.length >= 3) keep.push(poly.map(beneath));
    return keep;
  }
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    const x = pos[a * 3]!,
      z = pos[a * 3 + 2]!;
    if (x < -232 || x > -187 || z < 144 || z > 184) {
      out.push(a, b, c);
      continue;
    }
    let pieces = [[a, b, c]];
    for (const tube of tubes) pieces = pieces.flatMap((p) => remove(p, tube));
    for (const p of pieces)
      for (let j = 2; j < p.length; j++) {
        const l = p[0]!,
          m = p[j - 1]!,
          n = p[j]!;
        const area =
          (pos[3 * m]! - pos[3 * l]!) * (pos[3 * n + 2]! - pos[3 * l + 2]!) -
          (pos[3 * m + 2]! - pos[3 * l + 2]!) * (pos[3 * n]! - pos[3 * l]!);
        if (Math.abs(area) > 1e-6) out.push(l, m, n);
      }
  }
  for (const a of attrs) g.setAttribute(a.name, new T.Float32BufferAttribute(a.v, a.size));
  g.setIndex(out);
}

export function baichengPortals(scene: T.Scene) {
  const tile = scene.children.find((m): m is T.Mesh<T.PlaneGeometry> => {
    if (
      !(
        m instanceof T.Mesh &&
        m.userData.ground &&
        m.geometry instanceof T.PlaneGeometry &&
        m.material.userData.surface === "grass"
      )
    )
      return false;
    const a = m.geometry.getAttribute("position");
    return (
      a.getX(0) <= -224 &&
      a.getX(a.count - 1) >= -191 &&
      a.getZ(0) <= 148 &&
      a.getZ(a.count - 1) >= 180
    );
  });
  if (!tile || scene.userData.recordLot) return;
  clipTerrain(tile.geometry);
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const palette = new Map<string, T.Color>();
  function face(a: Point, b: Point, c: Point, d: Point, tint: string, end = tint) {
    const i = vertices.length / 3;
    vertices.push(...a, ...b, ...c, ...d);
    for (const key of [tint, end]) {
      if (!palette.has(key)) palette.set(key, new T.Color(key));
      const { r, g, b: blue } = palette.get(key)!;
      colors.push(r, g, blue, r, g, blue);
    }
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const slab = "#b5b2a3",
    stone = "#999b91",
    trim = "#e5ded1",
    pale = "#cfcabb",
    dark = "#131d22";
  const depth = 2.7,
    roof = 4.9,
    width = 4.73;
  const wall = (x: number, y: number, d: number) => world(x, deck + y, d);
  const panel = (l: number, r: number, low: number, high: number, d: number, color: string) =>
    face(wall(l, low, d), wall(r, low, d), wall(r, high, d), wall(l, high, d), color);
  const outer = half + 7.47;
  for (const b of tubes) {
    const v = (u: number, y: number, s: number) => along(b, u, y, s);
    const footprint: Pair[] = [];
    for (const [s, u] of [
      [start, -b.width],
      [start, b.width],
      [back, b.width],
      [back, -b.width],
    ] as const) {
      const [x, , z] = v(u, 0, s);
      footprint.push([x, z]);
    }
    (scene.userData.pavedAreas ??= []).push(footprint);
    for (const sign of [-1, 1]) {
      const e = sign * width;
      // Return walls follow the edge of the clipped road, finishing
      // slightly above local grade. The stone rail already sits on the deck.
      const edge = sign * b.width;
      const sill = (s: number) => Math.max(0.31, height(b, edge, s) + 0.18);
      for (let s = start; s < 0; s++) {
        const h = sill(s),
          next = sill(s + 1);
        face(v(edge, -1.5, s), v(edge, -1.5, s + 1), v(edge, next, s + 1), v(edge, h, s), stone);
        face(
          v(edge - 0.12 * sign, h, s),
          v(edge + 0.28 * sign, h, s),
          v(edge + 0.28 * sign, next, s + 1),
          v(edge - 0.12 * sign, next, s + 1),
          pale,
        );
      }
      face(v(e, 0.01, 0), v(e, roof, 0), v(e, roof, depth), v(e, 0.01, depth), "#5b6467", dark);
      face(
        v(e - sign * 0.055, 0.48, 0),
        v(e - sign * 0.055, 0.67, 0),
        v(e - sign * 0.055, 0.67, depth),
        v(e - sign * 0.055, 0.48, depth),
        "#ddc28f",
        "#383c36",
      );
      for (let i = 0; i < 3; i++) {
        const s = 0.25 + i * 0.87;
        face(
          v(e - sign * 0.035, 3.86, s),
          v(e - sign * 0.035, 4.01, s),
          v(e - sign * 0.035, 4.01, s + 0.49),
          v(e - sign * 0.035, 3.86, s + 0.49),
          "#ffe2a3",
        );
      }
    }
    // The common portal face is oblique to both terminal deck normals.
    // Cover the small triangular edge between the asphalt and the opening.
    face(
      v(-width, 0.02, -0.88),
      v(width, 0.02, -0.88),
      v(width, 0.02, 0.01),
      v(-width, 0.02, 0.01),
      "#4c5663",
      "#434d54",
    );
    face(
      v(-width, 0.02, 0.01),
      v(width, 0.02, 0.01),
      v(width, 0.02, depth),
      v(-width, 0.02, depth),
      "#434d54",
      "#13191f",
    );
    face(
      v(-width, roof, 0),
      v(width, roof, 0),
      v(width, roof, depth),
      v(-width, roof, depth),
      "#3c464b",
      "#10191c",
    );
    face(
      v(-width, 0.01, depth),
      v(width, 0.01, depth),
      v(width, roof, depth),
      v(-width, roof, depth),
      "#111c22",
      "#080e11",
    );
    for (const x of [-4.23, 0, 4.23]) {
      face(
        v(x - 0.095, 0.031, x ? -0.88 : 0.24),
        v(x + 0.095, 0.031, x ? -0.88 : 0.24),
        v(x + 0.095, 0.031, depth),
        v(x - 0.095, 0.031, depth),
        x * b.t < 0 ? "#eabb57" : "#eeebd9",
        "#373c3c",
      );
    }
  }
  // One transverse lintel follows the straight headwall in the local aerial
  // reference. Keep the coping low and return into the slope before the road.
  for (const [left, right] of [
    [-outer, -half - width],
    [-half + width, half - width],
    [half + width, outer],
  ] as const) {
    panel(left, right, -1.38, roof, 0, slab);
    panel(left, right, 0.01, 0.46, -0.018, stone);
    for (const t of [left + 0.19, right - 0.19])
      panel(t - 0.12, t + 0.12, 0.46, roof, -0.023, pale);
  }
  panel(-outer, outer, roof, roof + 1.03, 0, slab);
  panel(-outer, outer, roof, roof + 0.14, -0.024, stone);
  panel(-outer, outer, roof + 0.82, roof + 1.07, -0.026, trim);
  const lip = roof + 1.07;
  // The rear of the planted cap ends before the campus perimeter.
  const tail = (t: number) => 4.62 - 0.065 * t;
  const floor = (t: number) => {
    const [x, , z] = wall(t, 0, tail(t));
    return terrainHeight(x, z) - deck - 0.12;
  };
  for (let k = 0; k < 32; k++) {
    const t0 = -outer + (2 * outer * k) / 32,
      t1 = -outer + (2 * outer * (k + 1)) / 32;
    face(
      wall(t0, lip, -0.026),
      wall(t1, lip, -0.026),
      wall(t1, lip, 0.78),
      wall(t0, lip, 0.78),
      pale,
    );
    face(
      wall(t0, lip, 0.78),
      wall(t1, lip, 0.78),
      wall(t1, roof + 0.49, depth + 0.15),
      wall(t0, roof + 0.49, depth + 0.15),
      "#828e5d",
      "#778953",
    );
    face(
      wall(t0, roof + 0.49, depth + 0.15),
      wall(t1, roof + 0.49, depth + 0.15),
      wall(t1, floor(t1), tail(t1)),
      wall(t0, floor(t0), tail(t0)),
      "#778953",
      "#80944d",
    );
  }
  for (const t of [-outer, outer]) {
    const p = (s: number, y: number) => wall(t, y, s);
    for (const [a, ya, c, yc] of [
      [0, lip, 0.78, lip],
      [0.78, lip, depth + 0.15, roof + 0.49],
      [depth + 0.15, roof + 0.49, tail(t), floor(t)],
    ] as const)
      face(p(a, -1.4), p(a, ya), p(c, yc), p(c, -1.4), stone);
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
