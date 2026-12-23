import { teachingAliases, teachingPoint } from "./zengcuoan-plan";

// The local +v axis points out into the street. These frames use the ends
// of the actual street edge in white-layout.json. A map pin locates a shop,
// not its door. Keep the original coordinates for the map and its sources.
export type Front = { x: number; z: number; yaw: number };
export function along(f: Front, u: number, v: number): [number, number] {
  const c = Math.cos(f.yaw),
    s = Math.sin(f.yaw);
  return [f.x + c * u + s * v, f.z - s * u + c * v];
}

export interface Unit {
  key: string;
  title: string;
  sign: string;
  brand: "icbc" | "ccb" | "boc" | "market" | "grocer";
  color: string;
  u: number;
  radius: number;
  approach: number;
  aliases: string[];
}
export interface Row extends Front {
  lot: number;
  building: string;
  label: string;
  width: number;
  depth: number;
  floor: number;
  bays: number;
  shops: Unit[];
}
export const rows: Row[] = [
  {
    lot: 154987222,
    building: "b389897",
    label: "芙蓉 5 号楼",
    x: -341.7,
    z: -97.8,
    yaw: Math.atan2(15.4, 76.2),
    width: 77.74,
    depth: 20.83,
    floor: 11.86,
    bays: 12,
    shops: [
      {
        key: "p389959",
        brand: "icbc",
        title: "工行三家村支行",
        sign: "中国工商银行",
        color: "#a22126",
        u: -29,
        radius: 8.25,
        approach: 7.5,
        aliases: ["工商银行", "工行", "工行厦门三家村支行", "ICBC", "芙蓉5银行"],
      },
      {
        key: "p391225",
        brand: "market",
        title: "芙蓉5超市",
        sign: "芙蓉生活超市",
        color: "#176656",
        u: 28.1,
        radius: 9.1,
        approach: 7.1,
        aliases: [
          "芙蓉五号楼超市",
          "生活超市",
          "芙蓉超市",
          "芙蓉楼群底部的生活超市",
          "芙蓉5生活超市",
        ],
      },
    ],
  },
  {
    lot: 154987226,
    building: "b389914",
    label: "芙蓉 6 号楼",
    x: -337.95,
    z: -79.45,
    yaw: Math.atan2(15.9, 69.5) + Math.PI,
    width: 71.29,
    depth: 11.91,
    floor: 12.39,
    bays: 11,
    shops: [
      {
        key: "p391226",
        brand: "grocer",
        title: "芙蓉6超市",
        sign: "芙蓉生活超市",
        color: "#a45226",
        u: -18.3,
        radius: 9.3,
        approach: 7.1,
        aliases: [
          "芙蓉六号楼超市",
          "生活超市",
          "芙蓉超市",
          "芙蓉楼群底部的生活超市",
          "芙蓉6生活超市",
        ],
      },
      {
        key: "p389958",
        brand: "ccb",
        title: "建行厦门南光支行",
        sign: "中国建设银行",
        color: "#154a87",
        u: 15.6,
        radius: 9.1,
        approach: 7.2,
        aliases: ["建行南光支行", "建设银行", "建行", "CCB", "芙蓉6银行"],
      },
    ],
  },
  {
    lot: 154987220,
    building: "b382456",
    label: "南光六",
    x: -464.05,
    z: -82.85,
    yaw: Math.atan2(-13.3, -60.3),
    width: 61.75,
    depth: 15.28,
    floor: 10.63,
    bays: 10,
    shops: [
      {
        key: "p389957",
        brand: "boc",
        title: "中行厦门三家村支行",
        sign: "中国银行",
        color: "#8f1d34",
        u: -16,
        radius: 9.7,
        approach: 5,
        aliases: ["中行", "中行三家村支行", "BOC", "南光六银行"],
      },
    ],
  },
];

// A fascia can be shorter than the official branch name on the map.
export function storefront(row: Row, unit: Unit) {
  if (unit.brand === "market" || unit.brand === "grocer") return row.label + "  ·  " + unit.sign;
  return unit.sign + "  " + (unit.brand === "ccb" ? "厦门南光支行" : "三家村支行");
}

