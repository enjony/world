import { clamp, type Pose, type Point } from "../geography";
import { line } from "./crossing";
import { offices, parking, point, type OfficeId } from "./offices";

export type Destination = OfficeId | "yinshanhu";
type Segment = [string, Point[]];
// The survey traces are road axes. Follow the right-hand side in each
// direction and the actual opposing carriageways of Xinping and Ruoshui.
// Only the low-speed, unmarked service roads at the offices are reversible.
export const lake: Point = [5240.95, 7518];
export const lakeReturn: Point = [5236.45, 7518];
const toLake: Segment[] = [
  [
    "创苑路 · 西行",
    [
      [8956.8, 5822.9],
      [8897.4, 5843.1],
      [8862.3, 5851.8],
      [8641.2, 5887.6],
      [8522.3, 5907.5],
      [8489, 5911.1],
      [8463.6, 5917.3],
    ],
  ],
  ["独墅湖南隧道 · 西行", line(-1)],
  [
    "尹安路",
    [
      [5672.1, 6604.4],
      [5587.9, 6633.8],
      [5529.9, 6651.5],
      [5435.1, 6672.6],
      [5208, 6701.8],
      [5035.9, 6718.8],
      [5029.1, 6720.1],
      [5026.6, 6723],
    ],
  ],
  [
    "东安路 · 尹山湖",
    [[5084.9, 6944.9], [5146.3, 7181.5], [5152.9, 7193], [5204.5, 7395.1], lakeReturn],
  ],
];
const fromLake: Segment[] = [
  [
    "东安路",
    [
      lake,
      [5208.9, 7393.9],
      [5157.5, 7192.1],
      [5158.4, 7180.6],
      [5096.9, 6943.7],
      [5044.4, 6737.2],
      [5043.7, 6733.5],
    ],
  ],
  [
    "尹安路 · 隧道入口",
    [
      [5046, 6731.7],
      [5206.5, 6713.6],
      [5436.8, 6685.1],
      [5533.2, 6663],
      [5591.8, 6647.1],
      [5674.7, 6619.6],
    ],
  ],
  ["独墅湖南隧道 · 东行", line(1)],
  [
    "创苑路 · 园区",
    [
      [8491.1, 5938.3],
      [8523.1, 5931.7],
      [8644.5, 5908.5],
      [8694, 5899.9],
      [8883.1, 5868.9],
      [8899.1, 5865],
      [8929.9, 5852.8],
      [8959.1, 5844.2],
    ],
  ],
];
const parkRoad: Segment = [
  "创意产业园",
  [
    [9183.6, 5555.67],
    [9192.5, 5570.5],
    [9209.7, 5611.1],
    [9440.7, 5530.7],
    [9490.9, 5513],
    [9493.5, 5520.1],
  ],
];
const north: Segment[] = [
  [
    "新平街 · 向北",
    [
      [9109.3, 5798.4],
      [9108.6, 5780.2],
      [9110.5, 5754.8],
      [9114.3, 5726.9],
      [9119.8, 5707],
      [9140.3, 5657],
      [9177.5, 5568],
      [9179.4, 5555.78],
    ],
  ],
  parkRoad,
];
// The two return branches meet Chuangyuan Road at its westbound lanes.
const northReturn: Segment = [
  "新平街 · 向南",
  [
    [9179.4, 5555.78],
    [9166.6, 5554.8],
    [9165.7, 5562.3],
    [9162.4, 5573.8],
    [9107.7, 5705.2],
    [9104, 5717],
    [9101.9, 5729.4],
    [9098.9, 5756.1],
    [9095.8, 5780.7],
  ],
];
const westGate: Segment = [
  "中盟西门",
  [point(offices.zhongmeng, -47, 78), point(offices.zhongmeng, -47, 61)],
];
const south: Segment[] = [
  [
    "新平街 · 向南",
    [
      [9096.2, 5802.2],
      [9103.7, 5860.6],
      [9111.3, 5909.9],
      [9122.4, 5947.2],
      [9163.9, 6071.6],
      [9214.7, 6219.2],
      [9239.8, 6288.8],
      [9261.4, 6331.8],
      [9284.4, 6370.8],
      [9313.7, 6414],
      [9318.6, 6422.2],
    ],
  ],
  [
    "若水路",
    [
      [9183.1, 6476.1],
      [9164.5, 6483.1],
      [9156.6, 6487.1],
      [9160.3, 6502],
    ],
  ],
  [
    "集贤街",
    [
      [9176.3, 6543.9],
      [9238.1, 6708.2],
      [9289.9, 6836.9],
      [9355.1, 6952.4],
    ],
  ],
  westGate,
];
const southReturn: Segment[] = [
  [
    "集贤街",
    [
      [9358.9, 6950.2],
      [9293.9, 6834.9],
      [9242.3, 6706.6],
      [9180.5, 6542.3],
      [9165.6, 6502.6],
    ],
  ],
  [
    "若水路",
    [
      [9319.7, 6442.7],
      [9331.9, 6438.5],
      [9342.8, 6434.5],
    ],
  ],
  [
    "新平街 · 向北",
    [
      [9334.7, 6418],
      [9326.7, 6407.3],
      [9296, 6365.3],
      [9271.2, 6327.4],
      [9251.1, 6287.4],
      [9223.6, 6213.6],
      [9174.4, 6068.2],
      [9138.6, 5965.5],
      [9130.9, 5939.5],
      [9122.8, 5908],
      [9114.8, 5853.5],
    ],
  ],
];
// Only cross the junction to the westbound lanes when turning towards the
// lake. A trip to 25/26 continues north through the same junction once.
const westTurn: Segment = [
  "新平街 · 向北",
  [
    [9109.2, 5796.3],
    [9108.5, 5777.1],
  ],
];
const campus: Point[] = [parking(offices["ms-25"]), [9571.4, 5491.8], parking(offices["ms-26"])];
function reverse([label, points]: Segment): Segment {
  return [label.split(" · ")[0]!, points.slice().reverse()];
}
function driveway(id: OfficeId): Segment {
  const points: Point[] =
    id === "zhongmeng" ? [parking(offices.zhongmeng)] : id === "ms-26" ? campus : [campus[0]!];
  return [offices[id].name + " · 停车", points];
}
function branch(id: OfficeId): Segment[] {
  return [...(id === "zhongmeng" ? south : north), driveway(id)];
}
function leave(id: OfficeId): Segment[] {
  const drive = driveway(id);
  // A single parking point still anchors the first leg for a returning car.
  return [
    reverse(drive),
    ...(id === "zhongmeng"
      ? [reverse(westGate), ...southReturn]
      : [reverse(parkRoad), northReturn]),
  ];
}
export function plan(destination: Destination, from: Destination = "yinshanhu") {
  if (destination === from) return [];
  if (from === "yinshanhu") return [...fromLake, ...branch(destination as OfficeId)];
  if (destination === "yinshanhu")
    return [...leave(from), ...(from === "zhongmeng" ? [westTurn] : []), ...toLake];
  if (from === "zhongmeng" || destination === "zhongmeng")
    return [...leave(from), ...branch(destination)];
  return [
    [
      "园内路 · " + offices[destination].name,
      destination === "ms-26" ? campus : campus.slice().reverse(),
    ],
  ] as Segment[];
}
export const delta = (yaw: number) => Math.atan2(Math.sin(yaw), Math.cos(yaw));
const len = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const yaw = (a: Point, b: Point) => Math.atan2(b[0] - a[0], a[1] - b[1]);
export type Position = Pick<Pose, "x" | "z">;
export type Leg = {
  a: Point;
  b: Point;
  length: number;
  start: number;
  yaw: number;
  label: string;
  limit: number;
};
export function itinerary(list: Segment[]) {
  const legs: Leg[] = [];
  let previous: Point | undefined;
  let start = 0;
  for (const [label, shape] of list) {
    for (const pt of shape) {
      if (previous) {
        const length = len(previous, pt);
        if (length < 0.1) continue;
        legs.push({
          a: previous,
          b: pt,
          length,
          start,
          yaw: yaw(previous, pt),
          label,
          limit: 38.5,
        });
        start += length;
      }
      previous = pt;
    }
  }
  // Bound the speed entering a bend, leaving ample stopping distance at
  // the final kerb. Cruise still uses the normal car brakes and collisions.
  for (let i = 0; i < legs.length; i++) {
    const l = legs[i]!,
      next = legs[i + 1];
    if (!next) {
      l.limit = 0;
      break;
    }
    const turn = Math.abs(delta(next.yaw - l.yaw));
    l.limit =
      turn > 1.35
        ? 2.8
        : turn > 0.61
          ? 4.7
          : turn > 0.24
            ? 8.8
            : turn > 0.1
              ? 16
              : turn > 0.047
                ? 22
                : 38.5;
  }
  return { legs, total: start, goal: previous! };
}
export type Path = ReturnType<typeof itinerary>;
export function locate(path: Path, p: Position) {
  let distance = Infinity,
    along = 0,
    index = 0;
  for (const [i, { a, b, length, start }] of path.legs.entries()) {
    const u = b[0] - a[0],
      v = b[1] - a[1];
    const k = clamp(((p.x - a[0]) * u + (p.z - a[1]) * v) / (length * length), 0, 1);
    const d = (p.x - a[0] - k * u) ** 2 + (p.z - a[1] - k * v) ** 2;
    if (d < distance) {
      distance = d;
      along = start + k * length;
      index = i;
    }
  }
  return { offset: Math.sqrt(distance), along, index, remaining: path.total - along };
}
export type Fix = ReturnType<typeof locate>;

