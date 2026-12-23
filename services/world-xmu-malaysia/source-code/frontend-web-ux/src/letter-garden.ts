import { distance, local, ly3, type Point } from "./survey";

// Bed centres in the dining terrace frame. The strokes have a real width
// and are shared by the soil below the shrubs and the plants themselves.
const line = (...points: [number, number][]) => points.map(([x, z]) => local(ly3, x, z));
const em = (x: number, z: number) =>
  line(
    [x, z + 6.54],
    [x, z],
    [x + 0.58, z],
    [x + 2.61, z + 6.33],
    [x + 4.74, z],
    [x + 5.25, z],
    [x + 5.25, z + 6.54],
  );
export const initials = [
  line([-8.12, 72.31], [-2.79, 78.94]),
  line([-2.92, 72.27], [-8.19, 78.95]),
  em(0.94, 72),
  line(
    [10.56, 71.79],
    [10.56, 76.16],
    [10.78, 77.47],
    [11.57, 78.05],
    [12.86, 78.32],
    [14.19, 78.05],
    [14.94, 77.34],
    [15.15, 76.28],
    [15.15, 71.67],
  ),
  em(19.41, 71.29),
];

// There is a small break for the crossing from the restaurant lawn.
export const borders = [
  line([-20.24, 61.08], [-17.76, 61.05], [3.17, 60.14]),
  line([5.14, 60.1], [30.42, 59.53]),
  line([-18.87, 64.08], [-18.42, 77.89]),
  line([29.93, 62.36], [30.41, 76.14]),
];
export const nearBank = (x: number) => 89.82 - 0.0093 * (x - 4) ** 2;
export const raisedBorder = Array.from({ length: 57 }, (_, i) => {
  const x = i - 22;
  return local(ly3, x, 52.12 + 0.00675 * (x - 5.16) ** 2);
});

export function spacing(points: Point[], step: number, place: (p: Point) => void) {
  let gap = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!,
      b = points[i]!,
      length = distance(a, b);
    while (gap < length) {
      place({ x: a.x + ((b.x - a.x) * gap) / length, z: a.z + ((b.z - a.z) * gap) / length });
      gap += step;
    }
    gap -= length;
  }
  if (gap < step * 0.6) place(points[points.length - 1]!);
}
