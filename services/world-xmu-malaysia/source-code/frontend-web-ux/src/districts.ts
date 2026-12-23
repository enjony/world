import {
  d6,
  ground,
  local,
  pose,
  surveyed,
  along,
  distance,
  offset,
  DEG,
  type Point,
  type Pose,
  type UV,
} from "./survey";
import { spline } from "./landform";
import { gateCars } from "./forecourt";
import { basket } from "./athletics";

export { track, stand } from "./athletics";
export const activity = offset(pose(295.5, -101.67, -6 * DEG), 0, -19.85);
export const sportsLane = offset(activity, 67.86, 0, 3.34 * DEG);
export const sideGate = offset(sportsLane, 7.42, -37.79);
export const fitness = offset(activity, -37.92, 121.46, -2.19 * DEG);
export const concert = offset(pose(-171.17, 24.39, 29.35 * DEG), 0, -13.7);
// Shared frames for the colonnades and projecting concert hall fins.
const walkCurve: UV[] = [
  [740, 1298],
  [795, 1333],
  [864, 1366],
  [942, 1386],
  [1022, 1401],
  [1096, 1428],
];
export const promenade = spline(
  walkCurve.map(([u, v]) => ground(u, v)),
  false,
  5.8,
);
export const concertFins = Array.from({ length: 10 }, (_, j) =>
  offset(concert, -19.5, -0.18, (j - 4.5) * 0.189 - Math.PI * 0.5),
);
export const poolEntrance = offset(activity, 46.82, 0, Math.PI / 2);
const frontage: UV[] = [
  [891, 1238],
  [944, 1304],
  [1035, 1347],
  [1127, 1381],
  [1229, 1400],
  [1337, 1400],
];
export const exchange = frontage.slice(1).map(([u, v], i) => {
  const [x, y] = frontage[i]!;
  const a = ground(x, y),
    b = ground(u, v);
  const front = along(a, b);
  return { front, base: offset(front, 0, -7.5), width: distance(a, b), h: i === 1 ? 12 : 23.5 };
});
// Centre the covered arrival bay on the short link between the stair towers.
// Its ground floor is recessed, leaving the upper gallery over the porch.
export const exchangePorch = {
  front: exchange[1]!.front,
  half: 10.6,
  setback: 4.6,
  soffit: 7.55,
  posts: [-4.1, 4.1],
  postZ: -0.62,
  postWidth: 0.4,
  footWidth: 0.53,
  towerWidth: 4.4,
  towerReturn: 2.57,
  joistDepth: 0.51,
  rear: {
    front: offset(exchange[1]!.front, 0, -18.9, Math.PI),
    posts: [-11, -5.5, 0, 5.5, 11],
    postZ: 2.72,
  },
};
// The column line continues round the short return at the auditorium end.
const last = exchange[exchange.length - 1]!;
export const exchangeTerrace = {
  height: 6.32,
  front: last.front,
  span: last.width + 3,
  out: 4.17,
  posts: [-12.64, -6.32, 0, 6.32, 12.64],
  postZ: 3.84,
  corner: offset(last.base, last.width / 2, 0),
  endPost: [3.32, 10.98] as const,
};
// Three centres per enclosure in both the university plan and aerial tour.
// The eastern pair is narrower. Keep the sidelines, gate and player in the
// same surveyed frame even where the original drawing shears in perspective.
function court(x: number, z: number, width: number, depth: number, basketball: boolean) {
  const spacing = width / 3;
  return {
    ...offset(activity, x, z, -1.32 * DEG),
    width,
    depth,
    basketball,
    spacing,
    centers: [-spacing, 0, spacing],
    laneWidth: spacing * (basketball ? 0.805 : 0.603),
    laneDepth: basketball ? depth - 2 * basket.baseline : depth * 0.657,
  };
}
export const courts = [
  court(-22.84, 90.54, 49.96, 25.56, true),
  court(-23.61, 59.68, 50.24, 29.18, false),
  court(34.22, 91.37, 45.61, 24.21, true),
  court(33.46, 59.66, 36.98, 21.83, false),
];
export { ring } from "./perimeter";
// The automatic planting follows the original survey transects,
// independent of the turns in the finished pedestrian paths.
export const teachingRows: UV[][] = [
  [
    [1542, 1688],
    [1587, 1576],
    [1701, 1497],
  ],
  [
    [1722, 1744],
    [1790, 1650],
    [1876, 1598],
  ],
  [
    [1979, 1857],
    [2143, 1732],
    [2246, 1678],
  ],
  [
    [2161, 1968],
    [2253, 1927],
    [2412, 1862],
    [2498, 1852],
  ],
];
export const campusWays: UV[][] = [
  [
    [1948, 1447],
    [1918, 1343],
    [1917, 1250],
    [1972, 1150],
    [2060, 1080],
    [2152, 1020],
    [2297, 920],
  ],
  [
    [2099, 1414],
    [2117, 1344],
    [2121, 1256],
    [2162, 1214],
    [2240, 1201],
    [2335, 1209],
    [2430, 1221],
    [2618, 1306],
    [2788, 1440],
    [2804, 1533],
    [2742, 1614],
  ],
  [
    [2118, 1371],
    [2176, 1351],
    [2268, 1341],
  ],
  [
    [2098, 1418],
    [2212, 1433],
    [2318, 1476],
    [2365, 1512],
    [2523, 1544],
    [2612, 1550],
  ],
  [
    [2138, 1414],
    [2199, 1401],
    [2298, 1428],
    [2385, 1480],
    [2477, 1501],
  ],
  [
    [2550, 1552],
    [2743, 1551],
    [2805, 1545],
    [2917, 1501],
  ],
  [
    [2472, 1788],
    [2558, 1842],
    [2614, 1913],
    [2633, 1993],
    [2738, 1957],
    [2822, 1900],
    [2903, 1782],
    [2900, 1682],
    [2765, 1538],
  ],
  [
    [2395, 1232],
    [2428, 1192],
    [2510, 1182],
    [2700, 1250],
    [2910, 1435],
    [2989, 1542],
    [2995, 1684],
    [2873, 1883],
  ],
  [
    [2975, 1765],
    [3059, 1709],
    [3255, 1611],
    [3442, 1846],
  ],
  [
    [1701, 1500],
    [1689, 1315],
    [1613, 1298],
    [1490, 1224],
    [1459, 1034],
    [1480, 953],
    [1821, 968],
    [2056, 1083],
  ],
  [
    [2189, 2118],
    [2242, 2195],
    [2344, 2200],
    [2519, 2126],
    [2658, 2066],
    [2727, 2069],
    [2920, 2194],
  ],
  [
    [2927, 1945],
    [2697, 2052],
    [2792, 2111],
    [3017, 2245],
  ],
  [
    [2977, 1815],
    [3117, 1744],
    [3249, 1782],
    [3424, 1892],
  ],
  [
    [2977, 1692],
    [3174, 1588],
    [3287, 1526],
    [3330, 1446],
  ],
  [
    [2880, 1401],
    [3027, 1503],
    [3097, 1438],
    [3229, 1372],
  ],
  [
    [2425, 1163],
    [2549, 1114],
    [2790, 1155],
    [2979, 1273],
    [3156, 1331],
  ],
];
export const streets: UV[][] = [
  [
    [580, 1298],
    [660, 1268],
    [777, 1213],
    [900, 1172],
    [1001, 1160],
  ],
  [
    [584, 1297],
    [704, 1395],
    [890, 1547],
    [1068, 1687],
    [1197, 1794],
    [1302, 1869],
    [1403, 1924],
    [1516, 1955],
    [1595, 2000],
    [1693, 2084],
    [1838, 2172],
    [2009, 2290],
    [2109, 2274],
    [2193, 2234],
    [2203, 2180],
    [2171, 2129],
    [2118, 2072],
  ],
  [
    [871, 1532],
    [956, 1505],
    [1086, 1461],
    [1101, 1549],
    [1133, 1634],
    [1126, 1672],
    [1099, 1690],
  ],
  [
    [1040, 1473],
    [1105, 1450],
    [1167, 1443],
  ],
  [
    [2009, 2290],
    [2261, 2463],
    [2412, 2544],
    [2515, 2571],
    [2621, 2540],
    [2732, 2468],
    [3073, 2242],
    [3398, 2045],
    [3451, 2003],
  ],
  [
    [2845, 1937],
    [2988, 2021],
    [3123, 2107],
    [3186, 2144],
    [3220, 2141],
    [3378, 2045],
    [3380, 2019],
    [3308, 1980],
    [3252, 1938],
    [3153, 1889],
    [3053, 1828],
    [2992, 1790],
  ],
  [
    [2769, 1997],
    [2861, 1918],
    [2945, 1849],
    [2980, 1803],
    [2992, 1790],
  ],
  [
    [2371, 783],
    [2619, 933],
    [2802, 1043],
    [3102, 1225],
    [3333, 1367],
    [3489, 1464],
    [3606, 1558],
    [3667, 1660],
    [3663, 1768],
    [3617, 1840],
    [3536, 1917],
    [3450, 1962],
    [3344, 1990],
    [3155, 2106],
    [2914, 2280],
  ],
  [
    [3443, 1794],
    [3508, 1856],
    [3445, 1917],
    [3362, 1970],
  ],
  [
    [1706, 629],
    [1823, 743],
    [1958, 651],
    [2001, 548],
    [1948, 493],
    [1794, 401],
    [1651, 313],
    [1608, 224],
  ],
];
export const boulevard = streets.map((line) =>
  spline(
    line.map(([u, v]) => ground(u, v)),
    false,
    3,
  ),
);