// Approach the common gallery when the visitor selected the building,
// rather than jumping directly to one of the services inside it.
export function galleryEntry(row: Row) {
  const [first, second] = row.shops;
  const u = second ? 0 : first!.u;
  const direction = second
    ? "左侧" + first!.title + " · 右侧" + second.title
    : first!.title + " · 玻璃门进大厅";
  return { u, approach: second ? 6.5 : first!.approach, direction };
}
export function shopEntrance(key: string) {
  for (const row of rows) {
    if (row.building === key) {
      const { u, approach, direction } = galleryEntry(row);
      return {
        walk: along(row, u, approach),
        look: along(row, u, -1.7),
        pitch: -0.032,
        access: { label: "底层连廊", hint: "面朝楼门，" + direction + "。楼上为宿舍。" },
        aliases: [row.label + "底层", row.label + "连廊"],
      };
    }
    const unit = row.shops.find((s) => s.key === key);
    if (!unit) continue;
    const grocery = unit.brand === "market" || unit.brand === "grocer";
    const action = grocery
      ? "沿中间过道走到冷柜，收银台在" + (unit.brand === "market" ? "右" : "左") + "边。"
      : "穿过玻璃门，正前方是柜台，左边是自助区。";
    return {
      walk: along(row, unit.u, unit.approach),
      look: along(row, unit.u, -4),
      pitch: -0.032,
      access: {
        label: grocery ? "可进店" : "可进大厅",
        hint: row.label + "底层。" + action + "室内为游戏还原。",
      },
      aliases: [
        // Search the same labels players see over the door and on the HUD.
        unit.title,
        unit.sign,
        storefront(row, unit),
        ...unit.aliases,
        row.label + "连廊",
        ...(grocery ? ["校园超市"] : ["校内银行", "校内的银行", "校园银行"]),
      ],
    };
  }
}

// Representative teaching rooms in surveyed wings. Floor elevations use the
// highest point across the occupied part of the site, not the map label.
export interface School extends Front {
  footing?: number;
  key: string;
  title: string;
  short: string;
  width: number;
  depth: number;
  floor: number;
  rise: number;
  approach: number;
  color: string;
  course: string;
  // Parts of an irregular footprint beyond the rectangular teaching wing.
  returns?: [left: number, right: number, back: number, front: number][];
}

export const schools: (School & { lot: number })[] = [
  {
    lot: 1345636219,
    key: "b382462",
    title: "庄汉水楼",
    short: "南强二",
    x: -837.75,
    z: -380.45,
    yaw: Math.atan2(2.3, 54.7),
    width: 54.74,
    depth: 13,
    floor: 8.14,
    rise: 3.69,
    approach: 8.2,
    color: "#b68368",
    course: "高等数学",
    returns: [
      [-61.54, -27.37, -17.5, -5.87],
      [-61.54, -56.88, -5.87, 1],
      [-27.37, -23.1, -17.5, -13],
    ],
  },
  {
    lot: 156122773,
    key: "b382417",
    title: "钟铭选楼",
    short: "嘉庚五",
    x: -818.4,
    z: -210.2,
    yaw: Math.atan2(-22.4, 50.8),
    width: 55.51,
    depth: 17.5,
    floor: 8.58,
    rise: 3.75,
    approach: 8.5,
    color: "#c19b7e",
    course: "经济学原理",
  },
];

// Recess the classrooms behind the existing 12 south colonnade piers.
// The original guide view stands 1.85 m to the right of this axis.
export const apartments: School = {
  ...teachingPoint(0, 6.2),
  yaw: Math.PI / 26,
  key: "b390034",
  title: "曾厝垵学生公寓教学楼",
  short: "曾厝垵教学楼",
  width: 44.84,
  depth: 13.4,
  floor: 21.21,
  rise: 3.68,
  approach: 13.3,
  color: "#ac533d",
  course: "大学物理",
};
// Five of the south bays in teaching block 5. Keep the corner tower,
// the rear core and the uphill end outside the two public floors.
const axis = { x: 908, z: 429, yaw: -0.09 };
const [east, south] = along(axis, -3.1875, 19);
export const haiyun: School = {
  x: east,
  z: south,
  yaw: axis.yaw,
  key: "b390021",
  title: "海韵教学楼",
  short: "海韵园",
  width: 31.875,
  depth: 16.65,
  floor: 17.33,
  rise: 3.57,
  approach: 8.85,
  footing: 5.67,
  color: "#bc6852",
  course: "海洋科学",
};

export const allSchools = [...schools, apartments, haiyun];
export function lessonEntrance(key: string) {
  const s = allSchools.find((row) => row.key === key);
  if (!s) return;
  return {
    walk: along(s, s === apartments ? 1.85 : 0, s.approach),
    look: along(s, 0, -4),
    pitch: -0.043,
    access: {
      label: "两层教室",
      hint: "沿连廊左右走可进教室。正对楼梯上二楼，在平台转向两侧。室内为游戏还原。",
    },
    aliases: [
      ...(s === apartments ? teachingAliases : []),
      s.short + "教室",
      s.title + "教室",
      s.short + "连廊",
      s.title + "室内楼梯",
      s.short + "楼梯",
      "可进入的教室",
    ],
  };
}
