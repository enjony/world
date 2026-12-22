import type { Block } from "./east-plan";

// Original, rounded game envelopes adapted to the available lanes. Upper
// floors and low parapets remain inside these bounds. The last two codes
// distinguish postdoctoral residences 3 and 4 from Haibin homes 03 and 04.
export type HaibinHome = [number, ...Block];
export const haibinHomes: HaibinHome[] = [
  [1, -96, 238, 0.09, 30, 11],
  [2, -53, 227.5, 0.24, 21, 10],
  [3, -22.5, 220, 0.24, 21, 10],
  [4, -6.5, 235, 0.25, 20, 10],
  [5, -27, 245, 0.24, 15, 9.7],
  [6, -60, 251, 0.22, 28, 11],
  [7, -34, 263.5, 0.2, 18, 10],
  [8, -13, 263.5, 0.18, 17.5, 10],
  [9, 16.5, 278, 0.13, 21, 10],
  [10, 43.5, 289, 0.13, 16, 10],
  [11, 29, 255, 0.18, 18.5, 11],
  [12, 48, 242, 0.19, 18.5, 10],
  [13, 31.5, 231.5, 0.21, 18, 10],
  [14, 13.5, 220.5, 0.1, 21, 10],
  [16, 97.5, 233.5, 0.136, 41, 11],
  [17, 85, 263, 0.14, 41, 11],
  [18, 76.5, 290.5, 0.153, 40, 11],
  [19, -49.5, 192.5, 0.25, 16, 10],
  [20, -28.5, 189, 0.25, 16, 10],
  [21, -9, 183, 0.24, 17, 11],
  [22, 13, 178, 0.24, 17, 11],
  [23, -51, 172.5, 0.235, 21, 11],
  [24, -28.5, 166.5, 0.25, 18, 10],
  [25, -4, 161, 0.25, 19, 11],
  [26, 23.5, 155, 0.21, 16, 10],
  [27, 50, 134, 0.22, 20, 11],
  [28, 85.5, 206.5, 0.205, 20, 11],
  [29, 109.5, 202.5, 0.205, 19, 11],
  [30, 69.5, 185.5, 0.21, 16, 10],
  [31, 88, 182.5, 0.21, 14, 10],
  [32, 106.5, 180, 0.21, 14, 10],
  [33, 125, 172, 0.21, 14, 10],
  [34, 70.5, 164, 0.2, 20, 10],
  [35, 94, 157, 0.22, 18, 10],
  [36, 115, 153, 0.22, 18, 10],
  [37, 136, 144.5, 0.23, 16, 10],
  [38, 101, 131.5, 0.21, 17, 10],
  [39, 125.5, 130, 0.21, 19, 10],
  [40, 64, 102, 0.23, 16, 10],
  [41, 32.5, 109, 0.23, 17, 11],
  [42, 1, 129.5, 0.23, 17, 11],
  [43, 59, 79, 0.22, 25, 10],
  [44, 28.5, 87, 0.22, 26, 10],
  [45, -1, 105, 0.23, 16, 11],
  [103, 88.5, 77, 0.18, 15, 10],
  [104, 94, 99, 0.18, 15, 10],
];
export const haibinLots: Block[] = haibinHomes.map(([, ...frame]) => frame);
export function homeName(n: number) {
  return n > 100 ? "博士后公寓" + (n - 100) : "海滨" + String(n).padStart(2, "0");
}
export const haibinNames = new Map(haibinHomes.map((home) => [homeName(home[0]), home]));

export function homeEntrance([n, x, z, a, , d]: HaibinHome) {
  const setback = d / 2 + (n === 14 ? 1.35 : 3.7);
  return [x - Math.sin(a) * setback, z - Math.cos(a) * setback];
}

const margins = haibinLots.map(([x, z, a, w, d]) => ({
  x,
  z,
  cos: Math.cos(a),
  sin: Math.sin(a),
  u: w / 2 + 3,
  v: d / 2 + 4.7,
}));
export function nearHaibinHome(x: number, z: number) {
  if (x < -116 || x > 150 || z < 65 || z > 304) return false;
  return margins.some((m) => {
    const u = x - m.x,
      v = z - m.z;
    return Math.abs(u * m.cos - v * m.sin) < m.u && Math.abs(u * m.sin + v * m.cos) < m.v;
  });
}