// Put the survey mark on each ridge. Restoring the height term before rotation
// avoids the common error of putting a 17-storey residence on the path behind it.
// The two inner pairs differ by one brick storey. The roof mark and measured
// courtyard datum determine each position independently of the canopy below.
export const towers = (
  [
    [1, 2244, 826, 55, 69.1, 15, 7],
    [2, 2418, 910, 45, 68.45, 17, 7],
    [4, 2766, 1086, 45, 68.45, 17, 7],
    [5, 2938, 1170, 37.5, 71.98, 17, 6],
    [6, 2396, 656, 45, 73.15, 17, 6],
    [7, 2577, 758, 45, 73.15, 17, 6],
    [8, 2924, 970, 45, 73.15, 17, 6],
    [9, 3134, 1095, 36, 73.15, 17, 6],
  ] as const
).map(([n, u, v, a, ridge, levels, brickLevels]) => ({
  id: "LY" + n,
  base: surveyed(u, v, a, ridge),
  levels,
  brickLevels,
  ridge,
  length: n === 1 ? 23.6 : 18.96,
  width: 11.18,
}));
// The roof peak is the location mark on the aerial survey. Keep the
// flight envelope and the four modelled slopes on the same datum.
export function lingyunRoof(t: (typeof towers)[number]) {
  const broad = t.levels === 15,
    half = broad ? 5.27 : 5.56,
    reach = broad ? 13.44 : 12.69;
  // The longer LY1 wings share a steeper pavilion. The terrace and the
  // steel frame both follow the drop measured at its four eaves.
  const drop = broad ? 8.94 : 6.64,
    shoulder = t.ridge - drop - 0.81;
  const lift = t.ridge - 68.35;
  const bay = broad ? 1.51 : 1.25;
  const top = (i: number) => lift + (broad ? (i % 2 ? 49.8 : 44.87) : 51.15);
  // Above the numbered terrace, the two inner stacks continue to
  // the pavilion. Keep the flight ceiling over the same setback.
  const upperRooms = broad ? undefined : { front: 14.48, rise: 7.6 };
  const slope = (z: number) => t.ridge - (drop * z) / reach;
  return { broad, bay, half, reach, shoulder, top, slope, upperRooms };
}
export const hostels = [
  [1, 3326, 1818, 12],
  [2, 3466, 1716, 10],
  [3, 3121, 1671, -169],
  [4, 3115, 1505, -15.7],
  [5, 3272, 1395, 164.5],
].map(([n, u, v, a]) => ({ id: "D" + n, base: surveyed(u!, v!, a!, 29.15) }));
export { ly3 } from "./survey";
export { d6 };
// Relative centres of the four wings, rectified on the main eave plane.
// In each court the two stair wings are offset from the lift shafts. D4
// and D5 also have three more rooms in the long accommodation wing.
const residencePlans = [
  [
    [-22.55, -2.95],
    [15.05, -4.2],
    [-3.6, -18.3],
    [5.35, 20.5],
  ],
  [
    [-22.55, 0],
    [17.2, -2.6],
    [-4, -18.25],
    [5.75, 20.2],
  ],
  [
    [-26.8, 0.4],
    [13.75, 5.5],
    [-2.75, -20.2],
    [-7.4, 17.6],
  ],
  [
    [-28.55, -2.25],
    [16.85, -5.55],
    [-5.65, -17.9],
    [7.45, 17.4],
  ],
  [
    [-24.5, 1.65],
    [20.45, 7.4],
    [1.7, -16.75],
    [-1.2, 19.6],
  ],
] as const;
const plans = hostels.map(({ base }, i) => {
  const [a, b, c, d] = residencePlans[i]!;
  const wing = (p: readonly [number, number], w: number, depth: number, end: number) => ({
    x: p[0],
    z: p[1],
    w,
    d: depth,
    end,
  });
  const west = wing(a, i >= 3 ? 35.8 : 28.4, 11.3, 0),
    east = wing(b, 14.3, 11.3, 0);
  const back = wing(c, 10.76, 12.28, -1),
    front = wing(d, 10.76, 12.28, 1);
  const left = west.x + west.w / 2,
    right = east.x - east.w / 2;
  const near = front.z - front.d / 2,
    far = back.z + back.d / 2;
  const core = { x: (left + right) / 2, z: (near + far) / 2, w: right - left, d: near - far };
  // The gallery stops short of the projecting stair. The lift occupies
  // the narrower link from here to the inner face of the stair wing.
  const side = east.z < 0 ? 1 : -1;
  const stair = side > 0 ? front : back;
  const shoulder = Math.max(
    5.72,
    side * (west.z - core.z) + west.d / 2 + 0.34,
    side * (east.z - core.z) + east.d / 2 + 0.34,
  );
  const recess = core.d / 2 - shoulder;
  const hall = { ...core, z: core.z - (side * recess) / 2, d: core.d - recess };
  const lift = {
    x: Math.max(left + 4.56, Math.min(right - 4.56, stair.x)),
    z: core.z + side * (shoulder + recess / 2),
    w: 9.12,
    d: recess,
  };
  const arms = [west, east, back, front] as const;
  return { base, core, side, hall, lift, arms, footprint: [...arms, hall, lift] };
});
export function hostelPlan(base: (typeof hostels)[number]["base"]) {
  return plans.find((p) => p.base === base)!;
}
export function hostelArms(base: (typeof hostels)[number]["base"]) {
  return hostelPlan(base).arms;
}

