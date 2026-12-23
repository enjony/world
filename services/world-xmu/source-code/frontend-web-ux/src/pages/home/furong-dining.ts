import { courtLip } from "./furong-court";
import type { Campus } from "./campus";
import { GradedPaving } from "./graded-paving";
import { entranceArea } from "./campus-approaches";
import { buffet, lights, portal, table } from "./dining-rooms";
import { partition, rail, slab, stairFlight } from "./stairwell";

// The two corner galleries and open stair are visible in 芙蓉餐厅/02–03.
// The return, widths and dining-room layout are a reconstruction. Match the
// three exported slab tops, leaving window bands and the steel truss intact.

const floors = [0.625, 4.495, 8.745] as const;
const clay = "#ba715c";
export function furongRooms(c: Campus) {
  const { lot } = c;
  c.lot = "";
  entranceArea(c, "芙蓉餐厅", "Furong Dining Hall", 1.9, 7.4, 36.6, 77.5);
  const [first, second, third] = floors;
  // Follow the square paving in the XMU Catering view. Stop before the
  // traffic lane, keep the curb below one step, and leave the shop separate.
  const court = new GradedPaving(c);
  court.box(1.75, 0.013, 35.75, 37.24, 0.058, 11.57, "#a1a294");
  for (let j = -2; j < 4; j++) {
    const v = 34.75 + j * 2;
    court.box(1.75, 0.044, v + 1, 37.23, 0.012, 0.089, "#ded6bc");
    for (let i = 0; i < 18; i++) court.box(-15.25 + i * 2, 0.045, v, 0.39, 0.012, 0.39, "#d6cbb3");
  }
  for (let i = 0; i <= 18; i++)
    court.box(-16.25 + i * 2, 0.044, 35.74, 0.089, 0.012, 11.45, "#ded6bc");
  court.finish();
  slab(c, 1, first, [-10.17, 4.06, 11.36, courtLip], "#d1c8b5", 0.61);
  c.solid(-13.38, 17.45, 5.98, 13.67, 13);
  c.solid(-18.34, -26.23, 5.62, 10.18, 13);
  c.solid(12.09, 22.94, 15.85, 23.84, 13);
  for (const u of [-10.22, 4.19]) c.solid(u, 34.37, 0.93, 0.98, 13.36);
  // Preserve the daylight court. The right-hand half of the second-floor
  // landing is the foot of the return. The third-floor bridge runs back
  // beside the well, directly over the first flight.
  const w = 3.34;
  stairFlight(c, 1, -1.83, 29.46, 20.7, w, first, second, 22);
  slab(c, 2, second, [-3.55, 4.12, 11.33, 20.7], "#d5cdbd", 0.36);
  stairFlight(c, 2, 1.86, 20.7, 29.58, w, second, third, 24);
  slab(c, 3, third, [-3.55, 0.17, 11.33, 29.58], "#d8cdbc", 0.36);
  slab(c, 3, third, [-3.55, 4.12, 29.58, 33.43], "#d8cdbc", 0.36);
  rail(c, second, -3.47, 16.04, 9.28);
  rail(c, third, -3.47, 22.4, 21.98);
  rail(c, third, 0.1, 20.47, 18.19);
  rail(c, third, 0.28, 33.35, 7.52, true);
  for (const z of [14.18, 19.96, 32.91]) {
    c.box(-3.56, 4.58, z, 0.34, 8.2, 0.36, "#dfd9cb");
    c.solid(-3.56, z, 0.34, 0.36, 9);
  }
  // The upper gallery is visible from the square. Recess the landing
  // sign below its rail so it cannot hide the next flight.
  c.box(0.22, third - 0.29, 33.38, 7.55, 0.69, 0.21, "#e5dfd3");
  c.sign("芙 蓉 小 吃 城", 0.22, third - 0.29, 33.496, 4.53, 0.57, "#e5dfd3", "#933c29");
  // The second flight faces away from visitors arriving on 2F. Mark
  // that turn before it comes into view, and the gallery from the top.
  c.box(-1.92, second + 2.71, 11.53, 3.38, 0.68, 0.13, "#75382c");
  c.sign("3F  右转上楼 →", -1.92, second + 2.71, 11.606, 3.28, 0.56, "#913c2c", "#fff1d0");
  c.box(-0.32, third + 0.64, 33.26, 3.48, 0.63, 0.087, "#75382c");
  c.sign("3F  过连廊 →", -0.32, third + 0.64, 33.206, 3.35, 0.54, "#913c2c", "#fff1d0", Math.PI);
  // Cold light under the clerestory, warm red brick and the paired arcades.
  for (const [u, v, y, label, direction] of [
    [-1.83, 29.37, first, "↑  2F  面食", 0],
    [-4.83, 29.37, first, "←  1F  餐厅", 0],
    [1.86, 20.52, second, "↑  3F  芙蓉小吃", Math.PI],
    [1.86, 29.54, third, "↓  2F  下楼", 0],
  ] as const) {
    const s = direction === 0 ? 1 : -1;
    c.box(u + 1.44 * s, y + 1.11, v, 0.07, 1.66, 0.08, "#565447");
    c.box(u + 1.48 * s, y + 1.76, v, 1.63, 0.49, 0.1, "#75382c");
    c.sign(
      label,
      u + 1.48 * s,
      y + 1.76,
      v + s * 0.063,
      1.56,
      0.39,
      "#913c2c",
      "#fff1d0",
      direction,
    );
  }
  // Columns and outer walls close the old solid box without sealing the
  // three different entrances. The shop and service wings remain separate.
  for (const [l, r, b, f] of [
    [-16.2, -15.88, -31.1, 11.37],
    [19.68, 20, -31.1, 11.37],
    [-16.2, 20, -31.1, -30.76],
    [-16.19, -10.08, 11.03, 11.34],
    [4, 20, 11.03, 11.34],
  ] as const) {
    c.box((l + r) / 2, 6.52, (b + f) / 2, r - l, 13.04, f - b, clay);
    c.solid((l + r) / 2, (b + f) / 2, r - l, f - b, 13.04);
  }
  // The slope behind the east wall reaches 20 cm above 1F under the
  // windows. A deep window seat covers the bank inside the brickwork.
  partition(c, [18.08, 19.72, -30.8, 11.08], first - 0.08, first + 0.39, "#a68d71");
  c.box(18.9, first + 0.43, -9.86, 1.68, 0.08, 41.88, "#cbac7e");
  for (let i = 0; i < 6; i++)
    c.box(18.49, first + 0.51, -26.5 + 6.49 * i, 0.73, 0.09, 4.74, "#993d32");
  for (const [i, y] of floors.entries()) {
    const level = (i + 1) as 1 | 2 | 3;
    const ceiling = [3.905, 8.155, 12.485][i]!;
    slab(c, level, y, [-16, 19.82, -30.84, 11.4], "#d6ceba", 0.075);
    const color = ["#923a2b", "#345d59", "#9a4c29"][i]!;
    const door = [-6.94, 1.81, -1.78][i]!;
    portal(
      c,
      y,
      ceiling,
      door,
      11.27,
      -10.18,
      4.15,
      ["1F  芙蓉餐厅", "2F  芙蓉餐厅", "3F  芙蓉小吃"][i]!,
      clay,
    );
    for (const u of [-15.68, 19.52]) {
      for (let j = 0; j < 6; j++) {
        const v = -26.5 + 6.49 * j;
        c.box(u, y + 1.68, v, 0.11, 1.78, 4.95, "#667e7e");
        c.box(u, y + 0.75, v, 0.25, 0.13, 5.27, "#dfd7c7");
        for (const s of [-1, 1]) c.box(u, y + 1.67, v + 1.16 * s, 0.18, 1.86, 0.067, "#c4b59e");
      }
    }
    for (const u of [-10.8, 0.1, 11.34]) {
      for (const v of [-18.2, -7, 4.3]) {
        partition(c, [u - 0.26, u + 0.26, v - 0.26, v + 0.26], y, ceiling, "#ded2bc");
        c.box(u, y + 0.55, v, 0.55, 1.08, 0.55, color);
      }
    }
    const menus = [
      ["大众菜", "烧腊", "点心", "四果汤"],
      ["河南烩面", "砂锅", "黄焖鸡", "铁板面"],
      ["沙茶面", "风味小吃", "扁食", "甜汤"],
    ][i]!;
    for (let j = 0; j < 4; j++) buffet(c, -9.5 + j * 7.45, y, -27, 7.32, menus[j]!, color);
    for (const u of [-13.13, -9.03, -4.34, 4.92, 9.03, 14.64]) {
      for (const v of [-19.74, -15.42, -11.14, -5.12, -0.61, 3.7]) table(c, u, y, v, color);
      for (const v of [-22, -13.3, -4.6, 4.1]) lights(c, ceiling, u, v, 2.64);
    }
    // A clear central aisle and a cross aisle along the entry wall.
    for (const u of [-6.86, 1.84]) c.box(u, y + 0.003, -7, 2.05, 0.006, 35, "#c4b89e");
    c.box(1.82, y + 0.007, 7.6, 34.91, 0.007, 1.94, "#c4b89e");
    c.sign(
      ["芙蓉餐厅  ·  一层", "面食  ·  二层", "芙蓉小吃  ·  三层"][i]!,
      1.7,
      y + 2.69,
      -30.74,
      10,
      0.77,
      color,
      "#ffeccb",
    );
  }
  c.lot = lot;
}
