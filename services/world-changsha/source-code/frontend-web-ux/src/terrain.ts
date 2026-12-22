import { eastWalk, greenway as islandWalk } from "./waterfront";
export { eastWalk } from "./waterfront";
import { Batch, distance } from "./mesh";
import { bank, islandLevel, riverLevel, survey, type Point } from "./geography";
import { Flags, Grass, Rock } from "./finishes";
import { west } from "./site";
import { roadbed, paintedRuns, markings, lighting } from "./crossings";
import type { Street } from "./district-data";

// Only the projecting stone terrace occupies the water west of the bank.
export const quay = (z: number) =>
  Math.abs(z) <= 17.96 ? Math.min(west - 0.25, bank(z)) : bank(z);
export const shore: Point[] = [
  ...survey.shore.filter((p) => p[1] < -17.96),
  [bank(-17.96), -17.96],
  [quay(-17.96), -17.96],
  [quay(17.96), 17.96],
  [bank(17.96), 17.96],
  ...survey.shore.filter((p) => p[1] > 17.96),
];
const east: Point[] = [...shore, [3150, 616], [3150, -4426]];
const westBank: Point[] = [...survey.west, [-3500, -2540], [-3500, 592]];
// Extend the two shores past the visible horizon before closing the water.
const channel: Point[] = [...shore, [-134, 2840], [-1610, 2840], ...survey.west, [-774, -3250]];
export function waterMesh(b: Batch) {
  b.surface = 0;
  b.patch(channel, [survey.island], riverLevel, 0x719398);
}
export function stripRoad(
  b: Batch,
  line: Point[],
  width: number,
  y: number,
  tint: number,
  offset = 0,
) {
  let previous: Point[] | undefined;
  for (let i = 0; i < line.length; i++) {
    const [x, z] = line[i]!,
      a = line[Math.max(0, i - 1)]!,
      c = line[Math.min(i + 1, line.length - 1)]!;
    const d = distance(a, c) || 1;
    const row: Point[] = [-1, 1].map((dir) => [
      x + ((a[1] - c[1]) * (offset + dir * width * 0.5)) / d,
      z + ((c[0] - a[0]) * (offset + dir * width * 0.5)) / d,
    ]);
    if (previous) {
      const [p, q] = previous as [Point, Point],
        [u, v] = row as [Point, Point];
      b.quad([p[0], y, p[1]], [q[0], y, q[1]], [v[0], y, v[1]], [u[0], y, u[1]], tint);
    }
    previous = row;
  }
}
export function roads(b: Batch, streets: Street[], white = false) {
  b.surface = 0;
  for (const [id, w, line] of streets) {
    // Main street beds and pedestrian surfaces are drawn independently.
    if (
      [
        survey.ids.avenue,
        survey.ids.pozi,
        survey.ids.taiping,
        survey.ids.xihu,
        survey.ids.jiefang,
        survey.ids.wuyi,
      ].includes(id)
    )
      continue;
    stripRoad(b, line, w, 0.009, white ? 0xbbbdbd : 0x878484);
  }
}
export const mainStreets: [Point[], number][] = [
  [survey.avenue, 19.5],
  [survey.xihu, 12],
  [survey.jiefang, 14.2],
  [survey.wuyi, 24],
];
export const alleyWidths: [Point[], number][] = [
  [survey.pozi, 10.4],
  [survey.taiping, 7.8],
];

export { islandWalk };
export function land(b: Batch, white = false) {
  b.surface = Flags;
  b.patch(east, [], 0, white ? 0xd3d3cd : 0xb6aea1);
  b.surface = Grass;
  b.patch(survey.island, [], islandLevel, white ? 0xc6c9c1 : 0x778c42);
  b.patch(westBank, [], 0, white ? 0xd4d4ce : 0x818f5f);
  for (const [rim, y] of [
    [shore, 0],
    [survey.island, islandLevel],
    [survey.west, 0],
  ] as const) {
    b.surface = Rock;
    for (let j = 1; j < rim.length; j++) {
      const [x, z] = rim[j - 1]!,
        [u, v] = rim[j]!;
      b.quad(
        [x, riverLevel - 0.64, z],
        [u, riverLevel - 0.64, v],
        [u, y, v],
        [x, y, z],
        white ? 0xd6d5cd : 0x928877,
        white ? 0xc4c4c4 : 0x494a41,
      );
    }
  }
  b.surface = Grass;
  const front: Point[] = [
    ...shore.filter((p) => p[1] > -1600),
    ...survey.avenue
      .slice()
      .reverse()
      .map(([x, z]): Point => [x - 10.4, z]),
    [26, -1296],
    [47, -1474],
  ];
  b.patch(front, [], 0.006, white ? 0xcccdc8 : 0x809044);
  b.surface = Flags;
  stripRoad(b, eastWalk, 6, 0.02, white ? 0xacb1b1 : 0xc4b7a4);
  stripRoad(b, islandWalk, 6, islandLevel + 0.016, white ? 0xabadad : 0xc4b092);
  b.surface = 0;
  for (const [path, width] of mainStreets) {
    stripRoad(b, roadbed(path), width, 0.017, white ? 0xafb2b2 : 0x696869);
    if (!white)
      for (const run of paintedRuns(path))
        for (const dir of [-1, 1]) {
          stripRoad(b, run, 0.16, 0.031, 0xf3e8c8, dir * (width / 2 - 0.35));
          stripRoad(b, run, 0.15, 0.033, 0xe9ac47, dir * 0.206);
          if (path === survey.avenue)
            stripRoad(b, run, 0.265, 0.038, 0xbcb6a6, dir * (width / 2 + 0.095));
        }
  }
  if (!white) {
    markings(b);
    lighting(b);
  }
  b.surface = Flags;
  for (const [path, width] of alleyWidths)
    stripRoad(b, path, width, 0.039, white ? 0xbcbfbe : 0xd4caba);
}

export function baseMeshes(material: import("three").Material) {
  const ground = new Batch(),
    water = new Batch();
  land(ground);
  waterMesh(water);
  const landMesh = ground.finish("湘江两岸", material);
  landMesh.castShadow = false;
  const waterSurface = water.finish("湘江", material);
  waterSurface.castShadow = false;
  return { landMesh, waterSurface };
}