// East lot, from the back of D5 to the service gate. The long perimeter
// approach continues up to Lingyun. Inside the crescent the islands, not
// the aisle centrelines, set the radii of the bends and the open junctions.
const metres = (line: [number, number][]) => line.map(([x, z]) => ({ x, z }));
// The straight north kerb sets the local horizontal. The parking edge
// turns on a short bevel before it reaches the sharp boundary corner.
export const eastCorner = pose(399.54, -362.4, -Math.atan2(11.66, 90.8));
const cornerPath = (points: UV[]) => points.map(([x, z]) => local(eastCorner, x, z));
export const edgeReturn = cornerPath([
  [-53, 0.71],
  [-6.38, 0.86],
  [4.07, 10.34],
  [3.38, 25.41],
  [1.31, 55.3],
  [-2.59, 76.28],
]);
export const eastLot = [
  { x: 128.12, z: -398.92 },
  ...edgeReturn,
  ...metres([
    [384.68, -276.3],
    [376.12, -266.3],
    [374.4, -227.1],
    [368.8, -171.44],
    [346.8, -171.44],
    [344.6, -189.48],
    [339.32, -240.08],
    [329.86, -253.28],
    [310.06, -281.44],
    [300.16, -293.76],
    [288.5, -305.64],
    [269.14, -315.54],
    [247.36, -324.56],
    [202.48, -334.9],
    [173.88, -345.02],
    [162.66, -367.9],
    [123.28, -371.86],
  ]),
];
export const eastDrive = spline(
  metres([
    [128.34, -377.8],
    [159.58, -373.18],
    [218.32, -365.04],
    [257.7, -356.02],
    [291.8, -340.4],
    [316.0, -322.36],
    [338.22, -297.28],
    [354.94, -270.0],
    [363.52, -243.6],
    [366.82, -209.5],
    [365.28, -176.94],
  ]),
  false,
);
export const northEdge = metres([
  [127.9, -396.72],
  [212.82, -386.16],
  [308.74, -374.06],
  [399.54, -362.4],
]);
export const eastEdge = metres([
  [399.54, -362.4],
  [392.42, -309.24],
  [386.5, -288.28],
  [376.82, -267.42],
  [373.2, -224.02],
  [367.26, -177.6],
]);
// The forecourt behind LY6–9 has a second, narrow drive parallel to
// the two-way boulevard. Perpendicular parking faces this drive from
// both sides. Break the inner row for the three short links to the road.
export const northLane = cornerPath([
  [-577, 5.27],
  [-268.62, 5.27],
]);
export const northRows = (
  [
    [-572, -497, 28],
    [-490, -449, 15],
    [-442, -375, 25],
    [-368, -303, 24],
    [-296, -274, 8],
  ] as const
).map(([a, b, n]) => {
  const width = (b - a) / n;
  const frame = offset(eastCorner, a, 10.91);
  const slots = Array.from({ length: n }, (_, i) => offset(frame, (i + 0.5) * width, 0));
  return { frame, width, slots };
});
export const southPalmBed = metres([
  [360.18, -185.25],
  [361.07, -194.88],
  [360.91, -201.44],
]);
type CarColour = "white" | "graphite" | "slate" | "blue" | "red" | "gold";
type Stalls = Partial<Record<number, CarColour>>;
export const parked: (Pose & { colour?: CarColour })[] = [];
export const medians: Point[] = [];
export const avenueTrees: Point[] = [];

