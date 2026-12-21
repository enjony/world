import * as T from "three";
import { distantShapes } from "./detail-shapes";
import { type Campus, post } from "./campus";
import type { GradedPaving } from "./graded-paving";
import { map } from "./geography";
import { terrainHeight } from "./relief";

// Playing dimensions in metres, independent of the surrounding run-off.
const nets = {
  tennis: [10.97, 23.77, 1, 0.91],
  volleyball: [9, 18, 2.38, 1],
  badminton: [6.1, 13.4, 1.54, 0.76],
} as const;
const chalk = "#fffbe9";
const frame = "#21454a";

// Reuse a two-sided wire lattice rather than allocating hundreds of
// boxes per net. Scenery shares the far mesh between all three sports.
function weave(columns: number, rows: number) {
  const positions: number[] = [],
    indices: number[] = [];
  const strip = (x: number, y: number, w: number, h: number) => {
    const i = positions.length / 3;
    positions.push(x, y, 0, x + w, y, 0, x + w, y + h, 0, x, y + h, 0);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  const width = 0.09 / columns,
    height = 0.11 / rows;
  for (let i = 1; i < columns; i++) strip(i / columns - 0.5 - width / 2, -0.5, width, 1);
  for (let i = 0; i < rows; i++) strip(-0.5, i / rows - 0.5, 1, height);
  const n = positions.length / 3;
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute([...positions, ...positions], 3));
  geometry.setIndex([...indices, ...indices.reverse().map((i) => n + i)]);
  geometry.computeVertexNormals();
  return geometry;
}
const cord = weave(72, 8),
  chain = weave(24, 19);
const farCord = weave(18, 4),
  farChain = weave(10, 8);
distantShapes.set(cord, farCord);
distantShapes.set(chain, farChain);

// Model only the fenced runs at the ends. Leave access gaps between
// them. Posts extend to the local terrain rather than a nominal height.
export function ballScreen(
  c: Campus,
  x: number,
  z: number,
  length: number,
  sections: number,
  h = 3.5,
) {
  const size = length / sections;
  for (let k = 0; k <= sections; k++) {
    const u = x - length / 2 + k * size;
    c.support(u, h / 2, z, 0.062, h + 0.06, 0.062, frame, 0, post);
    if (k === sections) break;
    c.add(c.high ? chain : farChain, u + size / 2, h / 2, z, size, h - 0.18, 1, "#264e47");
    for (const y of [0.13, h]) c.box(u + size / 2, y, z, size, 0.082, 0.079, frame);
  }
  c.solid(x, z, length, 0.14, h);
}

export function netCourt(
  c: Campus,
  paint: GradedPaving,
  kind: keyof typeof nets,
  x: number,
  z: number,
  tint: string,
) {
  const [w, d, top, drop] = nets[kind];
  const line = (u: number, v: number, width: number, depth: number) =>
    paint.box(x + u, 0.048, z + v, width, 0.006, depth, chalk);
  const tennis = kind === "tennis";
  const half = w / 2 + (tennis ? 0.915 : kind === "badminton" ? 0 : 0.72);
  paint.box(x, 0.029, z, w, 0.008, d, tint);
  // Set the tape from the centreline. Ground both posts even at the
  // edge of the terrace, where the mesh blends into the path.
  const here = c.project(x, z);
  const saved = c.base;
  c.base = terrainHeight(here.x, here.z);
  for (const s of [-1, 1]) {
    line((s * w) / 2, 0, 0.105, d + 0.102);
    line(0, (s * d) / 2, w, 0.105);
    if (kind === "volleyball") line(0, s * 3, w, 0.1);
    else if (tennis) {
      line(s * 4.115, 0, 0.098, d);
      line(0, s * 6.4, 8.23, 0.105);
      line(0, s * (d / 2 - 0.18), 0.1, 0.36);
    } else {
      line(s * 2.59, 0, 0.086, d);
      line(0, s * 5.94, w, 0.09);
      line(0, s * 1.98, w, 0.09);
      line(0, s * 4.34, 0.088, 4.72);
    }
    c.support(x + s * half, top / 2, z, 0.069, top + 0.14, 0.069, frame, 0, post);
    c.support(x + s * half, 0.09, z, 0.136, 0.2, 0.136, "#d3d5ca", 0, post);
  }
  if (tennis) line(0, 0, 0.11, 12.8);
  else if (kind === "volleyball") line(0, 0, w, 0.105);
  c.add(c.high ? cord : farCord, x, top - drop / 2, z, 2 * half, drop, 1, "#202e3b");
  c.box(x, top, z, 2 * half + 0.09, 0.068, 0.057, chalk);
  c.solid(x, z, 2 * half + 0.14, 0.14, top + 0.09);
  c.base = saved;
}

