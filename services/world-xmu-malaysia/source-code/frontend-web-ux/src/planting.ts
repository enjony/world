import { arms, islands, mainCrossing } from "./perimeter";
import { hillView, redTower, trailClear } from "./hill";
import { gallery } from "./athletics";
import { diningBays, eastCorner, visitorCourt, visitorBeds } from "./districts";
import { cultivatedBeds, gardenSpace, meetsHostel } from "./beds";
import { initials, borders, nearBank, spacing } from "./letter-garden";

import {
  arc,
  local,
  ground,
  project,
  inverse,
  distance,
  random,
  blocks,
  library,
  nameStone,
  rise,
  type UV,
  type Point,
} from "./survey";
import { drivePalms, inDrive } from "./forecourt";
import {
  ring,
  boulevard,
  campusWays,
  teachingRows,
  track,
  courts,
  activity,
  stand,
  exchange,
  concert,
  hostels,
  towers,
  d6,
  ly3,
  medians,
  parked,
  eastEdge,
  southPalmBed,
  avenueTrees,
} from "./districts";
import { land, shore, shoreDistance, spline, bridge, island } from "./landform";

export type PlantType =
  | "palm"
  | "rain"
  | "bush"
  | "cypress"
  | "flower"
  | "forest"
  | "median"
  | "hedge"
  | "willow"
  | "verge";
export type Plant = Point & {
  y: number;
  type: PlantType;
  size: number;
  width: number;
  tone: number;
  rotation: number;
  parkingShade?: boolean;
};
export type Trunk = Point & { r: number; top: number };

// The same 1/4-scale plan drives planting, collision and restored positions
// on all renderers. Runs alternate between lawn and hardscape, starting green.
export function plantingMask(data: ArrayBuffer) {
  const source = new DataView(data);
  const image = new Uint8Array(1216 * 768);
  let cursor = 0;
  for (let i = 0; i < source.byteLength; i += 2) {
    const next = cursor + source.getUint16(i, true);
    if (i % 4 === 0) image.fill(1, cursor, next);
    cursor = next;
  }
  if (cursor !== image.length) throw Error("Invalid planting plan");
  return image;
}

