import { towerForecourt } from "../places";
import type { Point } from "../survey";

// Survey-space walking positions, independent of the atlas camera. Aim at the
// entrance or viewing side of each complex, which can be far from its centre.
// Watch the tree canopies and check the entire third-person camera arm when
// moving a stop. The ordinary perimeter shots remain available for close-ups.
type Approach = [
  x: number,
  z: number,
  pitch: number,
  label: string,
  targetX?: number,
  targetZ?: number,
];
const approaches: Readonly<Record<string, Approach>> = {
  library: [0, 57.1, 0.431, "中轴广场"],
  "main-1-gate": [-154, 82.3, 0.284, "南翼券门"],
  "main-4-gate": [70.4, 63.6, 0.312, "北翼山墙"],
  "public-1": [-283, -133.3, 0.261, "长廊外侧", -251, -162],
  music: [-239.4, -575.9, 0.088, "观众席上方"],
  "technology-glass-2": [80, -246.3, 0.328, "湖畔转角", 54, -286],
  "humanities-2": [285, -144.6, 0.237, "连桥前庭", 281, -201],
  "economics-1": [137.9, -149.1, 0.2, "弧形门厅", 156, -212],
  "biochem-tower-1": [towerForecourt.x, towerForecourt.z, 0.52, "塔楼入口", -15, -468],
  "activity-3": [680, -447.5, 0.32, "桁架正面", 633, -448],
  "gym-1": [577.6, -3.7, 0.212, "球场看台边", 631, -7],
  "north-dining-1": [823.6, -134, 0.284, "食堂正门", 845, -166],
  "lingyun-1": [968.2, -254, 0.5, "远看屋架", 1025, -280],
  "fengting-6": [372.9, -338, 0.255, "临湖长廊", 418, -323],
  "ruogu-2": [904, -428.8, 0.327, "花园小径", 915, -461],
};

export function approach(wing: Point & { id: string }) {
  const viewpoint = approaches[wing.id];
  if (!viewpoint) return;
  const [x, z, pitch, label, tx = wing.x, tz = wing.z] = viewpoint;
  return { x, z, pitch, label, aim: { x: tx, z: tz }, yaw: Math.atan2(tx - x, z - tz) };
}
