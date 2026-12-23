import { science, southStair } from "./science-plan";

// Spawn on the public approach in the entrance's own frame. The map label,
// photo tour and walk button must not put visitors on the rear service wall.
function start(x: number, z: number, yaw: number, u: number, v: number, pitch: number) {
  const sx = x + u * Math.cos(yaw) + v * Math.sin(yaw);
  const sz = z - u * Math.sin(yaw) + v * Math.cos(yaw);
  return [{ x: sx, z: sz }, -yaw, pitch] as const;
}
export const stairStarts: Record<string, ReturnType<typeof start>> = {
  联兴楼: start(-566.3, 37.15, -0.3267, -11.675, 10.2, -0.13),
  海韵实验楼: start(847, 416, -0.09, 0, 9.3, -0.12),
  科学艺术中心: start(science.x, science.z, science.yaw, 0, science.start, -0.14),
  "科学艺术中心 · 二楼侧梯": start(
    southStair.x,
    southStair.z,
    southStair.yaw,
    southStair.u,
    southStair.start,
    -0.16,
  ),
  芙蓉餐厅: start(-270.1, -145.3, 0.346, -1.83, 44, -0.11),
  颂恩楼: start(-757, -337, 1.16, 0, 42, -0.17),
  勤业餐厅: start(-462, -411, Math.PI / 2 - 0.4, -16.93, 20.3, -0.16),
  明培体育馆: start(-1140, -234, -0.42, 14.4, 30, -0.17),
  王清明游泳馆: start(-1240, -150, Math.PI / 2 - 0.54, 0, 19, -0.09),
  自钦楼: start(-492, -141, 0.25, 0, 14, -0.11),
  思明校区图书馆总馆: start(-834, -448, 0, 0, 14.7, -0.13),
};
const pins: Record<string, string> = {
  b382436: "联兴楼",
  b390022: "海韵实验楼",
  b382472: "自钦楼",
  b382413: "思明校区图书馆总馆",
  b382415: "科学艺术中心",
  "science-side": "科学艺术中心 · 二楼侧梯",
  b389962: "芙蓉餐厅",
  p389982: "芙蓉餐厅",
  b377588: "颂恩楼",
  b382489: "勤业餐厅",
  p382496: "勤业餐厅",
  b380564: "明培体育馆",
  b380561: "王清明游泳馆",
};
export function stairVisit(key: string) {
  const site = stairStarts[pins[key] ?? ""];
  if (!site) return;
  const [{ x, z }, yaw] = site;
  return { walk: [x, z], look: [x + 8 * Math.sin(yaw), z - 8 * Math.cos(yaw)] };
}