export function plantSchedule(plan: ArrayBuffer) {
  const plants: Plant[] = [];
  let rand = random(377510);

  // Collision clearance uses ground positions rather than the displaced crown.
  const image = plantingMask(plan);
  const lawn = (p: Point) => {
    const [u, v] = project(p.x, p.z);
    return image[Math.floor(v / 4) * 1216 + Math.floor(u / 4)] === 1;
  };
  const keepClear = [
    ...courts.map((base) => ({ base, width: base.width, d: base.depth })),
    ...blocks,
    { base: library, width: 67, d: 62 },
    { base: bridge, width: 52, d: 8 },
    { base: concert, width: 42, d: 27 },
    { base: activity, width: 100, d: 40 },
    { base: stand, width: 86, d: 14 },
    { base: track, width: 149, d: 74 },
    { base: ly3, width: 44, d: 64 },
    { base: d6, width: 53, d: 49 },
    ...exchange.map((b) => ({ ...b, d: 15 })),
    ...towers.map((b) => ({ ...b, width: 35, d: 35 })),
    ...hostels.map((b) => ({ ...b, width: 50, d: 40 })),
  ];
  // Keep the forecourt clearings independent of player bookmarks. Moving
  // a photo viewpoint must not relocate trees or change the planting seed.
  const approaches = [
    local(activity, 0, 32),
    local(exchange[2]!.front, 0, 17),
    ...towers.map(({ base, id }) => local(base, id === "LY1" ? -18 : 18, 23)),
    ...hostels.map(({ base }) => local(base, 16, 23)),
  ];
  const occupied = new Set<string>();
  function grow(p: Point, type: PlantType, h: number, w: number, tone = 1, check = false) {
    const pitch = inverse(track, p);
    if (Math.abs(pitch.x) < 42 && pitch.z > 30 && pitch.z < 64) return;
    if (parked.some((v) => distance(v, p) < 2.58)) return;
    if (ring.some((r, i) => distance(p, r[0]!) < islands[i]! + 8.1)) return;
    if (
      type !== "flower" &&
      type !== "bush" &&
      approaches.some((v) => distance(p, v) < Math.max(2.26, w * 0.91))
    )
      return;
    if (check) {
      if (
        !lawn(p) ||
        shoreDistance(p.x, p.z) < 1.7 ||
        (Math.abs(p.x) < 13 && p.z > -70 && p.z < 131)
      )
        return;
      // Keep the open paving, planted initials and sight line through LY3 clear.
      const plaza = inverse(ly3, p);
      if (Math.abs(plaza.x) < 46 && plaza.z > 11 && plaza.z < 80) return;
      const key = Math.round(p.x / 3.2) + "," + Math.round(p.z / 3.2);
      if (occupied.has(key)) return;
      const audience = inverse(island, p);
      if (Math.hypot(audience.x, audience.z) < (audience.z < 0 ? 34.25 : 14)) return;
      for (const { base, width, d } of keepClear) {
        const q = inverse(base, p);
        if (Math.abs(q.x) < width / 2 + 2 && Math.abs(q.z) < d / 2 + 2) return;
      }
      occupied.add(key);
    }
    const y = land(p.x, p.z) + (type === "flower" ? 0.206 : 0);
    plants.push({ ...p, y, type, size: h, width: w, tone, rotation: rand() * 6.283 });
  }
  function row(path: Point[], step: number, side: number, fn: (p: Point, i: number) => void) {
    let next = step / 2,
      index = 0;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1]!,
        b = path[i]!,
        len = distance(a, b);
      while (next < len) {
        fn(
          {
            x: a.x + ((b.x - a.x) * next + (b.z - a.z) * side) / len,
            z: a.z + ((b.z - a.z) * next - (b.x - a.x) * side) / len,
          },
          index++,
        );
        next += step;
      }
      next -= len;
    }
  }
  // Preserve both planting draws per station so the rest of the campus
  // (including the trees along the boulevard) keeps its original seed.
  function courtPalm(x: number, d: number, h: number, w: number, variation = 1.14) {
    grow(
      { x, z: arc(x) + d },
      "palm",
      h + rand() * variation,
      w + rand() * 0.42,
      0.87 + rand() * 0.26,
    );
  }
  for (const sign of [-1, 1]) {
    const west = sign < 0;
    for (let i = 0; i < 22; i++) {
      const x = sign * (14.25 + i * 6.64);
      if (Math.abs(Math.abs(x) - 64) < 8 || Math.abs(Math.abs(x) - 116) < 8) continue;
      if (i >= 7) {
        courtPalm(x, 14.9, 4.6, 2.35);
        courtPalm(x, 29.4, 7.01, 3.37);
        continue;
      }
      // The tall palms sit on the lawns by A3. The first three on each
      // side fit between the flagstones and the cross path on the chart.
      // Set the smaller palm back instead of crowding the same row.
      if (i === 0) courtPalm(sign * 24.88, 9.5, 4.6, 2.35);
      else {
        const at = west ? 20.45 + 5.44 * (i - 1) : 20.89 + 6.11 * (i - 1);
        courtPalm(i <= 3 ? sign * at : x, 14.9, 9.56, 3.02);
      }
      // Panorama 6 shows a shorter row above the steps. Root it in the
      // narrow grass strip between the brick edging and the footpath.
      if (west) courtPalm(-12.61 - 6.9 * i, 29.46, 4.43, 2.27, 0.43);
      else courtPalm(13.78 + 6.72 * i, 29.46, 4.89, 2.57, 0.43);
    }
    for (let x = 13; x < 152; x += 2.27) {
      if (Math.abs(x - 64) < 9 || Math.abs(x - 116) < 9) continue;
      grow({ x: sign * x, z: arc(x) + 31.54 }, "bush", 0.44 + rand() * 0.11, 0.57, 0.89);
    }
    for (const { front } of blocks)
      for (const x of [12, 20]) {
        grow(local(front, x * sign, 7.9), "rain", 3.3, 2.04, 0.87);
      }
    for (const x of [29.4, 35.2, 40.8, 46.68])
      grow({ x: sign * x, z: 8.4 }, "palm", 6.17 + rand(), 3.3, 0.99);
    for (const x of [18, 28, 35]) {
      grow({ x: x * sign, z: 95 + rand() * 2.6 }, "rain", 9.7 + rand() * 2.5, 6.08 + rand(), 0.72);
      grow({ x: (x + 6) * sign, z: 108.2 }, "palm", 9.47 + rand(), 3.92, 1.03);
    }
    for (let i = 0; i < 6; i++)
      grow(
        { x: sign * (42 + rand() * 8.9), z: 86 + rand() * 9.4 },
        "palm",
        7.4 + rand() * 5,
        3.5 + rand() * 0.73,
        0.93,
      );
    for (let i = 0; i < 23; i++) {
      const x = sign * (21.5 + i * 5.19);
      grow({ x, z: 121 + Math.cos(x * 0.031) * 1.28 }, "palm", 7.74 + rand(), 3.6);
    }
  }
  for (let i = 0; i < 67; i++) {
    const a = i * 2.4,
      r = 1.68 + rand() * 1.13;
    grow(
      { x: Math.sin(a) * r, z: 93.8 + Math.cos(a) * r },
      "flower",
      0.49 + rand() * 0.32,
      0.53 + rand() * 0.39,
      0.83,
    );
  }
  // Broadleaf groves occupy the outside of the sinuous lake shore walks.
  // The small broadleaf crowns along the bridge landing are visible on
  // the chart. In panorama 223 they break the lower facade, below the eaves.
  const landingCrowns = [
    [7.05, 4.04],
    [8.81, 3.17],
    [7.02, 3.64],
    [5.87, 3.32],
    [4.79, 3.31],
  ] as const;
  row(shore, 5.9, 3.71, (p, i) => {
    // Stations 8–17 are the maintained willow row below the letter garden.
    // Resume the groves at their established seed after the terrace.
    if (i >= 8 && i < 18) return;
    if (i === 18) rand = random(1778947994);
    if (shoreDistance(p.x, p.z) < 0.5) return;
    const [u, v] = project(p.x, p.z);
    if ((Math.abs(v - 1551) < 18 && u > 2500 && u < 2750) || (v < 1302 && u < 2398)) return;
    // Keep the height and spread draws for every following station.
    const height = 6.6 + rand() * 4.82,
      width = 4 + rand() * 2.6;
    const crown = landingCrowns[i - 109];
    grow(
      p,
      !crown && i % 5 === 0 ? "palm" : "rain",
      crown?.[0] ?? height,
      crown?.[1] ?? width,
      0.74 + rand() * 0.26,
      true,
    );
  });
  // Keep the established shoreline, footpaths and grove independent.
  // Changing one bed must not advance the random stream for another row.
  rand = random(1936600296);
  row(shore, 2.17, 2.3, (p, i) => {
    if (i % 8 < 6)
      grow(p, "bush", 1.1 + rand() * 2.34, 1.62 + rand() * 1.6, 0.67 + rand() * 0.3, true);
  });
  rand = random(3945750315);
  for (const [index, way] of [...teachingRows, ...campusWays].entries()) {
    if (index === 14) continue;
    // A fence can change which verge plants fit alongside the courts.
    // Resume adjoining avenues at their established seeds.
    if (index === 16) rand = random(2382129455);
    const path = spline(
      way.map(([u, v]) => ground(u, v)),
      false,
    );
    for (const side of [-3.82, 3.82])
      row(path, 8 + rand() * 6, side, (p, i) => {
        if (i % 5 === 3) return;
        grow(
          p,
          index === 5 ? "palm" : index === 9 || index === 10 ? "cypress" : "rain",
          5.37 + rand() * 5.52,
          index >= 9 ? 1.47 : 3.87 + rand() * 1.8,
          0.71 + rand() * 0.35,
          true,
        );
      });
  }
  const strips: UV[][] = [
    [
      [2110, 1099],
      [2226, 1142],
      [2366, 1179],
    ],
    [
      [1054, 1429],
      [1341, 1424],
      [1881, 1527],
      [2097, 1721],
    ],
    [
      [2114, 2071],
      [2431, 1986],
      [2671, 1910],
    ],
    [
      [2550, 1933],
      [2217, 2091],
      [2371, 2132],
      [2613, 2058],
      [2831, 1988],
    ],
    [
      [2690, 2118],
      [2801, 2017],
      [2880, 2018],
      [3083, 2172],
    ],
    [
      [2268, 2114],
      [2401, 2067],
      [2509, 2032],
      [2631, 2007],
    ],
  ];
  for (const [i, line] of strips.entries()) {
    if (i === 5) rand = random(2956619588);
    row(
      line.map(([u, v]) => ground(u, v)),
      i === 4 ? 5.6 : 4.98,
      0,
      (p) => {
        const height = 6.7 + rand();
        // The eastern cypress row stops on the building side of the
        // palm walk. Its last station would occupy the brick border.
        if (i === 2 && p.x < 150 && p.z - arc(p.x) > 14) return;
        grow(p, i === 4 ? "palm" : "cypress", height, i === 4 ? 2.8 : 1.36, 0.88, true);
      },
    );
  }
  for (const [i, way] of boulevard.entries())
    for (const sign of [-1, 1])
      row(way, 8, sign * 6.4, (p, j) => {
        if (i === 5 && sign === -1 && j === 0) rand = random(459636626);
        if ((i === 1 && Math.abs(p.x) < 135) || i === 2 || (i < 4 && j % 3 === 0) || i >= 7) return;
        grow(
          p,
          i === 4 || i === 6 ? "palm" : "rain",
          6.6 + rand() * 3.8,
          3.8 + rand(),
          0.77 + rand() * 0.3,
          true,
        );
      });
  for (const path of [
    [
      [2257, 2181],
      [2384, 2145],
      [2544, 2077],
      [2679, 2020],
    ],
    [
      [2279, 2240],
      [2365, 2198],
      [2517, 2138],
      [2653, 2080],
    ],
  ] as UV[][]) {
    row(
      spline(
        path.map(([u, v]) => ground(u, v)),
        false,
      ),
      6.25,
      0,
      (p) => {
        if (lawn(p)) grow(p, "cypress", 6.7 + rand(), 2.4, 0.86);
      },
    );
  }
  // Independent seeds keep the rest of the campus stable if a row of
  // parking bays or a palm by the eastern boundary is moved.
  rand = random(2511501963);
  for (const p of avenueTrees) grow(p, "median", 6.5 + rand() * 0.86, 3.31, 1.18);
  rand = random(311047);
  for (const p of medians) {
    if (distance(p, d6) < 33 || hostels.some((b) => distance(b.base, p) < 26)) continue;
    // The short row closest to Ling Yun only has two trees at the turn.
    const q = inverse(eastCorner, p);
    if (q.x < -236 && q.z < 16) continue;
    const height = rand();
    grow(p, "median", 7.32 + height * 1.24, 3.61 + height * 0.46, 1.25);
  }
  for (const line of [
    [
      [3134, 1507],
      [3345, 1599],
    ],
    [
      [3126, 1377],
      [3214, 1327],
    ],
  ] as UV[][])
    row(
      spline(
        line.map(([u, v]) => ground(u, v)),
        false,
      ),
      6.8,
      0,
      (p) => grow(p, "palm", 7.21 + rand(), 3.4, 0.84, true),
    );
  for (const [u, v] of [
    [3361, 1954],
    [3369, 1943],
    [3383, 1933],
    [3398, 1923],
    [3406, 1915],
    [3417, 1912],
  ] as UV[]) {
    grow(ground(u, v), "bush", 3.72 + rand(), 3.25, 0.94);
  }
  for (const q of southPalmBed) grow(q, "palm", 6.87 + rand(), 3.17, 0.87);
  row(eastEdge, 6.48, 4.5, (p) => grow(p, "palm", 8.4 + rand(), 4.12, 0.89));
  row(eastEdge, 6.89, 9.8, (p) => grow(p, "palm", 7.74 + rand(), 3.72, 0.82));
  rand = random(1266692793);
  for (const line of [
    [
      [2970, 1787],
      [3068, 1800],
      [3142, 1830],
      [3232, 1872],
      [3337, 1944],
    ],
    [
      [2952, 1735],
      [3055, 1781],
      [3162, 1822],
      [3306, 1908],
    ],
    [
      [3005, 1762],
      [3115, 1776],
      [3232, 1778],
      [3428, 1840],
    ],
    [
      [3103, 1424],
      [3202, 1431],
      [3331, 1528],
      [3432, 1571],
    ],
    [
      [3188, 1471],
      [3232, 1517],
      [3388, 1598],
    ],
    [
      [2456, 1946],
      [2594, 1962],
      [2694, 2007],
      [2797, 1928],
    ],
    [
      [2508, 1903],
      [2620, 1961],
      [2702, 1986],
    ],
    [
      [1127, 1482],
      [1211, 1462],
      [1328, 1461],
    ],
  ] as UV[][])
    row(
      spline(
        line.map(([u, v]) => ground(u, v)),
        false,
      ),
      5,
      0,
      (p) => {
        if (
          shoreDistance(p.x, p.z) < 0.3 ||
          hostels.some((b) => {
            const q = inverse(b.base, p);
            return (
              (Math.abs(q.x) < 7.64 && Math.abs(q.z) < 23) ||
              (Math.abs(q.z) < 7.1 && q.x > -38 && q.x < 23)
            );
          })
        )
          return;
        grow(p, "rain", 7.8 + rand() * 4.76, 5.8 + rand() * 2.2, 0.73 + rand() * 0.17);
      },
    );
  // Keep the folded corners open to each road, including the outbound
  // arms. Each pair of rows sits between asphalt and brick sidewalk.
  rand = random(1536410925);
  for (const [i, road] of ring.entries()) {
    const r = islands[i]! + 9.48,
      centre = road[0]!;
    const gaps = arms.flatMap((arm) =>
      arm.start === i ? [arm.pointAt(r)] : arm.end === i ? [arm.pointAt(arm.length - r)] : [],
    );
    const count = Math.round((2 * Math.PI * r) / 6.18);
    for (let j = 0; j < count; j++) {
      const a = (2 * Math.PI * (j + 0.42)) / count;
      const base = { x: centre.x + r * Math.sin(a), z: centre.z + r * Math.cos(a) };
      if (gaps.some((q) => distance(base, q) < 11.3)) continue;
      grow(base, "verge", 5.54 + rand() * 0.63, 3.24, 0.91);
    }
  }
  for (const [i, arm] of arms.entries()) {
    rand = random(44003 + i * 301);
    for (const sign of [-1, 1]) {
      let s = arm.from + 2.3 + rand() * 3;
      while (s < arm.to - 1.33) {
        const p = local(arm.pointAt(s), 0, sign * (arm.verge(s, sign).bed + rand() * 0.28 - 0.14));
        const crossing = arm.crossing === undefined ? Infinity : Math.abs(s - arm.crossing);
        // An unplanted length faces the sports courts. A second opening
        // on the far side of the road lines up with the pedestrian crossing.
        const clear =
          (i === 1 && sign < 0 && s > 260 && s < 304) ||
          (i === 0 && sign > 0 && Math.abs(s - mainCrossing - 7.54) < 4.46);
        if (
          !clear &&
          crossing > (sign > 0 ? (i === 1 ? 4.1 : 0) : i === 0 ? 22.24 : 15.31) &&
          lawn(p)
        ) {
          grow(p, "verge", 5.61 + rand() * 1.07, 2.87 + rand() * 0.57, 0.75 + rand() * 0.26);
        }
        s += 4.49 + rand() * 0.55;
        if (rand() < 0.23) s += 2.77;
      }
    }
  }
  // Preserve the established seed of the hostel and sports planting.
  rand = random(2633432306);
  const strips2: UV[][] = [
    [
      [2109, 924],
      [2305, 844],
      [2478, 861],
      [2818, 1018],
      [3257, 1316],
    ],
    [
      [2020, 923],
      [2254, 1091],
      [2485, 1193],
      [2652, 1283],
      [2818, 1409],
      [2922, 1512],
    ],
    [
      [2702, 1117],
      [2933, 1252],
      [3122, 1389],
      [3332, 1405],
    ],
    [
      [3014, 1448],
      [3073, 1539],
      [3110, 1581],
      [3273, 1535],
      [3329, 1481],
    ],
    [
      [2942, 1638],
      [3068, 1667],
      [3160, 1683],
      [3317, 1631],
    ],
    [
      [2864, 1826],
      [2993, 1775],
      [3147, 1815],
      [3290, 1908],
      [3365, 1950],
    ],
    [
      [3002, 1789],
      [3158, 1854],
      [3264, 1912],
    ],
    [
      [2901, 1490],
      [2958, 1646],
      [2954, 1725],
      [2883, 1822],
    ],
    [
      [2121, 1350],
      [2246, 1391],
      [2378, 1462],
      [2484, 1506],
      [2532, 1531],
    ],
    [
      [2263, 1502],
      [2428, 1554],
      [2502, 1565],
    ],
    [
      [2191, 1532],
      [2192, 1631],
      [2220, 1707],
      [2345, 1758],
      [2420, 1841],
      [2523, 1870],
      [2577, 1933],
    ],
    [
      [1141, 1285],
      [1463, 1369],
      [1714, 1408],
      [1964, 1416],
      [2060, 1394],
    ],
    [
      [1401, 1437],
      [1741, 1456],
      [1945, 1496],
      [2061, 1578],
      [2217, 1741],
      [2344, 1848],
    ],
  ];
  for (const [i, line] of strips2.entries()) {
    // The first strip ends in the northern parking lot. A planted
    // verge there must not move the shade trees along the next two walks.
    if (i === 1) rand = random(1673833084);
    if (i === 3) rand = random(2030977641);
    const path = spline(
      line.map(([u, v]) => ground(u, v)),
      false,
    );
    for (const side of [-3, 2.4])
      row(path, 5.16, side, (p) => {
        const height = 6.4 + rand() * 4.68,
          width = 4.06 + rand() * 2.07;
        // The last three trees on the inside of the same approach step down to the grass.
        const end = i === 9 && side > 0 ? distance(p, path[path.length - 1]!) : Infinity;
        grow(
          p,
          "rain",
          end < 14 ? 5.42 + 0.139 * end : height,
          end < 14 ? 3.21 + 0.087 * end : width,
          0.69 + rand() * 0.26,
          true,
        );
      });
    if (i === 6 || i === 5 || i === 4 || i === 3)
      row(path, 5.2, 0, (p) => grow(p, "rain", 9.7 + rand() * 2.3, 5.6, 0.74, true));
  }
  // Three staggered rows around the turns, leaving the stand, benches
  // and the straight sprinting lanes clear.
  rand = random(1976408142);
  const fieldLawn = (x: number, z: number) => {
    const p = local(track, x, z),
      q = inverse(stand, p);
    if (
      (Math.abs(q.x) < 37 && Math.abs(q.z) < 9) ||
      (Math.abs(x) < 60 && Math.abs(z) < 43) ||
      !lawn(p)
    )
      return;
    grow(p, "rain", 4.12 + rand() * 1.6, 2.68 + rand() * 0.45, 0.81, true);
  };
  for (const sign of [-1, 1]) {
    if (sign > 0) rand = random(3254582798);
    for (let j = 0; j < 13; j++) fieldLawn(-43 + j * 7.2, sign * 45.73);
    for (let row = 0; row < 3; row++) {
      const r = 42.98 + row * 7.37;
      const n = Math.floor(r * 0.374);
      for (let j = 1; j < n; j++) {
        const a = ((j + row * 0.28) / n - 0.5) * Math.PI;
        fieldLawn(sign * (39 + r * Math.cos(a)), r * Math.sin(a));
      }
    }
  }
  // The court palms use their own surveyed aisles in cultivatedBeds.
  rand = random(2900948990);
  // A low clipped hedge follows the water, with taller trees on the
  // outer corners. The hardstand in front of the canteen stays unobstructed.
  for (const s of [-1, 1]) {
    for (const z of [29.2, 33.7]) grow(local(ly3, s * 19.45, z), "palm", 7.6, 3.72, 0.93);
    for (let j = 0; j < 7; j++) grow(local(ly3, s * 34.96, 1.4 + 3.74 * j), "rain", 4.2, 1.9, 1.14);
  }
  for (const [i, strip] of (
    [
      [
        [2388, 1262],
        [2476, 1319],
        [2565, 1345],
      ],
      [
        [2099, 1115],
        [2209, 1131],
        [2400, 1201],
      ],
      [
        [2671, 1291],
        [2771, 1376],
        [2852, 1418],
        [2928, 1479],
      ],
      [
        [2582, 1341],
        [2702, 1402],
        [2811, 1497],
      ],
      [
        [2125, 1056],
        [2234, 1102],
        [2384, 1170],
      ],
      [
        [2451, 1013],
        [2537, 1044],
        [2568, 1072],
      ],
      [
        [2702, 1309],
        [2801, 1384],
        [2892, 1449],
      ],
      [
        [2084, 1154],
        [2140, 1102],
        [2192, 1065],
      ],
      [
        [2363, 1155],
        [2306, 1145],
        [2199, 1102],
      ],
    ] as UV[][]
  ).entries()) {
    row(
      spline(
        strip.map(([u, v]) => ground(u, v)),
        false,
      ),
      i === 6 || i === 8 ? 3.08 : 6.6,
      0,
      (p) => {
        if (shoreDistance(p.x, p.z) < 0.37) return;
        grow(
          p,
          i === 0 || i === 2 ? "cypress" : i === 6 || i === 8 ? "bush" : i < 5 ? "palm" : "rain",
          i === 0 ? 5.1 : i === 6 || i === 8 ? 2.91 : 7.6,
          i === 0 || i === 2 ? 1.65 : i === 6 || i === 8 ? 2.63 : i === 5 || i === 7 ? 5.57 : 3.11,
          0.86 + rand() * 0.28,
        );
      },
    );
  }
  // Shade groups between tower pairs, avoiding the entrance aprons.
  for (const [u, v] of [
    [2030, 678],
    [2127, 742],
    [2221, 739],
    [2191, 806],
    [2057, 1013],
    [2115, 1038],
    [2187, 1104],
    [2244, 1120],
    [2262, 1150],
    [2364, 1171],
    [2514, 1036],
    [2490, 1021],
    [2549, 1033],
    [2569, 1044],
    [2817, 1132],
    [3007, 1347],
    [3002, 1387],
    [2923, 1327],
  ] as UV[]) {
    for (let i = 0; i < 9; i++) {
      const p = ground(u + rand() * 61 - 31, v + rand() * 51 - 18);
      if (
        shoreDistance(p.x, p.z) < 1 ||
        keepClear.some(({ base, width, d }) => {
          const q = inverse(base, p);
          return Math.abs(q.x) < width * 0.5 && Math.abs(q.z) < d * 0.5;
        })
      )
        continue;
      grow(p, "rain", 6.7 + rand() * 4.65, 4.3 + rand() * 2.3, 0.68 + rand() * 0.33);
    }
  }
  for (const [u, v] of [
    [2090, 1211],
    [2194, 1095],
    [2526, 1040],
    [2485, 1032],
    [2538, 1017],
    [3018, 1348],
    [2964, 1381],
    [2728, 1491],
    [2725, 1525],
    [2766, 1519],
    [2781, 1487],
    [2015, 1288],
    [1984, 1353],
    [2062, 1278],
    [2185, 1432],
    [2208, 1462],
    [2318, 1474],
    [2044, 1513],
    [2075, 1468],
    [2089, 1558],
  ] as UV[]) {
    for (let i = 0; i < 5; i++)
      grow(
        ground(u + rand() * 47 - 22, v + rand() * 32 - 13),
        "rain",
        8.2 + rand() * 3.3,
        4.5 + rand() * 1.7,
        0.91 + rand() * 0.24,
        true,
      );
  }
  // Cabbage palms face the arcade, with a second lower row at the kerb.
  const west: UV[][] = [
    [
      [765, 1296],
      [911, 1368],
      [1054, 1404],
    ],
    [
      [1027, 1341],
      [1136, 1395],
      [1282, 1423],
      [1340, 1423],
    ],
    [
      [1147, 1519],
      [1154, 1580],
      [1171, 1633],
      [1356, 1651],
    ],
    [
      [943, 1549],
      [982, 1524],
      [1035, 1511],
    ],
    [
      [1020, 1604],
      [1064, 1600],
      [1083, 1652],
    ],
    [
      [1188, 1729],
      [1366, 1868],
      [1481, 1931],
    ],
    [
      [1657, 2078],
      [1830, 2201],
      [2066, 2351],
      [2260, 2469],
      [2438, 2571],
    ],
  ];
  for (const [i, line] of west.entries()) {
    row(
      spline(
        line.map(([u, v]) => ground(u, v)),
        false,
      ),
      i > 4 ? 6 : 7.2,
      0,
      (p) => {
        grow(p, "palm", i === 3 || i === 4 ? 10.2 : 7.1 + rand() * 1.57, 3.58, 0.99, true);
      },
    );
  }
  for (const [u, v] of [
    [989, 1571],
    [945, 1540],
    [1239, 1600],
    [1260, 1617],
    [1316, 1615],
    [1129, 1494],
    [1030, 1448],
    [1081, 1616],
    [1321, 1454],
    [1180, 1425],
    [592, 1301],
    [749, 1301],
  ] as UV[]) {
    grow(ground(u, v), "rain", 5.2 + rand() * 3, 3.72, 0.91, true);
  }
  for (let i = 0; i < 105; i++) {
    const u = 1150 + rand() * 818,
      v = 237 + rand() * 480;
    if (v < 645 - 0.244 * u || (u > 1770 && v < 445)) continue;
    grow(ground(u, v), "rain", 8.7 + rand() * 5.6, 6.25 + rand() * 3, 0.83 + rand() * 0.23, true);
  }
  for (let i = 0; i < 1900; i++) {
    const u = 772 + rand() * 1573,
      v = 410 + rand() * 1032;
    const p = ground(u, v);
    const d = Math.hypot((u - 1591) / 654, (v - 1048) / 468);
    if (u > 1340 && u < 1850 && v > 555 && v < 844) {
      // Keep tall crowns outside the hardstand and its access drive.
      const outside = v + 0.426 * u;
      if (outside > 1255 && outside < 1557 && v - 0.837 * u < -422 && v - 0.837 * u > -820)
        continue;
    }
    if (
      d > 1.02 ||
      v > 1416 ||
      d + rand() * 0.2 > 1.11 ||
      (u > 2067 && v > 917) ||
      (u > 1850 && v > 1270) ||
      (u > 1870 && v > 1141)
    )
      continue;
    grow(p, "forest", 8.7 + rand() * 8.7, 5.47 + rand() * 3.3, 0.54 + rand() * 0.43, true);
  }
  // Planter troughs in the two canteens sit well above the public path.
  // They contribute no trunk colliders on the ground.
  function planter(p: Point, y: number, h: number, width: number) {
    plants.push({
      ...p,
      y,
      type: "bush",
      size: h,
      width,
      tone: 0.66 + rand() * 0.46,
      rotation: rand() * 6.283,
    });
  }
  for (let i = 0; i < 170; i++) {
    const a = (i * Math.PI) / 85;
    planter(local(d6, 28.31 * Math.sin(a), 26.32 * Math.cos(a)), 10.95, 0.36 + rand() * 0.42, 1.14);
    if (i % 2 === 0 && Math.sin(a) > 0.86)
      planter(
        local(d6, 22.15 * Math.sin(a), 16.63 * Math.cos(a)),
        16.36,
        0.48 + rand() * 0.38,
        0.92,
      );
  }
  for (let j = -23; j <= 23; j++) {
    if (Math.abs(j) > 6) planter(local(ly3, j * 0.89, 29.91), 7.09, 0.36 + rand() * 0.24, 0.87);
    planter(local(ly3, j * 0.86, 24.35), 10.43, 0.46 + rand() * 0.48, 0.94);
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 7; i++) {
      planter(
        local(ly3, side * (18.61 + rand() * 1.38), 29.53 + i * 0.675),
        1.82,
        0.83 + rand() * 0.68,
        0.98,
      );
    }
  // Two planted galleries overlook the courts. Independent seeds leave
  // the grove and the established ground plantings undisturbed.
  const previous = rand;
  rand = random(15001);
  for (const y of gallery.levels) {
    for (let x = gallery.from + 0.59; x < gallery.to - 0.31; x += 1.31) {
      planter(
        local(activity, x + rand() * 0.16, gallery.trough),
        y + 0.75,
        0.65 + rand() * 0.54,
        0.79 + rand() * 0.29,
      );
    }
  }
  rand = previous;
  // The eastern drive has a single broken row on its grass verge. The
  // north row turns with the fence, leaving the bevel itself clear.
  const established = plants.filter(gardenSpace).filter((p) => {
    const q = inverse(eastCorner, p);
    if (q.x > -579 && q.x < -270 && q.z > -15 && q.z < 20.9 && p.type !== "median") return false;
    if (p.type !== "palm") return true;
    if (q.x < -236 && q.x > -272 && q.z < 13.72) return false;
    return q.x < -57.5 || q.x > 15.9 || q.z < -16.6 || q.z > 78;
  });
  plants.length = 0;
  cultivatedBeds(grow);
  rand = random(8672);
  for (let i = 0; i < 78; i++) {
    const x = -570.14 + i * 6.55;
    grow(
      local(eastCorner, x, -4.41 + rand() * 0.21),
      "palm",
      7.4 + rand() * 1.31,
      3.58 + rand() * 0.66,
      0.93,
    );
  }
  rand = random(8134);
  for (const i of [0, 2, 3, 4, 5, 6, 7, 8])
    grow(local(eastCorner, -53.49 + i * 6.59, -4.28), "palm", 8.05 + rand(), 3.49, 0.86);
  for (const z of [5.08, 11.36, 17.83, 30.78, 37.21, 45.68, 56.65, 63.06, 69.47]) {
    const x = 10.82 - 0.048 * z - Math.max(0, z - 49) * 0.086;
    grow(local(eastCorner, x, z), "palm", 8.88 + rand() * 0.83, 3.89, 0.85);
  }
  for (const [x, z] of [
    [-12.53, 14.14],
    [-9.94, 18.55],
    [-10.16, 22.3],
    [-6.34, 12.77],
    [-14.61, 16.96],
    [-17.81, 13.89],
  ] as const)
    grow(local(eastCorner, x, z), "bush", 1.53 + rand() * 0.63, 1.49, 0.97);
  for (const [x, z] of [
    [-238.72, 11.25],
    [-239.02, 13.89],
  ] as const)
    grow(local(eastCorner, x, z), "median", 6.91 + rand(), 3.02, 1.04);
  // The palm grove has its own seed. Keep the inclined trail, approach
  // and sightline to the flared gallery clear, including the dense canopy.
  const approach = (p: Point) => {
    if (Math.abs(p.x - redTower.x) > 44 || Math.abs(p.z - redTower.z) > 38) return false;
    const dx = redTower.x - hillView.x,
      dz = redTower.z - hillView.z;
    const u = ((p.x - hillView.x) * dx + (p.z - hillView.z) * dz) / (dx * dx + dz * dz);
    return (
      u > -0.12 &&
      u < 1 &&
      Math.abs((p.x - hillView.x) * dz - (p.z - hillView.z) * dx) / Math.hypot(dx, dz) <
        4.8 + u * 4.6
    );
  };
  // The road verge is interrupted by the entrance apron. Test the whole
  // crown so a bush accepted at its trunk cannot cover the oval name stone.
  const driveway = (p: Plant) => p.z > 114 && p.z < 156 && Math.abs(p.x) < 19.6 + p.width;
  const verge = (p: Plant) => {
    if (p.x > -244 || p.z < -15 || p.z > 120) return false;
    const q = inverse(visitorCourt, p);
    return q.x > -68 && q.x < 49 && q.z > 6.13 && q.z < 37.35;
  };
  const selected = [...established, ...plants].filter(
    (p) =>
      !inDrive(p) &&
      !driveway(p) &&
      !verge(p) &&
      !meetsHostel(p) &&
      !approach(p) &&
      trailClear(p, p.type === "forest" ? 3.75 : 2.48),
  );
  const fronds = random(14709);
  for (const p of drivePalms) {
    selected.push({
      ...p,
      y: land(p.x, p.z),
      type: "palm",
      size: 7.03 + fronds() * 1.93,
      width: 3.12 + fronds() * 0.7,
      rotation: fronds() * 6.28,
      tone: 0.8 + fronds() * 0.17,
    });
  }
  const palms = random(6517);
  for (let i = -9; i <= 9; i++)
    for (let j = -9; j <= 9; j++) {
      const x = redTower.x + 7.01 * i + palms() * 1.65,
        z = redTower.z + 6.91 * j + palms() * 1.45;
      if ((i / 8.8) ** 2 + (j / 9.7) ** 2 > 1 || !trailClear({ x, z }, 3.16) || approach({ x, z }))
        continue;
      if (selected.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 4.1 ** 2)) continue;
      selected.push({
        x,
        z,
        y: land(x, z),
        size: 6.9 + palms() * 3.7,
        width: 3.18 + palms() * 0.97,
        rotation: palms() * 6.28,
        type: "palm",
        tone: 0.75 + palms() * 0.23,
      });
    }
  // Trimmed planting in the western court stays below the window line.
  // Keep the two crossings and the promenade column bases open.
  const clipped = random(7391);
  for (const [x, z, w, d] of visitorBeds) {
    const count = Math.ceil(Math.max(w, d) / 0.71);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count - 0.5;
      const p = local(visitorCourt, x + (w > d ? t * w : 0), z + (w < d ? t * d : 0));
      selected.push({
        ...p,
        y: land(p.x, p.z) - 0.04,
        type: "bush",
        size: 0.34 + clipped() * 0.075,
        width: 0.428,
        tone: 1.21 + clipped() * 0.23,
        rotation: clipped() * 6.28,
      });
    }
  }
  for (const x of [-57.4, -41, -29, -20.4, -12.64, -5.84, 11.1, 18.58, 26.85, 34.23, 41.43]) {
    const p = local(visitorCourt, x, 12.84 + clipped() * 0.65);
    if (selected.some((tree) => tree.size > 3 && distance(p, tree) < 4.14)) continue;
    selected.push({
      ...p,
      y: land(p.x, p.z),
      type: "rain",
      size: 5.84 + clipped() * 1.54,
      width: 3.44,
      tone: 1 + clipped() * 0.27,
      rotation: clipped() * 6.28,
    });
  }
  for (let i = -12; i < 10; i++) {
    const p = local(visitorCourt, i * 5.24, 33.27 + clipped() * 0.63);
    selected.push({
      ...p,
      y: land(p.x, p.z),
      type: "bush",
      size: 2.4 + clipped() * 1.41,
      width: 3.21,
      tone: 0.76 + clipped() * 0.23,
      rotation: clipped() * 6.28,
    });
  }
  // Keep the oval entrance bed independent of the seed sequence used
  // for the forest and the two halls, including on compact displays.
  const bed = random(13137);
  for (let i = 0; i < 50; i++) {
    const t = (i * Math.PI) / 25,
      x = 3.51 * Math.sin(t),
      z = 1.79 * Math.cos(t);
    selected.push({
      x,
      z: nameStone.z + z,
      y: -rise + 0.313,
      type: i % 3 ? "bush" : "flower",
      size: 0.36 + 0.21 * bed(),
      width: 0.48 + 0.27 * bed(),
      tone: 0.86 + 0.23 * bed(),
      rotation: 6.28 * bed(),
    });
  }
  const trim = random(166);
  function gardenPlant(p: Point, type: PlantType, size: number, width: number, tone: number) {
    selected.push({
      ...p,
      type,
      y: land(p.x, p.z),
      size,
      width,
      rotation: trim() * Math.PI * 2,
      tone,
    });
  }
  // Preserve the walking strip behind the initials. The former broad
  // hedge on the bank filled the entire view from a normal eye height.
  for (let i = selected.length - 1; i >= 0; i--) {
    const p = selected[i]!;
    if (p.type !== "bush" && p.type !== "cypress") continue;
    const q = inverse(ly3, p);
    if (q.x > -22 && q.x < 35 && q.z > 78 && q.z < 97) selected.splice(i, 1);
  }
  for (const bed of initials)
    spacing(bed, 0.56, (p) =>
      gardenPlant(p, "hedge", 0.51 + 0.049 * trim(), 0.83, 1.13 + 0.17 * trim()),
    );
  for (const [i, bed] of borders.entries())
    spacing(bed, 0.55, (p) => {
      gardenPlant(p, "hedge", i < 2 ? 0.331 : 0.61, i < 2 ? 0.48 : 0.77, 1.16 + 0.18 * trim());
      if (i >= 2 && trim() > 0.44) gardenPlant(p, "flower", 0.62, 0.54, 1.22);
    });
  for (let i = 0; i < 12; i++) {
    const x = -18.64 + i * 4.55 + trim() * 0.63;
    gardenPlant(
      local(ly3, x, nearBank(x) + 1.07),
      "willow",
      3.75 + trim() * 1.68,
      1.58 + trim() * 0.55,
      0.92 + trim() * 0.13,
    );
  }
  // The shade trees seen in panorama 162 stand behind the outer kerb,
  // leaving the D6 parking spaces and the round drive clear.
  for (const [i, width, offset] of [
    [2, 3.83, 3.65],
    [9, 4.08, 3.65],
    [11, 4.66, 3.65],
    [38, 5.33, 4.16],
    [40, 4.94, 3.83],
    [43, 4.42, 4.75],
    [47, 4.31, 3.77],
    [51, 4.57, 4.1],
  ] as const) {
    const p = local(diningBays[i]!, 0, offset);
    gardenPlant(p, "rain", 8.63 + trim() * 2.42, width, 0.84 + trim() * 0.23);
    // Mature rain trees on the D2 side of the loop spread over the
    // parked cars. Keep the original trunk and collision dimensions.
    if (i === 2 || i === 9) selected.at(-1)!.parkingShade = true;
  }
  // The two shade trees along the covered approach stand on the lawn
  // beyond its outer eave. Preserve the planting sequence around the track.
  for (const tree of selected) {
    if (tree.type !== "rain") continue;
    const q = inverse(stand, tree);
    if (q.x > -57 && q.x < -42 && q.z > -5 && q.z < 1)
      Object.assign(tree, local(stand, q.x, q.z + 5.13));
  }
  const obstacles: Trunk[] = selected
    .filter((p) => (p.type === "hedge" && p.size > 0.45) || (p.size > 3.1 && p.type !== "bush"))
    .map((p) => ({
      x: p.x,
      z: p.z,
      top: p.y + p.size * 0.93,
      r:
        p.type === "hedge"
          ? p.width * 0.77
          : p.type === "palm"
            ? 0.27
            : Math.min(0.47, p.size * 0.026),
    }));
  return { plants: selected, obstacles };
}
