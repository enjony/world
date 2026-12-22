// Dimensions and orientation are local estimates from the campus illustration,
// ground views and mapped access road, not a cadastral survey. East is +x.
export type Block = [number, number, number, number, number]; // centre x/z, heading, width, depth
export const masterResidences: Block[] = [
  [892, -270, 0.644, 58, 16],
  [960, -322, 0.644, 58, 16],
  [961, -211, 0.644 + Math.PI, 58, 16],
  [1028, -257, 0.644 + Math.PI, 58, 16],
  [856, -396, 0.18, 55, 15],
  [923, -414, 0.18, 55, 15],
  [994, -424, 0.18, 55, 15],
  [1070, -365, -0.84, 52, 16],
  [1037, -146, -0.55, 53, 16],
  [1137, -221, -0.84 + Math.PI, 58, 16],
  [1192, -264, -0.84 + Math.PI, 55, 16],
  [841, -449, 0.2, 53, 16],
  [933, -467, 0.2, 54, 16],
  [1008, -481, 0.2, 54, 16],
  [772, -432, 0.18, 46, 14],
  [738, -362, 0.18, 40, 14],
  [1090, -100, -0.49, 54, 16],
];
export const masterStaff: Block[] = [
  [1090, -559, 0.12, 48, 21],
  [1165, -569, 0.12, 53, 23],
  [1217, -480, -1.38, 50, 22],
  [1112, -451, -0.1, 48, 21],
  [1032, -529, 1.32, 42, 21],
  [1200, -677, 0.12, 50, 22],
];
// The original GLB and campus viewer keep the master placements. Move the
// game lots as units so the façades, roofs, paths and collision volumes agree.
// School housing along ways 127162237 and 127162568 is set back from the
// bends. Check the two sides of every north district road when moving a lot.
function relocate([, , yaw, width, depth]: Block, x: number, z: number): Block {
  return [x, z, yaw, width, depth];
}
export const residencePlan = masterResidences.slice();
residencePlan[3] = relocate(masterResidences[3]!, 1021, -255);
residencePlan[10] = relocate(masterResidences[10]!, 1201, -267);
// Rigid placements within the six existing game lots. Estimate the long
// axes from aerial roof rows. Keep the residential streets and the internal
// lane free, including the swept area of balconies and entrance planting.
const staffSites: [number, number, number][] = [
  [1114, -648, 0.53],
  [1171, -547, 0.535],
  [1195, -492, 0.535],
  [1096, -465, 0.535],
  [1024, -538, 1.32],
  [1224, -607, 0.535],
];
export const staffPlan: Block[] = masterStaff.map(([, , , w, d], i) => [...staffSites[i]!, w, d]);

// The teaching precinct is west of way 127162296. Crosswalk, gate and
// foyer run east to west, approximately 7.6 degrees south of east looking out.
// See data/survey/haiyun-gate/ for the image and road cross-check.
export const teachingGate = { x: 952, z: 475, yaw: Math.PI / 2 - 0.133 };
export const academics: Block[] = [
  [847, 395, -0.09, 53, 40],
  // The inscribed gable is the east end of the three south wings.
  [906, 486, Math.PI / 2 - 0.21, 20, 30],
  [873, 479, Math.PI / 2 - 0.21, 20, 30],
  [840, 472, Math.PI / 2 - 0.21, 20, 30],
  [908, 429, -0.09, 54, 38],
  [778, 400, -0.043, 53, 32],
];
export const eastPaths: [number, number][][] = [
  [
    [833, -188],
    [853, -158],
    [935, -157],
    [972, -179],
    [1021, -211],
    [1053, -235],
  ],
  [
    [856, -191],
    [818, -254],
    [816, -299],
    [858, -336],
    [935, -389],
    [1008, -379],
    [1020, -335],
    [1004, -301],
  ],
  [
    // Thread the gap between residences 6 and 7, then pass west of the
    // first staff block. Join OSM 127162568 through the north gate.
    [935, -389],
    [956, -403],
    [958, -429],
    [969, -449],
    [1002, -453],
    [1068, -483],
    [1056, -539],
    [1056, -580],
    [1073, -605],
    [1138, -619],
    [1126, -585],
    [1128, -549],
    [1132, -529],
    [1154, -490],
    [1155, -448],
    [1161.2, -425.8],
    [1167.5, -415.1],
    [1172, -407.4],
    [1168.1, -387.8],
    [1119, -347],
    [1080, -330],
    [1063, -317],
    [1056, -295],
    [1055, -282],
  ],
  [
    [894, -132],
    [946, -109],
    [990, -64],
    [950, -5],
    [893, 5],
  ],
  [
    [968.3, 476.9],
    [952, 475],
    [943, 473.8],
    [936, 462],
    [924, 458],
    [894, 453],
    [859, 444],
    [809, 432],
    [713, 431],
  ],
  [
    [717, 225],
    [735, 282],
    [798, 337],
    [869, 348],
    [940, 337],
    [973, 310],
  ],
  [
    [809, 432],
    [809, 387],
    [816, 342],
  ],
  [
    [873, 448],
    // Keep the bend between the two laboratory wings clear of the
    // projecting north-east corner of building 451482426.
    [878, 399],
    [884.5, 381],
    [888, 346],
  ],
];
export function blockOutline([x, z, r, w, d]: Block): [number, number][] {
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => [
    x + (a! * w * Math.cos(r) + b! * d * Math.sin(r)) / 2,
    z + (b! * d * Math.cos(r) - a! * w * Math.sin(r)) / 2,
  ]);
}
export const coastalHousing: Block[] = [
  [16, 196, 0.03, 37, 13],
  [70, 194, 0.03, 37, 13],
  [124, 190, 0.03, 37, 13],
  [13, 144, 0.03, 37, 13],
  [68, 142, 0.03, 37, 13],
  [121, 137, 0.03, 37, 13],
  [-66, 160, -0.12, 36, 13],
  [-62, 115, -0.12, 36, 13],
];
