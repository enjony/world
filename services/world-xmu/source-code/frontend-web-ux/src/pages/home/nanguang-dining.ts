import { entranceArea } from "./campus-approaches";
import type { Campus } from "./campus";
import { walks } from "./walk-surfaces";
import { canteen } from "./nanguang-plan";
import { buffet, lights, table } from "./dining-rooms";
import { partition, rail, slab, stairFlight } from "./stairwell";

const lime = "#e7dec8",
  red = "#983f2f",
  green = "#37625b";
export function nanguangRooms(c: Campus, doorway: number) {
  entranceArea(c, "南光餐厅", "Nanguang Dining Hall", 0, -16, 18.3, 57);
  const { rise } = canteen;
  const first = 2 * rise,
    second = first + 5.25,
    mid = (first + second) / 2;
  const half = 8.84;
  // The public opening ends at the first lintel. Keep the upper camera
  // inside the building when turning away from the street-facing windows.
  walks(c).wall(c, 0, 0.096, 2 * doorway, 0.35, c.base! + 3.08, c.base! + 11.84);
  // OSM 154987224. Retain the narrower service wing beyond the dining room.
  for (const s of [-1, 1]) {
    c.box(s * half, 5.79, -22.06, 0.36, 11.83, 44.2, lime);
    c.solid(s * half, -22.06, 0.36, 44.2, 12);
  }
  c.box(0.02, 5.8, -43.7, 17.74, 11.75, 1.04, lime);
  c.solid(0.02, -43.7, 17.74, 1.04, 12);
  c.box(3.62, 5.73, -59.61, 10.97, 11.79, 31.62, "#b37853");
  c.solid(3.62, -59.61, 10.97, 31.62, 12);
  c.rooftop = true;
  c.box(0.014, 11.6, -22.03, 17.87, 0.24, 44.16, "#b89276");
  c.box(3.62, 11.63, -59.61, 11.13, 0.24, 31.74, "#b89276");
  c.rooftop = false;
  slab(c, 1, first, [-8.78, 8.78, -43.31, 0.1], "#d2be9f", 0.64);
  // The exact well position is inferred. The two 15-riser flights share
  // a level landing inside the east gable. Keep both upper floor cuts open.
  const foot = -6.42,
    turn = -11.82,
    end = -15.24;
  for (const bounds of [
    [-8.78, 8.78, -43.3, end],
    [-8.78, -1.82, end, foot],
    [5.41, 8.78, end, foot],
    [-8.78, 8.78, foot, 0.01],
  ] as const)
    slab(c, 2, second, [...bounds], "#d4c8af", 0.31);
  stairFlight(c, 1, 0, foot, turn, 3.42, first, mid, 15);
  slab(c, 1, mid, [-1.82, 5.41, end, turn], "#c5bcaa", 0.24, true);
  partition(c, [-1.82, 5.41, end, turn], first, mid - 0.24, "#c8b796");
  stairFlight(c, 2, 3.6, turn, foot, 3.42, mid, second, 15);
  rail(c, mid, 1.8, end + 0.07, 7.11, true);
  for (const u of [-1.74, 5.33]) {
    rail(c, mid, u, (turn + end) / 2, turn - end);
    rail(c, second, u, (foot + end) / 2, foot - end);
  }
  rail(c, second, 1.8, end - 0.01, 7.18, true);
  rail(c, second, 0.02, foot + 0.04, 3.56, true);
  // Suspend the sign from the slab. The left aisle leads to the first
  // floor dining room and must stay clear beside the bottom landing.
  for (const [x, text] of [
    [-3.08, "1F  餐厅 ↑"],
    [0, "↑ 2F  上楼"],
  ] as const) {
    for (const side of [-1, 1])
      c.box(x + side * 0.84, first + 3.94, foot + 0.18, 0.035, 2.02, 0.035, "#465657");
    c.box(x, first + 2.71, foot + 0.18, 2.46, 0.64, 0.08, green);
    c.sign(text, x, first + 2.71, foot + 0.237, 2.38, 0.56, green, "#fff7de");
  }
  // Put each direction above the arriving flight. At phone width a
  // central sign loses its far arrow and the helmet covers the near one.
  for (const [x, text] of [
    [0, "2F 上楼 →"],
    [3.6, "← 1F 下楼"],
  ] as const) {
    c.box(x, mid + 2.65, end + 0.08, 2.36, 0.56, 0.1, green);
    c.sign(text, x, mid + 2.65, end + 0.14, 2.25, 0.51, green, "#fff7de");
  }
  c.sign("1F  ↓  出口", 0.11, second + 1.25, foot + 0.09, 2.33, 0.54, green, "#fff7de");
  c.box(0.11, second + 1.25, foot + 0.02, 2.42, 0.62, 0.093, green);
  for (const [level, y, ceiling, color] of [
    [1, first, second - 0.31, red],
    [2, second, 11.48, green],
  ] as const) {
    const menu = level === 1 ? ["早点", "大众菜", "糕点"] : ["热菜", "面食", "汤品"];
    for (let i = 0; i < 3; i++) buffet(c, -5.4 + i * 5.4, y, -40.77, 5.33, menu[i]!, color);
    for (const s of [-1, 1]) {
      const u = s * 8.56;
      for (let j = 0; j < 8; j++) {
        const v = -3.9 - 5.09 * j;
        c.box(u, y + 2.33, v, 0.075, 2.68, 3.21, "#60797a");
        c.box(u, y + 0.95, v, 0.23, 0.15, 3.43, "#f3e6c3");
        c.box(u, y + 2.16, v, 0.12, 0.074, 3.28, lime);
        c.box(u, y + 2.33, v, 0.12, 2.67, 0.071, lime);
      }
      c.box(u, y + 0.35, -21.45, 0.12, 0.7, 42.78, "#9d664a");
    }
    for (const u of [-6.25, -2.37, 2.37, 6.25])
      for (const v of [-18.02, -22.3, -26.58, -30.86, -35.14]) table(c, u, y, v, color);
    for (const u of [-5.33, 0, 5.33])
      for (const v of [-4.61, -18.52, -26.98, -35.44]) lights(c, ceiling, u, v, 2.31);
    for (const v of [-15.8, -28.69, -37.7])
      for (const u of [-4.48, 4.48]) {
        partition(c, [u - 0.27, u + 0.27, v - 0.27, v + 0.27], y, ceiling, lime);
        c.box(u, y + 0.73, v, 0.57, 1.46, 0.57, "#a06744");
        c.box(u, ceiling - 0.16, v, 0.85, 0.32, 0.85, "#d1c1a4");
      }
    c.sign(
      level === 1 ? "南光餐厅  ·  一楼" : "南光餐厅  ·  二楼",
      0,
      y + 3.58,
      -43.15,
      9,
      1.04,
      color,
      "#ffefd0",
    );
    c.sign(
      level === 1 ? "一楼  ·  出口" : "二楼  ·  南光餐厅",
      0,
      y + 3.49,
      -0.24,
      6.24,
      0.83,
      color,
      "#ffefd0",
      Math.PI,
    );
  }
}