// Interpolate by arc length so each painted stripe, car and wheel stop
// shares its local tangent even on the tightest section of the crescent.
function stations(path: Point[], pitch: number, start: number) {
  const result: ReturnType<typeof pose>[] = [];
  let next = start;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!,
      b = path[i]!,
      span = distance(a, b);
    const f = along(a, b);
    while (next < span) {
      result.push(offset(f, next - span / 2, 0));
      next += pitch;
    }
    next -= span;
  }
  return result;
}
function island(
  line: [number, number][],
  width: number,
  left: Stalls,
  right: Stalls,
  kind: "pair" | "walk" | "single" = "pair",
) {
  const path = spline(metres(line), false, 1.55);
  const length = path.slice(1).reduce((s, p, i) => s + distance(p, path[i]!), 0);
  const pitch = length / Math.round(length / 2.66);
  const ends = stations(path, pitch, 0);
  const bays = stations(path, pitch, pitch / 2);
  const paired = kind === "pair";
  const depth = paired ? (width - 1.28) * 0.5 : 4.71;
  const middle = paired ? 0 : depth + 0.7 - width / 2;
  const at = width / 2 - depth / 2;
  const bed = path.map((q, i) =>
    offset(
      { ...q, yaw: along(path[Math.max(i - 1, 0)]!, path[Math.min(i + 1, path.length - 1)]!).yaw },
      0,
      -middle,
    ),
  );
  medians.push(...stations(bed, 5.42, 1.2));
  // Read the occupied spaces along each kerb from the first stripe.
  // Both the body and its collision box follow the curve of the same bay.
  for (const [index, bay] of bays.entries()) {
    const near = left[index],
      far = right[index];
    if (near) parked.push({ ...offset(bay, 0, at, index % 3 ? 0 : Math.PI), colour: near });
    if (far) parked.push({ ...offset(bay, 0, -at, index % 3 ? Math.PI : 0), colour: far });
  }
  return { path, bed, width, depth, at, ends, bays, kind };
}
export const cornerFence = cornerPath([
  [-577.4, -6.25],
  [-423, -6.25],
  [-268.62, -6.25],
  [-122, -6.25],
  [15.21, -6.25],
  [16.28, 16.86],
  [13.25, 55.07],
  [10.73, 170.53],
]);
const cornerTrees = cornerPath([
  [-20.36, 14.25],
  [-13.76, 17.69],
  [-10.28, 22.8],
  [-8.33, 14.15],
]);

