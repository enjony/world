import { type Game, type Point, distance } from "./game";
import { map, span, spawn } from "./geography";
import { tunnelYaw, tunnelZ } from "./relief";

export type CourseId = "track" | "drive" | "tunnel" | "flight";
export type Checkpoint = Point & { altitude?: number };
export type Course = {
  id: CourseId;
  name: string;
  label: string;
  intro: string;
  advice: string;
  origin: Checkpoint;
  gates: Checkpoint[];
  yaw: number;
  width: number;
  gold: number;
  silver: number;
};

// Local metres along and across the same surveyed axis as the six track lanes.
function track() {
  const field = map.fields.find(([id]) => id === 1485932619)!;
  const center = span(field[1]);
  const point = (forward: number, lateral: number) => ({
    x: center.x + Math.cos(0.19) * forward - Math.sin(0.19) * lateral,
    z: center.z + Math.sin(0.19) * forward + Math.cos(0.19) * lateral,
  });
  return {
    origin: point(-50, -37.4),
    yaw: Math.PI / 2 + 0.19,
    gates: [0, 1.15, -1.15, 0.8, 0].map((side, i) => point(-30 + 20 * i, -37.4 + side)),
  };
}

function avenue() {
  const road = map.roads.find(([id]) => id === 167145465)![3];
  const point = (segment: number, fraction: number, left = 0) => {
    const [x, z] = road[segment]!;
    const [u, v] = road[segment + 1]!;
    const dx = u - x,
      dz = v - z;
    // Keep a continuous path to the left of the Keli shuttle stop. A
    // driver can still wait behind the bus or reverse through a missed gate.
    const shift = left / Math.hypot(dx, dz);
    return { x: x + dx * fraction + dz * shift, z: z + dz * fraction - dx * shift };
  };
  // Stop before the turn. The last two portals provide a braking reference.
  return {
    origin: spawn.car,
    yaw: spawn.car.yaw,
    gates: [
      point(0, 0),
      point(0, 0.49, 1.25),
      point(0, 1, 1.7),
      point(1, 0.56, 1.7),
      point(2, 0.03, 1.7),
      point(2, 0.47, 1.7),
      point(2, 0.76, 1.7),
    ],
  };
}

function tunnel() {
  const point = (x: number, side: number) => ({ x, z: tunnelZ(x) + side });
  return {
    origin: point(-210, 0),
    yaw: Math.PI / 2 - tunnelYaw,
    gates: [0, 0.92, -0.95, 0.95, 0, -0.87, 0.87, 0].map((side, i) => point(-170 + i * 68, side)),
  };
}
export const courses: Course[] = [
  {
    id: "track",
    name: "上弦百米",
    label: "短跑",
    intro: "在建南大会堂前起跑，穿过五道旗门。沿跑道微调步幅，瞄准旗门正中。",
    advice: "按住冲刺向前跑，短按左右键或轻推摇杆换道。",
    ...track(),
    width: 2.05,
    gold: 10.55,
    silver: 14,
  },
  {
    id: "drive",
    name: "大南泊车",
    label: "驾驶",
    intro: "从大南校门驶入林荫道，避让行人，在金色车位内完全停稳。",
    advice: "留意右侧停站的校车。看到刹车提示后减速，冲过头可以倒车入位。",
    ...avenue(),
    width: 2.75,
    gold: 16,
    silver: 23,
  },
  {
    id: "tunnel",
    name: "芙蓉穿梭",
    label: "摩托",
    intro: "穿过芙蓉隧道的壁画长廊，沿路追逐八道旗门，给两侧的行人留出空间。",
    advice: "直路开启氮气，接近旗门时松开加速，轻点左右修正方向。",
    ...tunnel(),
    width: 1.65,
    gold: 15,
    silver: 23,
  },
  {
    id: "flight",
    name: "演武追风",
    label: "飞翼",
    intro: "从白城向西飞，贴着海岸穿过七道风门。注意每道门的高度变化。",
    advice: "边飞边调高度。偏航时可悬停，沿箭头回到风门。",
    origin: { x: -120, z: 462, altitude: 32 },
    yaw: -Math.PI / 2 + 0.065,
    gates: [
      { x: -205, z: 456, altitude: 32 },
      { x: -312, z: 451, altitude: 47 },
      { x: -425, z: 429, altitude: 47 },
      { x: -523, z: 436, altitude: 29 },
      { x: -641, z: 442, altitude: 22 },
      { x: -744, z: 422, altitude: 37 },
      { x: -870, z: 413, altitude: 48 },
    ],
    width: 13,
    gold: 17,
    silver: 32,
  },
];

export function lengthOf(c: Course) {
  return Math.round(
    c.gates.reduce((sum, p, i) => sum + distance(c.gates[i - 1] ?? c.origin, p), 0),
  );
}

export function line(c: Course, i: number) {
  const p = c.gates[i]!,
    a = c.gates[i - 1] ?? c.origin;
  const length = distance(p, a);
  return { x: (p.x - a.x) / length, z: (p.z - a.z) / length };
}

// Use the same restore and placement checks as free roam. The original
// traveller and parked vehicle are kept separately by the activity.
export function startCourse(game: Game, course: Course) {
  game.reset();
  const { origin, yaw, id } = course;
  if (id === "drive") {
    game.interact();
  } else if (id === "flight") {
    game.restore({
      ...game.snapshot(),
      player: { x: origin.x, z: origin.z, yaw },
      view: yaw,
      pitch: 0.14,
      biking: true,
      flightY: origin.altitude,
      firstPerson: false,
    });
  } else {
    if (!game.walkTo(origin, yaw)) return false;
    if (id === "tunnel") game.toggleBike();
  }
  return (
    distance(game.subject, origin) < 0.1 &&
    game.flying === (id === "flight") &&
    game.biking === (id === "tunnel" || id === "flight") &&
    game.driving === (id === "drive")
  );
}
