import type { Outline } from "./geography";

// Estimated aprons and short links not resolved in the OSM centre lines.
// Use the same curves for parking surfaces, grass clearance and wheels.
export const yardIn: Outline = [
  [72, 344],
  [92, 351],
  [109.1, 363.5],
  [101.9, 394.3],
  [94, 402],
  [75, 401],
  [44, 393],
];
export const yardOut: Outline = [
  [32.4, 387],
  [27, 380],
  [30.5, 359.4],
  [33.9, 343.5],
];
export const turnAtGym: Outline = [
  [-1081.2, -269.1],
  [-1101, -252],
  [-1110, -247],
  [-1116, -248],
  [-1118, -254],
  [-1114, -262],
  [-1104, -268],
  [-1081.2, -269.1],
];
export const turnAtFlats: Outline = [
  [1146.1, -184.8],
  [1138, -187.2],
  [1129, -180],
  [1131, -174],
  [1142, -174],
  [1150, -176],
  [1239, -82],
];
export const institute: Outline = [
  [1310, 68],
  [1235, 87],
  [1140, 76],
  [1097.3, 64.6],
];
export const teachingDrive: Outline = [
  [968.3, 476.9],
  [952, 475],
  [944.4, 474],
  [940.6, 461],
  [931, 457],
  [919, 455],
  [894, 453],
  [859, 444],
  [809, 432],
];
export const shuttleLots: Outline[] = [
  [...yardIn, ...yardOut, [33.2, 331.1]],
  turnAtGym,
  turnAtFlats,
  institute,
  teachingDrive,
  [
    [531.5, 255.6],
    [541, 230],
    [557, 227],
  ],
];
