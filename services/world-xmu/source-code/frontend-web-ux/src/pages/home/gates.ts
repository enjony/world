import { teachingGate } from "./east-plan";

// Metres east/south, yaw is the outward +Z axis of the threshold.
// Keep the campus map's 南门 and 大南门 distinct. See data/survey/gates.
export interface Gate {
  id: string;
  name: string;
  aliases: string[];
  area: string;
  x: number;
  z: number;
  yaw: number;
  width: number;
  height: number;
  note: string;
}
export const gates: Gate[] = [
  {
    id: "danan",
    name: "大南校门",
    aliases: ["大南门"],
    area: "思明 · 南普陀",
    x: -745.8,
    z: -510,
    yaw: -1.972,
    width: 30,
    height: 14,
    note: "面向南普陀寺的三拱门。中央门洞和两侧小拱可通行。",
  },
  {
    id: "qunxian",
    name: "群贤校门",
    aliases: ["群贤门", "西村校门", "西门"],
    area: "思明 · 群贤",
    x: -1160.8,
    z: -308.2,
    yaw: -2.026,
    width: 34,
    height: 11,
    note: "从厦大西村一侧进入，沿主路前往群贤楼群。",
  },
  {
    id: "south",
    name: "厦大南门",
    aliases: ["南校门", "南门", "正南校门", "新南门"],
    area: "思明 · 演武场",
    x: -1083.5,
    z: -26.1,
    yaw: -0.44,
    width: 45,
    height: 7,
    note: "演武场和篮球场之间的正南入口。两侧柱廊与喷泉校名石按航片定位，门高按照片估算。",
  },
  {
    id: "daxue",
    name: "大学路校门",
    aliases: ["大学路门", "原化工厂校门", "化工厂校门"],
    area: "思明 · 大学路",
    x: -1002.5,
    z: 43.5,
    yaw: -0.59,
    width: 19,
    height: 4.1,
    note: "原化工厂校门，大学路停车场车行入口。门线取 OSM 升降杆，岗亭与坡道围墙按照片估算。",
  },
  {
    id: "baicheng",
    name: "白城校门",
    aliases: ["白城门"],
    area: "思明 · 白城海岸",
    x: -283.3,
    z: 155,
    yaw: 0.113,
    width: 36,
    height: 14,
    note: "出校门后向左沿高架桥下步行，沿红色台阶上白城天桥。过桥可到白城沙滩。",
  },
  {
    id: "haibin",
    name: "海滨校门",
    aliases: ["海滨门"],
    area: "思明 · 海滨",
    x: 98.9,
    z: 317.4,
    yaw: -0.371,
    width: 24,
    height: 4.6,
    note: "沿环岛路进入海滨片区，通往海滨餐厅与法学院。门线按影像与道路估算。",
  },
  {
    id: "dongqu",
    name: "东区校门",
    aliases: ["东区门", "海滨东区门"],
    area: "思明 · 东区",
    x: 542.9,
    z: 476.5,
    yaw: 0.019,
    width: 24,
    height: 4.6,
    note: "位于艺术学院东侧道路南端。校图标有此门，沿路施工，位置与形制均为估算。",
  },
  {
    id: "haiyun",
    name: "海韵园东侧主门",
    aliases: ["海韵园大门", "海韵教学区"],
    area: "海韵 · 教学区",
    ...teachingGate,
    width: 32,
    height: 4.3,
    note: "教学区的门卫室与斑马线位于东侧街道边，入门后可见分流台阶。",
  },
  {
    id: "apartments",
    name: "学生公寓主入口",
    aliases: ["厦大学生公寓", "海韵公寓"],
    area: "海韵 · 学生公寓",
    x: 1111,
    z: -138,
    yaw: -0.82,
    width: 46,
    height: 16.3,
    note: "住宿区双塔门厅，入口的位置与进深按校图和照片估算。",
  },
  {
    id: "apartments-west",
    name: "学生公寓西门",
    aliases: ["公寓西门"],
    area: "海韵 · 学生公寓",
    x: 856,
    z: -197,
    yaw: 0.65 - Math.PI / 2,
    width: 20,
    height: 3.5,
    note: "靠芙蓉隧道东口的住宿区通道。位置、门墩与遮阳棚均为估算。",
  },
  {
    id: "north",
    name: "海韵北区门",
    aliases: ["海韵北区", "教工住宿区门"],
    area: "海韵 · 教工住宅",
    x: 1167.5,
    z: -415.1,
    yaw: 0.53,
    width: 25,
    height: 3.9,
    note: "教工住宅区的拱形铁门，门柱与两侧小门按照片估算。落点按住宅区道路推定。",
  },
  {
    id: "hill",
    name: "山道闸门",
    aliases: ["山路", "五老峰后门", "虎山路后门", "凌云后山"],
    area: "思明周边 · 山道",
    x: -201.2,
    z: -806.1,
    yaw: 2.36,
    width: 13,
    height: 2.4,
    note: "沿凌云后山道路的 OSM 闸门。可能对应报道中的五老峰（虎山路）后门，归属和对应关系待核。",
  },
];
export function gatePoint(gate: Gate, u: number, v: number) {
  const c = Math.cos(gate.yaw),
    s = Math.sin(gate.yaw);
  return { x: gate.x + c * u + s * v, z: gate.z - s * u + c * v };
}
