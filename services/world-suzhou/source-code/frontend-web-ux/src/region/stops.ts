import {
  findPlace,
  local,
  transform,
  places,
  worldBounds,
  type Place,
  type Pose,
} from "../geography";
import type { District } from "./survey";
import { gateAxis, westEntry, hallHalf, quayAngle } from "./gate-axis";
export { gateAxis };

type RegionStop = Place & { district: District; width: number };
type Row = [
  id: string,
  name: string,
  x: number,
  z: number,
  yaw: number,
  pitch: number,
  width: number,
  description: string,
];
function district(name: District, rows: Row[]): RegionStop[] {
  return rows.map(([id, label, x, z, yaw, pitch, width, description]) => ({
    id,
    name: label,
    district: name,
    x,
    z,
    yaw,
    pitch,
    width,
    description,
  }));
}
export const regions = [
  {
    id: "gusu",
    name: "姑苏区",
    short: "姑苏",
    lead: "平江水巷 · 古塔",
    center: [-3250, -45],
    span: 14400,
  },
  {
    id: "park",
    name: "苏州工业园区",
    short: "工业园区",
    lead: "金鸡湖 · 天际线",
    center: [11000, -2050],
    span: 24400,
  },
  {
    id: "xiangcheng",
    name: "相城区",
    short: "相城",
    lead: "高铁新城 · 运河",
    center: [-5600, -13500],
    span: 51000,
  },
  {
    id: "huqiu",
    name: "虎丘区",
    short: "虎丘",
    lead: "狮山 · 太湖湿地",
    center: [-19200, -1050],
    span: 39700,
  },
  {
    id: "wuzhong",
    name: "吴中区",
    short: "吴中",
    lead: "木渎 · 西山岛",
    center: [-18400, 19200],
    span: 95600,
  },
  {
    id: "wujiang",
    name: "吴江区",
    short: "吴江",
    lead: "苏州湾 · 水乡",
    center: [-500, 34700],
    span: 54200,
  },
] as const;
export const stops: RegionStop[] = [
  ...district("姑苏区", [
    [
      "tiger-hill",
      "虎丘塔",
      -5158.4,
      -2558.9,
      1.761,
      0.342,
      245,
      "从虎丘山西侧抬头看七层砖塔，沿山塘河可往古城。",
    ],
    [
      "shantang",
      "七里山塘",
      -3082.5,
      -562.9,
      -0.745,
      0.018,
      380,
      "向西北沿山塘街走，水巷蜿蜒通往虎丘。",
    ],
    [
      "beisi",
      "北寺塔",
      -1385,
      -1002,
      -0.085,
      0.49,
      285,
      "从报恩寺南侧看八角九层的北寺塔，向东是东北街。",
    ],
    [
      "panmen",
      "瑞光塔",
      -1481,
      2684,
      -0.018,
      0.37,
      340,
      "站在盘门景区，向北望瑞光塔，向西是水陆城门。",
    ],
    [
      "ganjiang",
      "干将东路",
      1458.45,
      84.85,
      1.46406,
      0,
      760,
      "面向东方，沿干将东路直行即可从姑苏区进入工业园区。",
    ],
  ]),
  ...district("苏州工业园区", [
    [
      "orient",
      "东方之门",
      4524,
      -514,
      -1.87276,
      0.4118,
      990,
      "东面临金鸡湖，西面朝苏州中心。塔脚有架空连廊，西侧商场有波浪形屋顶。",
    ],
    [
      "ifs",
      "苏州国际金融中心",
      7542,
      -1078,
      1.75513,
      0.47009,
      1340,
      "站在湖东商圈，看塔楼向湖面收拢的天际线。",
    ],
    [
      "scac",
      "苏州文化艺术中心",
      6463,
      -740,
      0.04593,
      0.05927,
      670,
      "在金鸡湖北岸看弧形屋面，向东可去月光码头。",
    ],
    [
      "skywalk",
      "圆融天幕",
      7288,
      -870,
      1.46902,
      0.158,
      805,
      "从西向东穿行，抬头看跨过华池街的天幕。",
    ],
    [
      "creative-park",
      "苏州创意产业园",
      9076,
      5567,
      -1.95,
      0.108,
      1020,
      "从环形展厅向东，沿园内街道前往微软一期与二期。",
    ],
    [
      "ms-25",
      "微软 25 栋",
      9542.11,
      5559.15,
      -0.349,
      0.19,
      282,
      "沿入口雨棚进入一楼，穿过门厅到工位。",
    ],
    [
      "ms-26",
      "微软 26 栋",
      9662.56,
      5516.97,
      -0.345,
      0.172,
      280,
      "从庭院望向红框玻璃幕墙，在左侧雨棚下进楼。",
    ],
    [
      "zhongmeng",
      "微软中盟",
      9373.92,
      7009.62,
      1.090796,
      0.207,
      326,
      "从集贤街走到酝慧路口的错层花园，西侧是入口。",
    ],
    ["dushu", "独墅湖", 8292.3, 4166.1, 1.621, 0.006, 1350, "沿湖东岸漫步，向东进入科教创新区。"],
    [
      "peninsula",
      "阳澄湖半岛",
      12523.4,
      -7920.8,
      0.26,
      0.008,
      2090,
      "沿半岛湖边小路向北，眺望阳澄湖水岸。",
    ],
  ]),
  ...district("相城区", [
    [
      "suzhou-north",
      "苏州北站",
      790.62,
      -11944.72,
      0.532,
      0.198,
      920,
      "从南广场望向站厅，转身看高铁新城的街道。",
    ],
    [
      "wangting",
      "望亭运河公园",
      -16906.3,
      -12182.1,
      2.417,
      0,
      1390,
      "沿京杭大运河东北岸散步，看看古镇的河道与绿地。",
    ],
    [
      "huoli",
      "活力岛",
      -3224.1,
      -6715,
      -3.096,
      0.015,
      1080,
      "沿活力岛附近的跨河道路，向南望元和片区。",
    ],
    [
      "yangcheng",
      "阳澄湖镇",
      8472.3,
      -19300.3,
      3.134,
      0.008,
      1280,
      "沿思贤路探索阳澄湖镇，向东可见湖荡和水网。",
    ],
  ]),
  ...district("虎丘区", [
    [
      "museum-west",
      "苏州博物馆西馆",
      -8126,
      2580,
      -1.657,
      0.235,
      625,
      "在狮山文化广场看错落的方厅，向西可以登狮山。",
    ],
    [
      "shishan",
      "狮山",
      -8762.6,
      2525,
      2.873,
      -0.09,
      1070,
      "从山路俯瞰新区，东边是苏州博物馆西馆。",
    ],
    [
      "tech",
      "苏州科技城",
      -20655.1,
      -2399.8,
      1.098,
      0.04,
      1120,
      "沿培源路向东，观察科技城的园区与山脊。",
    ],
    [
      "wetland",
      "太湖国家湿地公园",
      -25562.3,
      -870.5,
      3.101,
      0.006,
      2160,
      "沿小路走进太湖湿地，切到俯瞰查看湖湾与绿洲。",
    ],
  ]),
  ...district("吴中区", [
    [
      "yinshanhu",
      "尹山湖畔",
      5240.95,
      7518,
      -0.251,
      0.115,
      1550,
      "从北岸住宅区上车，沿东安路经尹安路匝道进入独墅湖南隧道。",
    ],
    [
      "dushu-south",
      "独墅湖南隧道",
      5749.41,
      6586.41,
      1.0894,
      -0.045,
      712,
      "沿下坡进入湖底，往东驶出隧道后接创苑路。",
    ],
    ["yan", "木渎严家花园", -11977, 6732, 0.47, 0.135, 338, "站在木渎山塘街，穿过门厅看层层院落。"],
    ["baodai", "宝带桥", 1808.45, 6075.8, 2.849, -0.014, 685, "从澹台湖一侧上桥，沿石栏穿过长桥。"],
    [
      "taihu",
      "太湖大桥",
      -25326.3,
      12116.1,
      -2.94,
      0,
      2360,
      "在湖上沿桥向西南行驶，经岛屿通向西山。",
    ],
    [
      "xishan",
      "西山缥缈峰",
      -35600.3,
      22319.3,
      -0.526,
      -0.19,
      1770,
      "从西山岛高处看太湖，也可沿小径下山。",
    ],
    [
      "luzhi",
      "甪直镇",
      21798.4,
      5139.9,
      -1.623,
      0.016,
      1330,
      "从鸣市路向西进入甪直镇，往南能找到甪直塘。",
    ],
  ]),
  ...district("吴江区", [
    [
      "bay",
      "苏州湾文化中心",
      -4738,
      20134,
      1.12842,
      0.111,
      1100,
      "从东太湖岸望向两条交织的飘带，穿过剧院和博物馆之间的广场。",
    ],
    [
      "tongli",
      "同里退思园",
      8182,
      17206,
      1.395,
      0.092,
      480,
      "从月洞门望向园池，沿池边步道看水榭和长廊。",
    ],
    [
      "ciyun",
      "震泽慈云寺塔",
      -12280,
      44149,
      -0.223,
      0.33,
      225,
      "站在河岸步道上看慈云寺塔和震泽古镇。",
    ],
    [
      "shengze",
      "盛泽市民广场",
      -2320,
      45692,
      0.16,
      0.035,
      910,
      "从盛泽镇的广场出发，沿街看看纺织重镇的街区。",
    ],
    [
      "lili",
      "黎里镇",
      20055.4,
      31097.8,
      -3.09,
      0.023,
      1640,
      "沿汾湖片区街道往南，寻找黎里镇的河港与湖荡。",
    ],
  ]),
];
export const allPlaces: Place[] = [...places, ...stops];
export const lookup = (id: string | null) =>
  findPlace(id) ?? stops.find((p) => p.id === id || p.name === id);