export function advice(path: Path, fix: Fix, p: Position) {
  let limit = 38.5;
  let turn = 0,
    exit = Infinity;
  let caption = path.legs[fix.index]!.label;
  for (let i = fix.index; i < path.legs.length; i++) {
    const leg = path.legs[i]!,
      gap = leg.start + leg.length - fix.along;
    if (gap > 226) break;
    const next = path.legs[i + 1];
    const angle = next ? delta(next.yaw - leg.yaw) : 0;
    if (exit === Infinity && Math.abs(angle) > 0.58) {
      exit = gap;
      turn = angle;
      if (gap < 78) caption = next!.label;
    }
    limit = Math.min(limit, Math.sqrt(leg.limit ** 2 + 10.24 * Math.max(0, gap - 2.2)));
  }
  const end = Math.hypot(path.goal[0] - p.x, path.goal[1] - p.z);
  if (fix.remaining < 6) limit = clamp(end * 1.16, 0.44, 4.9);
  const reach = clamp(limit * 0.31, 1.85, 13.9);
  const target = fix.along + reach;
  let seg = path.legs[fix.index]!;
  for (let i = fix.index + 1; i < path.legs.length && target > seg.start + seg.length; i++)
    seg = path.legs[i]!;
  const t = clamp((target - seg.start) / seg.length, 0, 1);
  const x = seg.a[0] + (seg.b[0] - seg.a[0]) * t,
    z = seg.a[1] + (seg.b[1] - seg.a[1]) * t;
  return { heading: Math.atan2(x - p.x, p.z - z), turn, exit, caption, limit, end };
}

// Automatic steering can only request a heading and throttle. The shared
// vehicle controller decides which movements fit. Never set X/Z to a node.
export function steer(path: Path, p: Pose, dt: number, throttle: number, boost: boolean) {
  const fix = locate(path, p);
  const a = advice(path, fix, p);
  const error = delta(a.heading - p.yaw);
  const turn = clamp(error, -dt * 1.74, dt * 1.74);
  const cap = Math.abs(error) > 1.1 ? 0 : Math.abs(error) > 0.47 ? Math.min(3, a.limit) : a.limit;
  const demand = Math.min(throttle, cap / (boost ? 38.5 : 22));
  return { fix, a, turn, demand };
}
