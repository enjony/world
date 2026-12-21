// Locally observed stop order, not a live timetable. The operating exceptions,
// dated operator notices and limits of the reconstruction are in not-code/transit.md.
import type { Corridor } from "./transit-roads";

import type { PlatformId } from "./transit-stops";
export { platforms, type PlatformId } from "./transit-stops";

export type Journey = { to: string; via: readonly Corridor[]; calls: readonly PlatformId[] };
type Service = "常规" | "定制" | "接驳" | "节假日" | "上课日" | "观光" | "校内" | "限行绕行";
export type Line = { number: string; service: Service; trips: Journey[] };
const trip = (to: string, via: readonly Corridor[], ...calls: PlatformId[]): Journey => ({
  to,
  via,
  calls,
});
const line = (number: string, service: Service, ...trips: Journey[]): Line => ({
  number,
  service,
  trips,
});

const gate = "厦大（南普陀）",
  home = "厦大学生公寓",
  east = "上李铁路休养院",
  stop = "胡里山公交场站",
  bank = "第一码头";
const artOut = ["huli", "arts", "mansion", "pearl"] as const,
  artIn = ["pearlBack", "artsBack", "huliBack", "baicheng"] as const,
  homeOut = ["xibianBack", "zengBack", "artsBack", "huliBack", "baicheng"] as const,
  homeIn = ["huli", "arts", "zeng", "xibian"] as const,
  westEnd = ["shapo", "gallery", "boat"] as const;
const arrive = ["city", "liToDan", "danIn", "terminal"] as const,
  danan = ["danOut", "clockToWest", "south"] as const,
  into = ["city", "south"] as const,
  through = ["clockIn", "clockToWest", "south"] as const,
  daxue = ["hospital", "daxueEast", "beachEast"] as const,
  byHospital = ["daxueWest", "harbour"] as const,
  coastal = ["hulishanEast", "pearlEast"] as const,
  beach = ["pearlWest", "hulishanWest", "beachWest"] as const,
  dorm = ["hulishanEast", "zengNorth", "flatsIn"] as const,
  reverseDorm = ["flatsOut", "zengSouth", "hulishanWest", "beachWest"] as const,
  nearBridge = ["yanwu", "upEast", "seaEast", "beachEast"] as const,
  toClock = ["seaWest", "downEast", "yanwuBack", "westToClock"] as const,
  fromBridge = ["bridgeIn", "viaductEast", "seaEast", "beachEast"] as const,
  toBridge = ["seaWest", "viaductWest", "bridgeOut"] as const,
  peninsula = ["shapo", "artMuseum", "minzu"] as const,
  diversion = ["shapo", "detour", "detourExit"] as const,
  bypass = [...diversion, "upWest", "bridgeOut"] as const,
  toYard = ["yardIn", "yardOut", "beachWest"] as const,
  toSouth = ["westToClock", "danIn", "terminal"] as const,
  backToGate = [...toClock, "danIn", "terminal"] as const;

function clock(number: string, to: string, service: Service) {
  return line(
    number,
    service,
    trip(gate, ["clockIn", "danIn", "terminal"], "south"),
    trip(to, ["danOut", "clockOut"]),
  );
}
function alongSea(number: string, to: string, service: Service) {
  return line(
    number,
    service,
    trip(to, [...fromBridge, ...coastal], ...artOut),
    trip(bank, [...beach, ...toBridge], ...artIn),
  );
}