export const cityBounds = { minX: -67945, maxX: 25755, minZ: -26401, maxZ: 61499 };
export const within = (p: Pick<Pose, "x" | "z">, box: Record<keyof typeof worldBounds, number>) =>
  p.x >= box.minX && p.x <= box.maxX && p.z >= box.minZ && p.z <= box.maxZ;
export const inTown = (p: Pick<Pose, "x" | "z">) => within(p, worldBounds);
export const custom = (x: number, z: number): Place => ({
  id: "pin",
  name: "自选位置",
  district: "苏州",
  x,
  z,
  yaw: 0,
  pitch: 0,
  description: "从地图上的位置出发",
});
// The lakefront and mall entries share the same discovery and save identity.
const orient = stops.find((s) => s.id === "orient")!;
const westGate = {
  ...orient,
  x: gateAxis.x - 304 * Math.sin(gateAxis.angle),
  z: gateAxis.z + 304 * Math.cos(gateAxis.angle),
  yaw: gateAxis.angle,
  pitch: 0.39,
};
const [quayX, quayZ] = transform(gateAxis.x, gateAxis.z, quayAngle, -60, -468);
const quayGate = {
  ...orient,
  x: quayX,
  z: quayZ,
  yaw: quayAngle - Math.PI - Math.atan2(6, 97),
  pitch: 0.225,
};
export const navigationStops = [...allPlaces, westGate, quayGate];