// The short rows meet at right angles. The diagonal is a raised bed.
function cornerRow(x: number, z: number, yaw: number, count: number, width: number, side: number) {
  const frame = offset(eastCorner, x, z, yaw);
  const slots = Array.from({ length: count }, (_, j) => offset(frame, (j + 0.5) * width, 0));
  const end = count * width + 0.14;
  const kerb = [
    local(frame, -0.14, -2.53 * side),
    local(frame, -0.14, 2.53 * side),
    local(frame, end, 2.53 * side),
    local(frame, end, -2.53 * side),
  ];
  return { frame, slots, width, side, kerb };
}
const north = cornerRow(-23.78, 10.32, 0, 5, 2.68, 1);
const east = cornerRow(-6.08, 26.29, Math.PI / 2 - 0.054, 4, 2.66, -1);
export const cornerRows = [north, east];
// Recess the kerb around each row. All nine approaches are flush.
export const cornerBed = [
  local(eastCorner, -25.89, 7.74),
  ...north.kerb,
  ...cornerPath([
    [-8.06, 8.11],
    [-4.01, 11.54],
    [-3.16, 12.87],
    [-3.03, 14.11],
  ]),
  ...east.kerb.slice().reverse(),
  ...cornerPath([
    [-3.73, 26.95],
    [-4.18, 28.13],
    [-5.12, 28.84],
    [-6.38, 28.86],
    [-7.34, 28.44],
    [-26.74, 10.54],
    [-27.17, 9.69],
    [-27.03, 8.74],
    [-26.58, 8.08],
    [-25.89, 7.74],
  ]),
];
export const cornerCars = [
  north.slots[0]!,
  north.slots[2]!,
  east.slots[2]!,
  east.slots[0]!,
] as const;