export const lines: Line[] = [
  line(
    "1",
    "常规",
    trip(gate, arrive, "poly", "south"),
    trip("火车站南广场", [...danan, ...peninsula], "north", "west", ...westEnd),
  ),
  line(
    "2",
    "常规",
    trip(east, [...into, ...daxue, ...coastal], "poly", "west", "hospital", ...artOut),
    trip(bank, [...beach, ...byHospital, ...peninsula], ...artIn, "hospitalBack", ...westEnd),
  ),
  line(
    "20",
    "常规",
    trip(
      home,
      [...into, ...daxue, ...dorm],
      "poly",
      "west",
      "hospital",
      ...homeIn,
      "qiantian",
      "flats",
    ),
    trip(
      "枋湖文旅中心",
      [...reverseDorm, ...byHospital, ...peninsula],
      "qiantianBack",
      ...homeOut,
      "hospitalBack",
      ...westEnd,
    ),
  ),
  line(
    "21",
    "常规",
    trip(stop, [...into, ...daxue, "yardIn"], "poly", "west", "hospital", "yard"),
    trip(
      "莲坂国贸",
      ["yardOut", "beachWest", ...byHospital, ...peninsula],
      "baicheng",
      "hospitalBack",
      ...westEnd,
    ),
  ),
  line(
    "22",
    "常规",
    trip(home, [...into, ...nearBridge, ...dorm], "poly", "west", ...homeIn, "qiantian", "flats"),
    trip("高崎公交场站", [...reverseDorm, ...toBridge], "qiantianBack", ...homeOut),
  ),
  alongSea("29", "软件园", "常规"),
  clock("32", "松柏汇成", "常规"),
  line(
    "45",
    "常规",
    trip(gate, arrive, "poly", "south"),
    trip("金尚公交场站", [...danan, "yanwu", "upWest", "bridgeOut"], "north", "west"),
  ),
  line(
    "47",
    "常规",
    trip(gate, [...beach, ...backToGate], ...artIn, "westBack", "south"),
    trip("软件园", [...danan, ...daxue, ...coastal], "west", "hospital", ...artOut),
  ),
  line(
    "48",
    "常规",
    trip("溪头下公交场站", [...into, ...nearBridge, ...coastal], "poly", "west", ...artOut),
    trip("莲坂国贸", [...beach, ...toBridge], ...artIn),
  ),
  line(
    "52",
    "常规",
    trip(home, ["pearlWest", "zengNorth", "flatsIn"], "pearlBack", "zeng", "xibian", "flats"),
    trip("火车站南广场", ["flatsOut", "turnPolice", "policeOut"], "xibianBack", "police"),
  ),
  line("71", "常规", trip("BRT第一码头", [...into, ...peninsula], "poly", "west", ...westEnd)),
  line(
    "86",
    "常规",
    trip(stop, [...into, ...daxue, "yardIn"], "poly", "west", "hospital", "yard"),
    trip(
      "枋湖文旅中心",
      ["yardOut", "beachWest", ...byHospital, ...peninsula],
      "baicheng",
      "hospitalBack",
      ...westEnd,
    ),
  ),
  line(
    "87",
    "常规",
    trip(east, [...through, ...daxue, ...coastal], "north", "west", "hospital", ...artOut),
    trip(
      "邮轮母港公交场站",
      [...beach, ...byHospital, "westToClock", "clockOut"],
      ...artIn,
      "hospitalBack",
      "westBack",
    ),
  ),
  line(
    "92",
    "常规",
    trip(
      "厦大西村",
      [...beach, ...toClock],
      "pearlBack",
      "artsBack",
      "huliBack",
      "baicheng",
      "westBack",
    ),
    trip(
      "五通东宅公交场站",
      ["interchange", "clockToWest", "south", ...nearBridge, ...coastal],
      "west",
      ...artOut,
    ),
  ),
  line(
    "96",
    "常规",
    trip(stop, [...into, ...nearBridge, "yardIn"], "poly", "west", "yard"),
    trip("莲花五村", ["yardOut", "beachWest", ...toBridge], "baicheng"),
  ),
  line(
    "100",
    "常规",
    trip("思明青少年宫", ["museum", "honey", "minzu"], "honey", "boat"),
    trip("中山公园", ["toCity"], "youthNorth"),
  ),
  line("198", "常规", trip("思明青少年宫", ["city", "liToDan", "clockOut"], "youth", "poly")),
  alongSea("310", east, "定制"),
  line(
    "314",
    "上课日",
    trip("思明青少年宫", ["city", "south", ...peninsula], "youth", "poly", "west", ...westEnd),
  ),
  line(
    "318",
    "定制",
    trip("火车站南广场", ["pearlWest", "zengNorth", "policeOut"], "pearlBack", "zeng", "police"),
  ),
  line(
    "759快线",
    "常规",
    trip("厦大西村", ["tunnelWest", "downEast", "yanwuBack", "westToClock"], "westBack"),
    trip(
      "厦大翔安校区",
      ["interchange", "clockToWest", "south", "yanwu", "upEast", "tunnelEast"],
      "west",
    ),
  ),
  line(
    "B1",
    "节假日",
    trip(gate, ["bridgeIn", "downWest", "yanwuBack", ...toSouth], "south"),
    trip(bank, [...danan, ...peninsula], "west", "shapo", "gallery"),
  ),
  line(
    "B3",
    "接驳",
    trip(
      "溪头下公交场站",
      [...through, ...diversion, "upEast", "seaEast", "beachEast", ...coastal],
      "west",
      "shapo",
      "huli",
    ),
    trip("东渡客运码头", [...beach, ...toClock, "clockOut"], "baicheng", "westBack"),
  ),
  line(
    "B5",
    "节假日",
    trip(
      stop,
      [...through, ...diversion, "upEast", "seaEast", "beachEast", "yardIn"],
      "west",
      "shapo",
      "yard",
    ),
    trip("中山公园", ["yardOut", "beachWest", ...toClock, "clockOut"], "baicheng", "westBack"),
  ),
  line("B6", "节假日", trip("植物园", [...beach, ...toClock, "clockOut"], "baicheng", "westBack")),
  line(
    "B7",
    "接驳",
    trip("会展中心公交场站", [...fromBridge, ...coastal], "huli", "pearl"),
    trip(bank, [...beach, ...toBridge], "pearlBack", "baicheng"),
  ),
  clock("B9", "滨南公交综合楼", "节假日"),
  line(
    "B11",
    "节假日",
    trip(gate, [...beach, ...backToGate], "pearlBack", "huliBack", "baicheng", "westBack", "south"),
    trip("溪头下公交场站", [...danan, ...nearBridge, ...coastal], "west", "huli", "pearl"),
  ),
  clock("B100", "霞溪路", "接驳"),
  line(
    "D100",
    "定制",
    trip(home, [...fromBridge, ...dorm], "huli", "zeng", "xibian", "qiantian", "flats"),
    trip(
      "高崎公交场站",
      [...reverseDorm, ...toBridge],
      "qiantianBack",
      "xibianBack",
      "zengBack",
      "baicheng",
    ),
  ),
  line(
    "D520",
    "定制",
    trip(
      gate,
      [...reverseDorm, ...byHospital, ...toSouth],
      ...homeOut,
      "hospitalBack",
      "westBack",
      "south",
    ),
    trip(home, [...danan, ...daxue, ...dorm], "west", "hospital", ...homeIn, "flats"),
  ),
  line(
    "J101",
    "观光",
    trip("海上世界", [...beach, ...toBridge], ...artIn),
    trip(
      "曾厝垵李氏宗祠",
      [
        "fromHarbour",
        "fromMuseum",
        "south",
        ...nearBridge,
        "hulishanEast",
        "zengNorth",
        "policeOut",
      ],
      "honeyBack",
      "poly",
      "west",
      "huli",
      "zeng",
    ),
  ),
  line(
    "J103",
    "观光",
    trip(
      "国家会计学院",
      [...beach, ...backToGate, "danOut", "clockOut"],
      "pearlBack",
      "huliBack",
      "baicheng",
      "westBack",
      "south",
    ),
    trip("国家会计学院", [...through, ...nearBridge, ...coastal], "west", "huli", "pearl"),
  ),
  line("J105", "观光", trip("软件园一期", ["toInstitute", "policeOut"], "police")),
  line(
    "北站快线",
    "接驳",
    trip("黄厝公交场站", [...fromBridge, ...coastal], "huli"),
    trip("厦门北站", [...beach, ...toBridge], "baicheng"),
  ),
  line(
    "鹭岛观光旅游2线",
    "观光",
    trip("鼓浪屿东渡客运码头站", [...beach, ...toBridge], "pearlBack", "huliBack", "baicheng"),
  ),
  line(
    "鹭岛观光夜游线",
    "观光",
    trip("中山路海滨大厦", [...fromBridge, ...toYard, ...toBridge], "baicheng"),
  ),
  line(
    "思明校区环线",
    "校内",
    trip(
      "明培体育馆",
      ["gym", "kelihall", "reservoir", "kindergarten", "toVillage", "toGym"],
      "gym",
      "science",
      "keli",
      "lake",
      "circle",
      "seaview",
      "nursery",
      "village",
      "scienceWest",
    ),
  ),
  line(
    "海韵高峰专线",
    "校内",
    trip(
      "明培体育馆",
      ["flatsOut", "teaching", "toGardens", "gardenWest", "kindergarten", "toVillage", "toGym"],
      "student",
      "teaching",
      "village",
      "scienceWest",
    ),
    trip(
      "海韵学生公寓",
      [
        "gym",
        "kelihall",
        "southVillage",
        "toHaibin",
        "classroom",
        "gardenEast",
        "fromGardens",
        "toFlats",
        "flatsIn",
      ],
      "gym",
      "science",
      "jianwen",
      "teachingBack",
    ),
  ),
  // Shapowei restrictions can change. Keep exceptional stops discoverable
  // without double-counting the regular fleet.
  ...["1", "2", "20", "71"].map((n) =>
    line(
      n,
      "限行绕行",
      trip(
        "演武西路方向",
        n === "1"
          ? [...arrive, ...danan, ...bypass]
          : n === "71"
            ? [...into, ...bypass]
            : [...(n === "2" ? beach : reverseDorm), ...byHospital, ...bypass],
        "shapo",
        "yanwu",
      ),
    ),
  ),
];
