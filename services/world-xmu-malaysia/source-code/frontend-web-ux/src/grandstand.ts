import { stand } from "./athletics";
import { along, local, type Point } from "./survey";

// The eleven roof supports visible from the pitch and the five rooms
// on the back elevation have independent rhythms. The double bay below
// the scorer is flanked by two pairs of projecting, flat-roofed rooms.
export const serviceRooms = [
  { x: -23.86, width: 7.82 },
  { x: -13.09, width: 8.19 },
  { x: 0, width: 13.36 },
  { x: 14.19, width: 8.19 },
  { x: 25.14, width: 7.82 },
];
export const rearWall = 3.15,
  roomFace = 5.13,
  roomRoof = 3.12;

// The white legs and curved grey return at the west end of the stand
// are visible in the university plan. Treat it as a covered approach.
// Use the same cross sections for the roof, pavement, posts and clearance.
const line = [
  { x: -58.01, z: -7.27, r: 1.26 },
  { x: -54.69, z: -5.37, r: 1.71 },
  { x: -49.8, z: -3.47, r: 1.85 },
  { x: -44.76, z: -2.24, r: 1.85 },
  { x: -40.37, z: -1.69, r: 1.46 },
  { x: -37.83, z: -1.75, r: 1.32 },
  { x: -36.34, z: -0.95, r: 1.16 },
  { x: -36.33, z: 1.47, r: 1.16 },
  { x: -35.83, z: 3.66, r: 1.22 },
  { x: -33.87, z: 4.65, r: 1.39 },
  { x: -31.62, z: 4.49, r: 1.22 },
  { x: -27.88, z: 4.31, r: 1.09 },
];
export const passageRoof = 3.32;
export const westPassage = line.map(({ x, z, r }, i) => {
  const a = line[Math.max(0, i - 1)]!,
    b = line[Math.min(line.length - 1, i + 1)]!;
  const { yaw } = along(a, b);
  const frame = { x, z, yaw };
  const at = (k: number) => local(frame, 0, k);
  const legs: Point[] =
    i === 6 || i === 8 || i === line.length - 1 ? [] : [at(r - 0.2), at(0.2 - r)];
  return { frame, r, legs, centre: local(stand, x, z), near: at(r), far: at(-r) };
});