// The two northern single rows face away from the drive. Trace them
// back towards Ling Yun so the cars lie on the north side of the planted strip.
const diagonalIslands = [
  island(
    [
      [159.36, -380.58],
      [145.06, -382.78],
      [128.56, -385.42],
    ],
    8.36,
    { 2: "graphite", 4: "slate", 6: "white" },
    {},
    "single",
  ),
  island(
    [
      [214.8, -374.5],
      [196.1, -376.92],
      [175.42, -379.56],
    ],
    8.36,
    { 1: "red" },
    {},
    "single",
  ),
  island(
    [
      [229.1, -371.86],
      [249.34, -367.68],
      [266.94, -362.18],
    ],
    10.78,
    {},
    { 11: "red" },
  ),
  island(
    [
      [286.08, -370.1],
      [302.14, -362.18],
      [313.14, -354.26],
      [323.92, -346.12],
    ],
    10.68,
    { 2: "slate", 7: "red", 9: "slate", 11: "white", 15: "gold" },
    {},
  ),
  island(
    [
      [322.16, -365.04],
      [328.76, -360.42],
      [334.04, -356.02],
    ],
    9.9,
    {},
    { 4: "blue", 5: "slate" },
  ),
  island(
    [
      [280.36, -356.68],
      [293.12, -350.08],
      [304.78, -342.38],
      [313.36, -336.0],
    ],
    10.63,
    {},
    {},
  ),
  island(
    [
      [324.8, -325.66],
      [335.14, -314.66],
      [348.12, -297.94],
      [362.2, -275.72],
    ],
    10.6,
    { 4: "slate", 8: "red", 11: "slate", 13: "white", 15: "white" },
    { 16: "gold" },
  ),
  island(
    [
      [334.92, -336.22],
      [348.56, -321.26],
      [363.96, -302.34],
      [375.84, -282.98],
    ],
    10.66,
    {},
    { 2: "white", 6: "white", 10: "gold", 14: "blue", 18: "blue", 22: "graphite", 23: "red" },
  ),
  island(
    [
      [345.26, -346.56],
      [360.44, -329.62],
      [372.98, -314.66],
      [381.34, -301.9],
    ],
    10.57,
    {},
    { 1: "red", 2: "white", 12: "blue", 15: "graphite", 18: "gold" },
  ),
  island(
    [
      [354.94, -357.12],
      [367.7, -343.26],
      [380.46, -328.52],
      [385.96, -322.58],
    ],
    10.6,
    {},
    { 3: "slate", 6: "white", 8: "white", 12: "graphite", 15: "red" },
  ),
];
// Preserve the fleet order and the planting sequence on the remaining
// islands when replacing the three old spaces with the two short rows.
parked.push(cornerCars[0], cornerCars[1], cornerCars[2]);
medians.push(...cornerTrees);
export const parking = [
  ...diagonalIslands,
  island(
    [
      [315.78, -311.58],
      [328.54, -297.5],
      [338.44, -283.86],
      [347.24, -269.12],
    ],
    8.18,
    {},
    {},
    "walk",
  ),
  island(
    [
      [307.2, -301.46],
      [320.18, -286.5],
      [331.62, -269.34],
      [337.56, -259.66],
    ],
    10.72,
    { 2: "red" },
    {},
  ),
  island(
    [
      [173.22, -362.62],
      [209.96, -358.22],
      [248.24, -350.3],
      [279.04, -337.98],
      [298.18, -326.76],
    ],
    9.8,
    { 12: "graphite", 22: "slate", 32: "white", 40: "white", 43: "gold", 47: "slate" },
    {},
    "walk",
  ),
  island(
    [
      [206.0, -344.58],
      [213.7, -343.48],
      [249.78, -335.12],
      [273.32, -325.22],
      [282.56, -320.16],
    ],
    10.43,
    {},
    { 7: "red" },
  ),
  island(
    [
      [352.52, -257.9],
      [356.48, -242.94],
      [358.9, -225.56],
      [359.78, -211.48],
    ],
    7.76,
    {},
    {},
    "walk",
  ),
  island(
    [
      [343.28, -239.2],
      [345.7, -226.44],
      [347.02, -205.76],
      [349.66, -186.18],
    ],
    10.78,
    {},
    { 0: "gold", 3: "white", 6: "slate", 16: "white", 18: "slate" },
  ),
  island(
    [
      [365.5, -263.18],
      [368.8, -254.82],
      [371.66, -243.38],
      [372.32, -232.16],
    ],
    7.62,
    { 3: "red", 4: "blue", 7: "white", 11: "slate" },
    {},
    "single",
  ),
];