export function courtLight(c: Campus, x: number, z: number, turn = 0) {
  c.support(x, 4.93, z, 0.108, 9.9, 0.108, "#a2acac", 0, post);
  c.support(x, 0.47, z, 0.197, 0.96, 0.197, frame, 0, post);
  c.box(x, 9.9, z, 1.57, 0.13, 0.19, frame, turn);
  for (const s of [-1, 1]) {
    const u = x + Math.cos(turn) * s * 0.435,
      v = z - Math.sin(turn) * s * 0.435;
    c.box(u, 10.23, v, 0.75, 0.55, 0.17, frame, turn, 0, 0.59);
    c.box(
      u + Math.sin(turn) * 0.083,
      10.17,
      v + Math.cos(turn) * 0.083,
      0.66,
      0.46,
      0.088,
      "#eeeede",
      turn,
      0,
      0.59,
    );
  }
  c.solid(x, z, 0.38, 0.38, 9.9);
}

// The 2019 photo from Sports Teaching shows the eight tennis courts
// south of a narrower volleyball/badminton terrace. North is left in
// the photo. The paths between the banks stay open in both directions.
export function dongyuan(c: Campus, paint: GradedPaving) {
  const [, outline] = map.fields.find(([id]) => id === 152570610)!;
  c.game.areas.push({ name: "东苑球场", en: "Dongyuan Courts", outline, color: "#57a4be" });
  c.place(-407.7, -178, 0.183);
  paint.box(38.48, 0.01, -32.69, 76.91, 0.006, 65.32, "#3479a0");
  paint.box(20, 0.01, -88.76, 39.96, 0.006, 46.82, "#387fa8");
  for (const u of [10, 27.6, 49.4, 67]) {
    for (const v of [-16.5, -49]) {
      paint.box(u, 0.019, v, 17.44, 0.006, 32.28, "#5099b9");
      netCourt(c, paint, "tennis", u, v, "#589478");
    }
  }
  for (const [u, v] of [
    [7, -78.4],
    [19, -78.4],
    [31, -78.4],
    [7, -100.1],
  ] as const)
    netCourt(c, paint, "volleyball", u, v, "#609775");
  for (const u of [16.9, 24.15]) netCourt(c, paint, "badminton", u, -97.5, "#458572");
  for (const u of [18.8, 58.2]) {
    for (const v of [-0.8, -32.7, -64.75]) ballScreen(c, u, v, 30, 6);
  }
  for (const u of [2, 36.8, 74.8]) {
    courtLight(c, u, -1.3, Math.PI);
    courtLight(c, u, -64.2);
  }
  courtLight(c, 34.8, -97, -Math.PI / 2);
  courtLight(c, 1.3, -91, Math.PI / 2);
  // Deliberate shade trees between court pairs, after the broad planting
  // mask has removed all procedurally scattered trunks from the courts.
  const seed = c.seed,
    blocked = c.clearPlanting;
  c.clearPlanting = undefined;
  for (const z of [-8, -19, -27, -39, -48, -58]) {
    c.tree(38.5, z, false, 1.06);
    for (const s of [-1, 1]) {
      c.support(38.5 + s * 0.68, 0.13, z, 0.15, 0.255, 1.51, "#bdb49c");
      c.support(38.5, 0.13, z + s * 0.68, 1.23, 0.255, 0.15, "#bdb49c");
    }
  }
  for (const x of [6, 17, 27, 36]) c.tree(x, -66.9, false, 1.15);
  c.clearPlanting = blocked;
  c.seed = seed;
  for (const z of [-23, -43]) {
    c.box(38.5, 0.48, z, 0.65, 0.14, 2.95, "#bc8152");
    for (const s of [-1, 1]) c.support(38.5, 0.21, z + s * 1.21, 0.61, 0.47, 0.17, frame);
    c.solid(38.5, z, 0.65, 2.95, 0.54);
  }
  c.box(38.5, 1.62, -3.2, 3.4, 0.85, 0.105, frame);
  c.sign("东 苑 球 场", 38.5, 1.62, -3.135, 3.32, 0.74, frame, chalk);
  for (const s of [-1, 1])
    c.support(38.5 + s * 1.41, 0.81, -3.2, 0.078, 1.64, 0.078, frame, 0, post);
  c.solid(38.5, -3.2, 3.4, 0.14, 2.03);
}