// Keep the chosen side of the gate while crossing its plaza and entering
// the recessed foyer. Only the central recess is accessible below the roof.
export function gateSide(p: Pick<Pose, "x" | "z">) {
  if (Math.abs(p.x - gateAxis.x) > 501 || Math.abs(p.z - gateAxis.z) > 186) return;
  const [q, along] = local(p.x, p.z, gateAxis, quayAngle);
  if (q >= -68 && q <= -44 && along >= -496 && along <= -258) return "quay";
  const [u, v] = local(p.x, p.z, gateAxis, gateAxis.angle);
  if (v >= westEntry && v < 326 && (v >= 207 ? u >= -76 && u <= 42 : Math.abs(u) <= hallHalf + 8))
    return "west";
  if (v >= -306 && v <= 93 && Math.abs(u) < (v < -55 ? 84 : 32)) return "east";
}
export function selectDestination(search: string, aerial = false) {
  const params = new URLSearchParams(search);
  const place = lookup(params.get("place"));
  if (!aerial && place?.id === "orient") {
    if (params.get("side") === "west") return westGate;
    if (params.get("side") === "quay") return quayGate;
  }
  if (place) return place;
  const selection = params.get("at");
  if (selection && /^-?\d{1,5}(?:\.\d{1,2})?,-?\d{1,5}(?:\.\d{1,2})?$/.test(selection)) {
    const [x, z] = selection.split(",").map(Number);
    const point = custom(x!, z!);
    return within(point, cityBounds) ? point : undefined;
  }
}
export function stopAt(p: Pose) {
  if (gateSide(p)) return orient;
  const near = stops.find((s) => Math.hypot(s.x - p.x, s.z - p.z) < 30);
  return near;
}