// Keep wheel stops and paint aligned with the parked vehicles. The
// paired trees are at the rounded ends, beyond the turning envelope.
for (const [i, { slots, frame, width }] of northRows.entries()) {
  const used = [
    [4, 8, 15, 19, 25],
    [5, 10],
    [3, 5, 12, 15, 23],
    [1, 7, 10, 19, 21],
    [4, 6],
  ][i]!;
  for (const j of used) parked.push(offset(slots[j]!, 0, 0, j % 2 === 0 ? 0 : Math.PI));
  for (const x of [0.32, slots.length * width - 0.32]) avenueTrees.push(local(frame, x, 0));
}
// D6 drop-off. Keep both the dining hall entrance and the opening into the
// east cross-aisle free of parked cars.
export const diningBays = Array.from({ length: 88 }, (_, i) => {
  const theta = (i * Math.PI) / 44;
  return offset(d6, 38.24 * Math.sin(theta), 38.24 * Math.cos(theta), theta);
});
for (const index of [38, 39, 41, 44, 49, 52, 56, 58, 60, 63, 66, 69, 73, 76]) {
  const slot = diningBays[index]!;
  if (hostels.every((b) => distance(slot, b.base) > 29)) parked.push(slot);
}

// Visitor spaces facing the sports centre. Keep the three crosswalks and
// the first two bays by each corner clear. Each car also owns a collider.
for (const [lat, slots] of [
  [27.08, [-45, -24, -19, -11, -5, 22, 35, 43]],
  [41.72, [-42, -26, -17, -9, 12, 21, 28, 40, 50, 55]],
] as const) {
  for (const x of slots) parked.push(offset(activity, x, lat, lat > 30 ? Math.PI : 0));
}
for (const z of [-6.78, 0.86, 2.91, 12.86, 19.73, 46, 54, 83, 91, 99]) {
  parked.push(offset(sportsLane, -6.52, z, -Math.PI / 2));
}

