import type { Campus } from "./campus";
import { approach, gradeAt, entranceArea } from "./campus-approaches";
import { walks } from "./walk-surfaces";

// The original Blender flights use overlapping treads. Register from the
// foremost nosing of each course, then close only the gap below the lowest.
export function songenStairs(c: Campus) {
  const a = walks(c),
    base = c.base!,
    lot = c.lot;
  c.lot = "";
  entranceArea(c, "颂恩楼", "Song'en Hall", 0, 30, 77, 32);
  const front = 28.83 + 0.332 * 23 + 0.033;
  approach(c, 0, front, front + 1.55, 74.88, base, 4, "#aea28f");
  a.flight(c, 0, front, 74.88, 0.332, 24, base + 4.14, 0.1725);
  a.landing(c, 0, 21.69, 76.6, 13.68, base + 4.14);
  c.solid(0, 17.18, 7.24, 4.36, 10);
  c.solid(0, 15.05, 18.69, 1.42, 10);
  for (const s of [-1, 1]) {
    c.solid(s * 8.81, 24.68, 4.78, 0.97, 13);
    c.solid(s * 10.99, 20.33, 0.58, 8.03, 9);
    for (const u of [15.64, 28.75]) c.solid(s * u, 31.43, 2.67, 2.76, 6.94);
  }
  c.lot = lot;
}

export function redStairs(c: Campus) {
  const a = walks(c),
    base = c.base!,
    lot = c.lot;
  c.lot = "";
  entranceArea(c, "明培体育馆", "Mingpei Gymnasium", 0, 24, 43, 20);
  for (const x of [-14.4, 14.4]) {
    approach(c, x, 26.3625, 27.4, 7.6, base, 3, "#944b39");
    for (let i = 0; i < 2; i++) {
      const front = 26.3625 - i * 4.12;
      const top = base + 2.18 * (i + 1);
      a.flight(c, x, front, 7.57, 0.29, 12, top, 4.36 / 24);
      a.landing(c, x, front - 3.8, 7.57, 0.675, top);
    }
    for (const side of [-1, 1]) c.solid(x + side * 3.91, 22.28, 0.38, 8.25, 5.43);
  }
  a.landing(c, 0, 16.34, 41.9, 3.73, base + 4.36);
  // The original uninterrupted advertising fascia crossed both landings.
  for (const [x, w] of [
    [0, 21.06],
    [-19.76, 2.48],
    [19.76, 2.48],
  ] as const) {
    c.box(x, 4.82, 18.1, w, 1.38, 0.32, "#e8e5da");
    c.solid(x, 18.1, w, 0.32, 5.53);
  }
  c.lot = lot;
}

export function qinyeStairs(c: Campus) {
  const a = walks(c),
    lot = c.lot,
    base = c.base!;
  const { ox, oz, axis } = c;
  c.lot = "";
  entranceArea(c, "勤业餐厅", "Qinye Dining Hall", 12.4, 16, 20, 10);
  a.landing(c, 7.1, 16.71, 2.86, 4.36, base + 4.04);
  c.place(ox, oz, axis + Math.PI / 2);
  const front = 8.66 + 19 * 0.398 + 0.205;
  approach(c, -16.93, front, front + 0.69, 3.75, base + 0.155, 2, "#b4ab99");
  a.flight(c, -16.93, front, 3.75, 0.398, 20, base + 4.05, 0.195);
  c.solid(-18.72, 12.44, 0.41, 8.02, 4.9);
  c.place(ox, oz, axis);
  c.lot = lot;
}

// The door frame and collision plane meet the same elevated sill.
export const poolEntry = { sill: 0.91, glass: 11.84 };

export function poolStairs(c: Campus) {
  const a = walks(c),
    lot = c.lot,
    base = c.base!;
  c.lot = "";
  entranceArea(c, "王清明游泳馆", "Wang Qingming Pool", 0, 16, 21, 12);
  // 王清明游泳馆/02 shows a lower road and a railing on each side.
  // Fit the short climb to the smaller height difference on the game map.
  approach(c, 0, 13.89, 16.79, 9.67, base + poolEntry.sill, 7, "#a7a198");
  c.support(0, poolEntry.sill - 0.45, 12.52, 9.71, 0.9, 2.75, "#bdafa0");
  a.landing(c, 0, 12.52, 9.71, 2.75, base + poolEntry.sill);
  for (const u of [-4.72, 4.72]) {
    c.solid(u, 14.28, 0.17, 5.03, 2.1);
    for (let i = 0; i < 9; i++) {
      const v = 12.8 + i * 0.49,
        y = poolEntry.sill - Math.max(0, v - 13.89) * 0.31;
      c.box(u, y + 0.41, v, 0.064, 0.96, 0.064, "#5e6160");
    }
    c.box(u, 1.8, 12.71, 0.078, 0.078, 2.39, "#5e6160");
    c.box(u, 1.35, 15.34, 0.079, 0.079, 3.06, "#5e6160", 0, 0, 0.302);
  }
  c.solid(0, poolEntry.glass, 10.08, 0.48, 7.12);
  c.lot = lot;
}

export function teachingStairs(c: Campus) {
  const { lot, base } = c;
  const a = walks(c);
  c.lot = "";
  c.base = gradeAt(c, -0.62, -23.6);
  entranceArea(c, "海韵园台阶", "Haiyun Terrace", 0, -18, 22, 18);
  const top = c.base + 2.965;
  a.landing(c, -0.62, -23.6, 22.1, 6.2, top);
  // Both flights share the top plane even on the diagonal hillside.
  for (const u of [-6.23, 5.03]) {
    approach(c, u, -20.5, -14.03, 3.66, top, 17, "#bcb3a4", (v, h, run) => {
      for (const s of [-1, 1])
        c.box(u + s * 1.77, h + 0.175, v, 0.19, 0.41, run + 0.001, "#ece8df");
    });
    for (const s of [-1, 1]) c.solid(u + s * 1.77, -17.26, 0.19, 6.47, 3.6);
  }
  c.lot = lot;
  c.base = base;
}
