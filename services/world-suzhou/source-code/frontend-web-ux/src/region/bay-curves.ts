// West elevation stations. The sheet twists around its length so its
// short axis goes from near vertical at the wings to flat over the plaza.
// [south, west x, west height, east x, east height]
export type Station = [number, number, number, number, number];
export const low: Station[] = [
  [-253, -5, 28, -3, 29],
  [-229, -25, 17, -9, 32],
  [-192, -51, 25, -21, 36],
  [-146, -65, 30, -43, 40],
  [-106, -68, 31, -44, 42],
  [-76, -65, 30, -42, 41],
  [-43, -49, 24, -33, 35],
  [-24, -34, 16, -18, 26],
  [-10, -21, 10, -7, 16],
  [1, -9, 7, 6, 9],
  [14, 3, 6.8, 17, 7],
  [30, 13, 9, 27, 9.2],
  [50, 20, 14, 39, 14.5],
  [80, 31, 20, 52, 25],
  [126, 39, 24, 64, 34],
  [183, 36, 22, 64, 34],
  [214, 33, 23, 62, 33],
  [236, 31, 27, 34, 29],
];
export const high: Station[] = [
  [-246, -6, 27, -2, 26],
  [-230, -4, 28, 15, 19],
  [-200, -8, 32, 29, 18],
  [-161, -5, 33, 42, 22],
  [-120, 0, 33, 46, 20],
  [-90, 3, 34, 45, 24],
  [-56, -2, 36, 38, 31],
  [-32, -9, 37, 31, 36],
  [-9, -18, 36, 18, 35],
  [10, -25, 34, 6, 33],
  [38, -35, 33, -12, 30],
  [62, -50, 32, -39, 22],
  [101, -56, 30, -49, 9],
  [143, -56, 28, -50, 3],
  [175, -54, 30, -48, 5],
  [202, -45, 34, -40, 10],
  [224, -37, 38, -32, 15],
  [241, -26, 42, -23, 33],
];

export function section(points: Station[], i: number, t: number): Station {
  const a = points[Math.max(0, i - 1)]!,
    b = points[i]!,
    c = points[i + 1]!,
    d = points[Math.min(i + 2, points.length - 1)]!;
  return b.map((v, j) => {
    const w = c[j]!,
      m = (w - a[j]!) * 0.5,
      n = (d[j]! - v) * 0.5;
    return v + t * (m + t * (3 * (w - v) - 2 * m - n + t * (2 * (v - w) + m + n)));
  }) as Station;
}
