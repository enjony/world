// Cultivated avenues have a different habit and spacing from the wooded
// reserve. Anchor the rows at ground level, including the planting islands.
// The same trunks, canopy and spacing are used on foot and in the campus map.
import { ground, local, project, inverse, random, type Point, type UV } from "./survey";
import { spline, shoreDistance } from "./landform";
import { activity, sportsLane, fitness, hostels, hostelPlan, stand, courts } from "./districts";
import type { Plant, PlantType } from "./planting";

export function cultivatedBeds(
  plant: (p: Point, type: PlantType, height: number, width: number, tone: number) => void,
) {
  const rand = random(9457);
  function row(path: UV[], n: number, type: PlantType, h: number, w: number, tone = 1) {
    const points = spline(
      path.map(([u, v]) => ground(u, v)),
      false,
      0.59,
    );
    for (let i = 0; i < n; i++) {
      const p = points[Math.floor((i * (points.length - 1)) / Math.max(n - 1, 1))]!;
      if (shoreDistance(p.x, p.z) < 0.46) continue;
      plant(
        p,
        type,
        h * (0.93 + 0.14 * rand()),
        w * (0.9 + 0.19 * rand()),
        tone * (0.89 + 0.21 * rand()),
      );
    }
  }
  // Conference centre and the curved approach to the arts hall.
  row(
    [
      [801, 1301],
      [881, 1347],
      [976, 1382],
    ],
    7,
    "palm",
    6.8,
    2.88,
  );
  row(
    [
      [1014, 1355],
      [1088, 1396],
      [1155, 1427],
    ],
    7,
    "palm",
    7.9,
    3.38,
  );
  row(
    [
      [1240, 1431],
      [1356, 1431],
    ],
    5,
    "palm",
    7.78,
    3.27,
  );
  row(
    [
      [1071, 1458],
      [1129, 1464],
    ],
    3,
    "palm",
    8.47,
    3.89,
  );
  row(
    [
      [1160, 1477],
      [1244, 1471],
      [1342, 1474],
    ],
    16,
    "bush",
    6.21,
    4.47,
    0.84,
  );
  row(
    [
      [1107, 1484],
      [1168, 1473],
      [1244, 1472],
      [1348, 1464],
    ],
    14,
    "bush",
    4.58,
    4.13,
    0.89,
  );
  row(
    [
      [1221, 1465],
      [1299, 1474],
      [1331, 1470],
    ],
    6,
    "rain",
    7.75,
    5.45,
    0.72,
  );
  row(
    [
      [1182, 1487],
      [1231, 1495],
      [1318, 1501],
      [1362, 1490],
    ],
    9,
    "rain",
    10.92,
    5.91,
    0.81,
  );
  row(
    [
      [960, 1508],
      [1004, 1495],
      [1052, 1478],
    ],
    5,
    "palm",
    8.53,
    4.08,
    0.86,
  );
  row(
    [
      [935, 1520],
      [964, 1564],
      [1039, 1619],
    ],
    5,
    "palm",
    7.13,
    3.93,
  );
  row(
    [
      [989, 1554],
      [1021, 1596],
      [1074, 1618],
    ],
    3,
    "palm",
    9.12,
    3.96,
  );
  row(
    [
      [1041, 1574],
      [1053, 1597],
    ],
    3,
    "bush",
    2.46,
    2.33,
    0.82,
  );
  row(
    [
      [1020, 1464],
      [990, 1478],
      [947, 1494],
    ],
    8,
    "bush",
    2.96,
    2.8,
    0.84,
  );
  plant(ground(1154, 1523), "rain", 7.31, 3.92, 0.83);

  // Lingyun. Hedge then path then palms, in two banks below the towers.
  row(
    [
      [2140, 1049],
      [2196, 1078],
      [2248, 1101],
      [2286, 1117],
    ],
    10,
    "bush",
    3.47,
    3.58,
    0.77,
  );
  row(
    [
      [2119, 1093],
      [2219, 1132],
      [2315, 1173],
      [2361, 1194],
    ],
    11,
    "palm",
    8.1,
    3.48,
    0.87,
  );
  row(
    [
      [2598, 1336],
      [2700, 1388],
      [2770, 1442],
      [2841, 1496],
    ],
    12,
    "palm",
    8.31,
    3.41,
    0.89,
  );
  row(
    [
      [2649, 1294],
      [2723, 1358],
      [2791, 1404],
      [2902, 1477],
    ],
    18,
    "bush",
    3.52,
    3.44,
    0.76,
  );
  row(
    [
      [2847, 1433],
      [2904, 1393],
      [2932, 1364],
    ],
    6,
    "bush",
    3.3,
    3.04,
    0.74,
  );
  row(
    [
      [2723, 1315],
      [2754, 1335],
    ],
    2,
    "palm",
    9.3,
    3.53,
  );
  row(
    [
      [2950, 1278],
      [3005, 1302],
      [3036, 1324],
    ],
    6,
    "rain",
    9.1,
    6.4,
    0.78,
  );
  row(
    [
      [3005, 1370],
      [3044, 1383],
      [3078, 1373],
    ],
    5,
    "rain",
    9.78,
    6.83,
    0.79,
  );
  row(
    [
      [3022, 1386],
      [3072, 1401],
      [3093, 1427],
    ],
    7,
    "bush",
    3.94,
    3.39,
    0.83,
  );
  row(
    [
      [3131, 1419],
      [3176, 1396],
      [3233, 1374],
    ],
    6,
    "palm",
    7.6,
    3.16,
  );
  // A short avenue on the raised tongue of land between the two lakes.
  row(
    [
      [2256, 1459],
      [2296, 1469],
      [2331, 1471],
    ],
    4,
    "palm",
    8.64,
    3.56,
  );
  row(
    [
      [2275, 1449],
      [2296, 1456],
      [2326, 1457],
    ],
    4,
    "rain",
    8.28,
    5.91,
    0.77,
  );
  row(
    [
      [2350, 1558],
      [2358, 1539],
      [2381, 1517],
    ],
    4,
    "rain",
    7.67,
    5.83,
    0.78,
  );
  row(
    [
      [2371, 1477],
      [2414, 1497],
      [2461, 1513],
      [2513, 1525],
    ],
    9,
    "rain",
    8.3,
    6.58,
    0.83,
  );
  row(
    [
      [2566, 1865],
      [2527, 1845],
      [2483, 1820],
      [2436, 1790],
    ],
    8,
    "bush",
    4.41,
    4.91,
    0.73,
  );
  row(
    [
      [2426, 1314],
      [2486, 1344],
      [2550, 1361],
    ],
    6,
    "cypress",
    6.57,
    2.07,
    0.82,
  );

  // Furong. Keep the long brick walk to the bridge readable between
  // the pruned cypresses and the broad, staggered groups on the lake bank.
  row(
    [
      [2864, 1479],
      [2920, 1521],
      [2968, 1590],
      [2994, 1645],
      [2996, 1710],
      [2955, 1795],
      [2871, 1892],
    ],
    24,
    "cypress",
    6.45,
    2.46,
    0.79,
  );
  row(
    [
      [2931, 1508],
      [2979, 1548],
      [3010, 1591],
      [3038, 1640],
      [3044, 1706],
    ],
    14,
    "bush",
    3.36,
    3.16,
    0.79,
  );
  row(
    [
      [2721, 1473],
      [2770, 1517],
      [2815, 1559],
    ],
    6,
    "rain",
    8.44,
    6.59,
    0.82,
  );
  row(
    [
      [2836, 1582],
      [2887, 1613],
      [2909, 1656],
      [2927, 1683],
    ],
    7,
    "rain",
    8.73,
    6.72,
    0.76,
  );
  row(
    [
      [2889, 1779],
      [2856, 1834],
      [2818, 1877],
      [2768, 1914],
    ],
    9,
    "rain",
    8.53,
    6.52,
    0.76,
  );
  row(
    [
      [2959, 1763],
      [2952, 1803],
      [2914, 1831],
    ],
    3,
    "palm",
    8.94,
    3.72,
    0.97,
  );
  row(
    [
      [3034, 1771],
      [3061, 1746],
      [3083, 1739],
    ],
    3,
    "palm",
    8.14,
    3.24,
    0.84,
  );
  row(
    [
      [3060, 1720],
      [3041, 1735],
    ],
    3,
    "bush",
    3.47,
    3.21,
    0.79,
  );
  row(
    [
      [3209, 1322],
      [3249, 1337],
      [3287, 1356],
      [3346, 1389],
    ],
    6,
    "palm",
    6.43,
    3.28,
    0.87,
  );
  row(
    [
      [3346, 1317],
      [3308, 1293],
      [3278, 1274],
    ],
    5,
    "palm",
    7.5,
    3.1,
    0.79,
  );
  // The sport courts are laid out with two north-south planting aisles
  // and an open path to the tennis fence at the sports hall end.
  const palm = (x: number, z: number, height = 7.12, width = 3.43) =>
    plant(
      local(activity, x, z),
      "palm",
      height + rand() * 0.47,
      width + rand() * 0.16,
      0.96 + rand() * 0.15,
    );
  for (const x of [-55.74, 3.69, 9.47, 57.79]) {
    for (let i = 0; i < 10; i++) {
      const z = 47.3 + 6.35 * i;
      if (Math.abs(z - 75) < 3.66) continue;
      // Keep the two side gates open at both ends of the central path.
      palm(x, Math.abs(z - 91) < 2 ? z + 2.59 : Math.abs(z - 60) < 2 ? z + 2.38 : z);
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = i * 6.46;
    palm(x - 44, 105.26);
    palm(x + 14.41, 105.32);
    palm(x + 14.41, 73.94);
  }
  for (let i = 0; i < 23; i++) {
    const z = -24.3 + 6.15 * i;
    if ((z > 22 && z < 31) || z < -17.21) continue;
    plant(
      local(sportsLane, 11.53, z),
      "palm",
      9.7 + rand() * 0.38,
      3.59 + rand() * 0.14,
      0.71 + rand() * 0.16,
    );
  }
  // The two narrow triangular islands frame the east checkpoint. A staggered
  // pair shades the rectangular bed next to the booth.
  for (const [x, z] of [
    [22, -35],
    [23, -34],
    [26.81, -43],
    [28.63, -45.18],
    [26.22, -25.98],
    [28.53, -23.6],
    [-9, -21],
    [-14, -22],
    [12, -17],
    [13, -12],
  ] as const)
    plant(local(sportsLane, x, z), "palm", 8.72, 3.67, 0.83);
  for (const x of [53.23, 59.82]) plant(local(activity, x, -23.64), "palm", 9.53, 3.98, 0.91);
  for (const x of [-12.15, -19.12]) plant(local(sportsLane, x, -49.44), "palm", 7.32, 3.77, 0.96);
  for (const x of [-53, -49, -45, 36.1, 41.6, 46.2])
    plant(local(activity, x, 22.92), "cypress", 7.1, 2.69, 0.86);
  for (let j = 0; j < 18; j++)
    plant(local(activity, -55.8 + j * 6.61, 111.57), "bush", 3.6, 2.4, 0.8);
  row(
    [
      [3083, 1842],
      [3122, 1867],
      [3168, 1873],
      [3225, 1880],
    ],
    8,
    "rain",
    8.16,
    6.77,
    0.74,
  );

  row(
    [
      [2802, 1642],
      [2863, 1672],
      [2876, 1707],
      [2863, 1754],
    ],
    7,
    "rain",
    8.18,
    6.21,
    0.74,
  );
  row(
    [
      [3004, 1759],
      [3074, 1769],
      [3144, 1807],
      [3216, 1841],
      [3292, 1884],
    ],
    13,
    "rain",
    9.15,
    6.32,
    0.69,
  );
  row(
    [
      [3029, 1802],
      [3117, 1833],
      [3194, 1892],
      [3250, 1921],
    ],
    11,
    "rain",
    7.82,
    5.29,
    0.69,
  );
  row(
    [
      [3051, 1715],
      [3094, 1687],
      [3194, 1636],
    ],
    7,
    "palm",
    7.71,
    3.44,
    0.89,
  );
  // Columnar trees against the back rooms and a broadleaf row on the
  // inside verge. Leave both the crosswalk and the floodlight bases clear.
  const spine = (x: number, z: number) =>
    plant(local(stand, x, z), "cypress", 5.51 + rand() * 1.03, 2.43, 0.91 + rand() * 0.19);
  for (let i = 0; i < 7; i++) spine(-54 + i * 8.66, 9.76 + rand() * 0.48);
  for (let i = 0; i < 4; i++) spine(-52 + i * 9.35, 17.43 + rand() * 0.86);
  for (let i = 0; i < 7; i++) spine(37.2 + 8.12 * i, 1.23 - i * 0.81);
  spine(35.84, 8.57);
  for (let i = 0; i < 16; i++) {
    const x = -48.84 + i * 9.13;
    if (Math.abs(x - 12.25) < 4.3) continue;
    const z = Math.min(27.1, 19.32 - 0.236 * x) + 0.31 * rand();
    plant(
      local(stand, x, z),
      "rain",
      5.53 + rand() * 0.76,
      3.45 + rand() * 0.36,
      0.85 + rand() * 0.21,
    );
  }
}

export function gardenSpace(p: Plant) {
  const [u, v] = project(p.x, p.z);
  const type = p.type === "median" ? "cypress" : p.type;
  // Leave the northern drive clear of volunteers. The two single rows
  // have their own trees growing in the strip behind the wheel stops.
  if (u > 3175 && u < 3410 && v > 1247 && v < 1405 && (p.type === "rain" || p.type === "cypress"))
    return false;
  if (type === "rain" && u > 1310 && u < 1410 && v > 1268 && v < 1415) return false;
  if (type === "forest") {
    // Preserve the apron and the pass behind the last green-tile wing.
    return !(u < 1415 && v > 1202 + 0.238 * (u - 866));
  }
  if (Math.hypot(p.x - fitness.x, p.z - fitness.z) < 8.73) return false;
  const gate = inverse(sportsLane, p);
  if (gate.x > -26 && gate.x < 34 && Math.abs(gate.z + 34.28) < 16.39) return false;
  if (type === "flower" || (p.y > 5 && type === "bush")) return true;
  if (u > 788 && u < 1368 && v > 1284 && v < 1490) return false;
  if (u > 910 && u < 1095 && v > 1450 && v < 1641) return false;
  if (u > 2655 && u < 3098 && v > 1260 && v < 1774) return false;
  const rear = inverse(stand, p);
  if (
    type === "palm" &&
    rear.x > -57 &&
    rear.x < 94 &&
    rear.z > -4 &&
    rear.z < Math.min(34, 25 - 0.238 * rear.x)
  )
    return false;
  const court = inverse(activity, p);
  if (court.z > 36 && court.z < 108 && Math.abs(court.x) < 63) {
    for (const f of courts) {
      const q = inverse(f, p);
      if (Math.abs(q.z) < 2.12 && Math.abs(Math.abs(q.x) - f.width / 2) < 3.54) return false;
    }
  }
  if (type === "palm" && court.z > 28 && court.z < 115 && court.x > -56 && court.x < 83)
    return false;
  if (
    (type === "rain" || type === "cypress") &&
    court.x > 48 &&
    court.x < 74 &&
    court.z > -24 &&
    court.z < 22
  )
    return false;
  if (type === "palm" && court.z > -26 && court.z < 33 && court.x > 55 && court.x < 85)
    return false;
  if (type === "rain" && u > 3062 && u < 3197 && v > 1301 && v < 1453) return false;
  if ((type === "rain" || type === "palm") && u > 2245 && u < 2536 && v > 1411 && v < 1543)
    return false;
  if (type === "rain" && u > 2371 && u < 2564 && v > 1780 && v < 1905) return false;
  if (u > 2857 && u < 3304 && v > 1712 && v < 1919 && type === "rain") return false;
  if (u > 2112 && u < 2311 && v > 1050 && v < 1175 && type !== "cypress") return false;
  if (u > 2374 && u < 2658 && v > 1243 && v < 1379 && type !== "bush") return false;
  if (type === "rain" && u > 1938 && u < 2030 && v > 1799 && v < 1900 && p.size > 5) return false;
  if (type === "rain" && u > 2660 && u < 3115 && v > 1894 && v < 2248) return false;
  return true;
}

// Measure the actual wings instead of rejecting an entire courtyard.
export function meetsHostel(p: Plant) {
  if (p.type === "bush" || p.type === "flower") return false;
  for (const { base } of hostels) {
    const q = inverse(base, p);
    if (Math.abs(q.x) > 60 || Math.abs(q.z) > 38) continue;
    for (const part of hostelPlan(base).footprint) {
      const dx = Math.max(Math.abs(q.x - part.x) - part.w * 0.5, 0);
      const dz = Math.max(Math.abs(q.z - part.z) - part.d * 0.5, 0);
      if (dx * dx + dz * dz < (p.width * 1.02 + 0.51) ** 2) return true;
    }
  }
  return false;
}