// Rectified from the brick visitor court below the conference walk.
// Each row starts at a stripe. The change of axis at the south end
// leaves a pedestrian path between the two rows facing the boulevard.
export const visitorCourt = pose(-306, 32, -16 * DEG);
function visitorRow(
  x: number,
  z: number,
  bays: number,
  angle: number,
  occupied: number[],
  width = 2.5,
) {
  const frame = offset(visitorCourt, x, z, angle * DEG);
  const slots = Array.from({ length: bays }, (_, i) => offset(frame, width * (i + 0.5), 0));
  for (const index of occupied) parked.push(offset(slots[index]!, 0, 0, index % 2 ? Math.PI : 0));
  return { frame, slots, width };
}
export const visitorRows = [
  visitorRow(-15.41, 1.86, 7, 0, [3], 2.49),
  visitorRow(7.42, 2.09, 10, 0, [0, 5], 2.55),
  visitorRow(-23.73, -3.18, 3, -90, []),
  visitorRow(-6.34, -5.13, 3, 90, []),
  visitorRow(-0.54, -5.13, 4, 90, []),
  visitorRow(9.42, -5.17, 7, 90, []),
  visitorRow(15.34, -5.17, 8, 90, []),
  visitorRow(25.34, -5.14, 7, 90, [3]),
  visitorRow(31.29, -5.14, 7, 90, []),
  visitorRow(41.27, -5.14, 7, 90, [0, 5]),
  visitorRow(21.23, -26.64, 5, 0, [], 2.56),
];
parked.push(cornerCars[3]);
// Extra bays beside D6 flank the clear entrance. Append these so the
// established fleet keeps its paint and orientation throughout the campus.
for (const i of [0, 1, 2, 3, 8, 9, 11, 51, 37, 42, 43, 46]) parked.push(diningBays[i]!);
parked.push(...gateCars);
// Low clipped dividers, with short transverse beds every two spaces.
export const visitorBeds = [
  [-3.43, -9.94, 0.79, 9.93],
  [12.38, -15.17, 0.78, 20.39],
  [28.32, -13.74, 0.78, 17.55],
  [-6.6, 4.88, 18.33, 0.84],
  [20.29, 5.03, 26.43, 0.84],
  ...[-15.61, -10.53, -3.31, 1.82, 7.35, 15.02, 25.46, 33.13].map(
    (x) => [x, 2, 0.61, 5.33] as const,
  ),
  ...[-5, -10.1].map((z) => [-3.47, z, 11.51, 0.68] as const),
  ...[-5, -10.1, -15.13, -20.06].flatMap((z) =>
    [12.38, 28.32].map((x) => [x, z, 11.45, 0.71] as const),
  ),
  [41.23, -5, 5.22, 0.65],
] as const;
