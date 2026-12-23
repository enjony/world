import { spline } from "./landform";
import { stairZ, upper } from "./survey";

function walk(width: number, ...stations: [number, number][]) {
  return {
    width,
    path: spline(
      stations.map(([x, z]) => ({ x, z })),
      false,
    ),
  };
}

// Campus chart at z19, with aerial 0 for the lawns hidden by tree crowns.
// The four passages between the halls turn around established trees. Only
// the two either side of A3 carry through to the brick promenade.
export const academicWalks = [
  // A1–A2
  walk(3.28, [-95.5, 2.1], [-100.9, -1], [-106, -13], [-111.8, -28], [-112, -49], [-111.4, -72.5]),
  // A2–A3
  walk(
    3.82,
    [-38, 7],
    [-39, 4],
    [-41.35, -1],
    [-40, -14],
    [-41.1, -33],
    [-46, -53],
    [-49.9, -65],
    [-50.5, -78],
    [-49.19, -84.4],
    [-47.6, -90.28],
  ),
  // A3–A4
  walk(
    3.82,
    [38, 7],
    [38.6, -1],
    [39.5, -16],
    [38.1, -47],
    [38.5, -63],
    [40.6, -76],
    [41.6, -86],
    [43.8, -97.3],
  ),
  // A4–A5
  walk(
    3.28,
    [95.8, 3.7],
    [101, 1.7],
    [103.7, -8],
    [107.5, -22],
    [111, -36],
    [115, -48],
    [126, -61.5],
  ),
  // Rear arcades
  walk(
    3.37,
    [-214.1, -16.1],
    [-191.7, -26.7],
    [-167.7, -31.4],
    [-131.8, -39.7],
    [-97.9, -50.6],
    [-54, -55.4],
    [-46.8, -55.3],
    [-34.6, -55.5],
  ),
  // Lakeside
  walk(
    3.37,
    [-111.4, -72.5],
    [-90, -78.6],
    [-68, -86.2],
    [-49.7, -90.3],
    [13.3, -84.9],
    [40.6, -76],
  ),
  // North bank to sports courts
  walk(
    3.18,
    [-167.7, -31.4],
    [-164.2, -54.2],
    [-158.7, -58.74],
    [-155.5, -60.15],
    [-150.0, -62.35],
    [-128, -68],
    [-111.4, -72.5],
    [-102, -82],
    [-87.3, -121],
    [-60.2, -163],
    [-9.9, -150.8],
    [31.4, -105.1],
    [74, -86.4],
    [126, -61.5],
    [152, -48.1],
    [158, -45.72],
    [161.8, -42.95],
    [163.4, -41.4],
    [167.6, -39.85],
    [170.3, -38.55],
    [184, -33],
    [190, -28],
    [196.5, -27.8],
    [202.2, -26],
    [214.0, -24.35],
    [217, -23.09],
    [228, -24.3],
  ),
  // A5 to the promenade
  walk(3.41, [155.98, 57.56], [166.4, 37.43], [173.2, 8.5], [190, -28]),
];

// Each hall has one granite path to the curved stair head. The inner two
// meet the landing just inside the dividers.
function approach(x: number, z: number, end: number) {
  return [
    { x, z },
    { x: end, z: stairZ(end, upper) },
  ];
}

export const stairPaths = [
  approach(-116.1, 44.5, -110.6),
  approach(-64.3, 32, -61.1),
  approach(66, 32.8, 63.05),
  approach(119.2, 45.5, 114.55),
];
