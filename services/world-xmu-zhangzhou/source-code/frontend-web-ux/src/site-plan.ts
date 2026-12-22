import { local, wings, type Pose } from "./survey";

// Estimated landscape islands on the flat campus courts. Keep the
// retaining edges, roots, seats and navigable gaps in the same frame.
type Garden = Pose & {
  w: number;
  d: number;
  h: number;
  species: "palm" | "bay" | "laurel" | "topiary";
  count: number;
  size: number;
};
export const islands: Garden[] = [];
export const seats: Pose[] = [];
export const lamps: Pose[] = [];
function strip(
  p: Pose,
  x: number,
  z: number,
  w: number,
  d: number,
  species: Garden["species"],
  count: number,
  size: number,
  yaw = 0,
  h = 0.21,
) {
  islands.push({ ...local(p, x, z), yaw: p.yaw + yaw, w, d, species, count, size, h });
}
function bench(p: Pose, x: number, z: number, yaw = 0) {
  seats.push({ ...local(p, x, z), yaw: p.yaw + yaw });
}
function light(p: Pose, x: number, z: number) {
  lamps.push({ ...local(p, x, z), yaw: p.yaw });
}

const gym = wings.find((p) => p.kind === "gym")!;
const across = Math.PI / 2;
for (const s of [-1, 1]) {
  // Short palm rows and light-green hedges wrap the open colonnade in photo 22.
  for (const k of [-1, 1]) {
    strip(gym, k * 23.7, s * 31.28, 32.42, 2.88, "palm", 5, 3.72);
    light(gym, k * 6.03, s * 31.83);
  }
  strip(gym, s * 46.24, s * 20.05, 10.34, 3.42, "laurel", 2, 5.24, across);
  strip(gym, s * 51.84, s * 10.19, 8.16, 2.34, "palm", 2, 3.91, across);
  bench(gym, s * 51.93, s * 4.38, s * across);
  light(gym, s * 52.1, -s * 20);
}
const humanities = { x: 283, z: -143, yaw: 0.028 },
  science = { x: 84, z: -225, yaw: 0.38 };
const dining = { x: -524, z: 31, yaw: -0.1 },
  union = { x: 669, z: -447, yaw: 1.61 };
const quarters = { x: 868, z: -268, yaw: -0.67 },
  faculty = { x: -1012, z: 13, yaw: 0.3 };
for (const s of [-1, 1]) {
  strip(humanities, 13.66 * s, -30.5, 13.71, 2.77, "topiary", 4, 2.17);
  strip(humanities, 12.91 * s, -40.59, 10.43, 2.13, "palm", 2, 6.1);
  bench(humanities, 10.11 * s, -28.31);
  light(humanities, 6.11 * s, -30.59);
  strip(dining, 11.13 * s, -16.48, 9.42, 2.43, "palm", 2, 4.95, s * 0.17);
  light(dining, 5.52 * s, -16.36);
  bench(dining, 9.33 * s, -14.31, s * 0.17);
  strip(union, 12.86 * s, -22.52, 9.59, 2.86, "laurel", 2, 5.96, across);
  bench(union, 10.63 * s, -22.63, -s * across);
  light(union, 12.99 * s, -16.63);
}
strip(science, 9.4, -39.52, 13.52, 2.62, "topiary", 3, 2.19, 0.24);
strip(science, -12.02, -37.63, 13.47, 2.17, "palm", 3, 5.61, -0.09);
bench(science, -6.59, -34.61, -0.09);
light(science, -4.61, -36.54);
light(science, 16.47, -40.79);
strip(quarters, -7.38, -16.28, 9.28, 2.51, "laurel", 2, 4.92, 0.66);
strip(quarters, 11.41, -16.41, 8.52, 2.43, "topiary", 3, 2.09, -0.81);
bench(quarters, -6.71, -14.36, 0.66);
light(quarters, 4.66, -15.19);
strip(faculty, 7.58, -22.79, 12.92, 2.83, "bay", 2, 6.31, 0.31);
strip(faculty, 13.21, -8.48, 7.6, 2.64, "palm", 2, 4.67, across);
bench(faculty, 10.72, -9.36, -across);
light(faculty, 10.92, -6.13);

// Keep both cross passages and the ends clear of the shaded garden beds.
for (const side of [-1, 1]) {
  const cloister = { x: side * 51, z: -8.48, yaw: 0 };
  strip(cloister, 0, -6.82, 11.78, 2.42, "laurel", 2, 5.47);
  strip(cloister, 0, 7.62, 10.54, 2.56, "bay", 2, 5.83);
}
