import { entrances } from "./college-steps";
import lots from "../../../../../data/survey/haiyun-neighbors/footprints.json" with { type: "json" };
import { elevation } from "./geography";
import { terrainHeight } from "./relief";

// Local frames face +Z, just like Campus.place. These are model metres, not
// surveyed entrances. See not-code/siming-colleges.md for the location sources.
export type CollegeFrame = readonly [east: number, south: number, yaw: number];
type View = readonly [
  eyeX: number,
  eyeY: number,
  eyeZ: number,
  targetX: number,
  targetY: number,
  targetZ: number,
  verticalFov: number,
  light: number,
];
export type CollegeScene = {
  id: string;
  name: string;
  building: string;
  area: string;
  note: string;
  source: string;
  views: readonly View[];
};

// Reuse the GLB lot schedule so a corrected site plan also moves the detail
// layer and the corresponding ground-level and aerial cameras.
const phaseTwoLot = (id: string) => lots.buildings.find((b) => b.id === id)!;
export const phaseTwoSites = {
  sports: phaseTwoLot("N01"),
  filmWest: phaseTwoLot("N02"),
  filmEast: phaseTwoLot("N03"),
  dewangB: phaseTwoLot("N04"),
  dewangA: phaseTwoLot("N05"),
  sportsSouth: phaseTwoLot("N06"),
};
function lotFrame({ x, z, yaw }: (typeof lots.buildings)[number]): CollegeFrame {
  return [x, z, yaw];
}
const pi = Math.PI;
export const collegeFrames = {
  nanguang: entrances.nanguang,
  nanguangField: [-636.2, 41.95, -0.2883],
  nanan: entrances.nanan,
  nananField: [-814.9, 20.05, 0.2326],
  chengzhi: [-541.85, 113.1, -1.1325],
  lianxing: [-566.3, 37.15, -0.3267],
  education: [-435.85, 79.9, 0.1515],
  news: [-391.2, 63.6, 0.1161],
  dezhen: [-341.25, 31.9, -3.0064],
  nangying: [-1112.8, -310.2, -0.4388],
  economics: [-1084.75, -506.05, -0.0068],
  chow: [-1051.85, -560.4, 0],
  yixuan: [-987.4, -501.15, -0.0016],
  chemistry: [-1115.85, -444.75, 3.1392],
  taiwan: [-991.8, -353.35, 0.0236],
  shengnuo: [-664.85, -693.85, 1.1836],
  lingfeng: [-693.6, -688.85, -0.383],
  jiageng1: [-707.95, -392.75, 1.164],
  jiageng2: [-708.095, -369.144, 1.16],
  jiageng4: [-746.43, -281.13, 1.16],
  jiageng5: [-789.45, -207, 1.1532],
  architecture: [-982, 152, (-9.5 * pi) / 180],
  law: [245, 254, pi],
  lawEast: [316, 294, pi],
  arts: [475.8, 412.6, -pi / 2 - 0.052],
  pool: [-1240, -150, pi / 2 - 0.54],
  haiyunA: [906, 486, pi - 0.21],
  haiyunB: [873, 479, pi - 0.21],
  haiyunC: [840, 472, pi - 0.21],
  research: [730, 401, pi / 2 + 0.015],
  physics: [757, 347, 0.01],
  teaching: [908, 429, -0.09],
  sports: lotFrame(phaseTwoSites.sports),
  sportsSouth: lotFrame(phaseTwoSites.sportsSouth),
  filmWest: lotFrame(phaseTwoSites.filmWest),
  filmEast: lotFrame(phaseTwoSites.filmEast),
  dewangB: lotFrame(phaseTwoSites.dewangB),
  dewangA: lotFrame(phaseTwoSites.dewangA),
} as const satisfies Record<string, CollegeFrame>;

type Place = keyof typeof collegeFrames;

// Walking views follow the ground at the eye. Raised views keep their
// height above the building, including when the camera looks over a valley.
function siteView([x, y, z, tx, ty, tz, fov, light]: View, base = terrainHeight(tx, tz)): View {
  const floor = terrainHeight(x, z);
  const eye = y + (y < 5 ? floor : base);
  const clearance = floor + elevation(x, z, floor) + 1.45;
  return [x, Math.max(eye, clearance), z, tx, base + ty, tz, fov, light];
}

// Specify compositions in the building frame, so a corrected footprint moves
// the eye, its subject and the model together. Heights are relative to the site.
function view(
  place: Place,
  x: number,
  y: number,
  z: number,
  u: number,
  h: number,
  v: number,
  fov: number,
  light = 0,
): View {
  const [east, south, yaw] = collegeFrames[place];
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return siteView(
    [
      east + x * c + z * s,
      y,
      south - x * s + z * c,
      east + u * c + v * s,
      h,
      south - u * s + v * c,
      fov,
      light,
    ],
    terrainHeight(east, south),
  );
}

export const collegeScenes: readonly CollegeScene[] = [
  {
    id: "history",
    name: "历史与文化遗产学院",
    area: "建南楼群",
    building: "南光楼",
    note: "从上弦场看南光楼，红瓦间露出带圆窗的山墙。走近正门，可以看见石拱上的楔形拱心石。",
    source: "https://history.xmu.edu.cn/info/1501/30522.htm",
    views: [
      view("nanguangField", -6, 18.5, 65, 0, 8.7, -1.5, 36),
      view("nanguang", 4, 1.7, 15, 0, 3.8, 3.7, 40, 3),
    ],
  },
  {
    id: "chinese",
    name: "中国语言文学系",
    area: "建南楼群",
    building: "南光楼",
    note: "中文系与历史与文化遗产学院共用南光楼。中央门廊两侧的拱洞较窄，廊内是深色木门。",
    source: "https://chinese.xmu.edu.cn/info/1661/39442.htm",
    views: [
      view("nanguang", -1.6, 1.72, 18, 0, 4.1, 1.6, 38),
      view("nanguangField", 34, 15, 33, 2, 8.7, -3, 33, 1),
    ],
  },
  {
    id: "phi",
    name: "哲学系",
    area: "南光片区",
    building: "联兴楼、南光楼",
    note: "哲学系在联兴楼和南光楼均有教学活动。从联兴楼的折返楼梯，转到南光楼东翼的拱窗。",
    source: "https://phi.xmu.edu.cn/",
    views: [
      view("lianxing", 4, 2.2, 24, 0, 6.4, 0, 44),
      view("nanguangField", 34, 2.3, 22, 20, 6.4, -2.7, 43),
    ],
  },
  {
    id: "guoguan",
    name: "国际关系学院／南洋研究院",
    area: "建南楼群",
    building: "南安楼",
    note: "南安楼前的纪念石刻着“1956 南洋研究所”。从石旁向上看，红砖角饰连接门廊和山墙。",
    source: "https://guoguan.xmu.edu.cn/info/1078/57465.htm",
    views: [
      view("nanan", -12, 2.3, 22.56, -2.8, 6.87, 2.87, 48),
      view("nanan", -9, 1.55, 11, -5, 2.25, 5.2, 43, 3),
    ],
  },
  {
    id: "spa",
    name: "公共事务学院",
    area: "建南楼群",
    building: "成智楼",
    note: "成智楼守着建南楼群东端。三联拱窗、红色百叶和逐层收分的石山墙朝向上弦场。",
    source: "https://spa.xmu.edu.cn/xygk1/xyjj.htm",
    views: [
      view("chengzhi", 5, 2.8, 31, 0, 9.4, 0, 46),
      view("chengzhi", -21, 13, 29, 0, 10.8, 0, 40, 1),
    ],
  },
  {
    id: "comm",
    name: "新闻传播学院",
    area: "南光片区",
    building: "新闻楼",
    note: "新闻楼靠近白城。走近门廊，可以看清浅色方柱与墙角的砖带。",
    source: "https://comm.xmu.edu.cn/",
    views: [view("news", -5.8, 3.8, 18.8, 0, 6.65, 1, 49), view("news", 20, 21, 32, 0, 7, -2, 38)],
  },
  {
    id: "cflc",
    name: "外文学院",
    area: "南光片区",
    building: "德贞楼（南光三）",
    note: "沿南光路向东到德贞楼。横向展开的红瓦屋面下，中段门厅和两侧窗列彼此呼应。",
    source: "https://cflc.xmu.edu.cn/info/1231/8885.htm",
    views: [
      view("dezhen", -5, 2.6, 24, 0, 7, 1, 43),
      view("dezhen", 25, 30, 41, 0, 6.5, -5, 40, 1),
    ],
  },
  {
    id: "marx",
    name: "马克思主义学院",
    area: "群贤片区",
    building: "囊萤楼",
    note: "从群贤校门进校可见囊萤楼。屋面两端略高，石窗套与红砖在檐下交替出现。",
    source: "https://marx.xmu.edu.cn/xygk/zzjg.htm",
    views: [
      view("nangying", -8, 2.3, 30, 0, 6.9, 0, 39),
      view("nangying", 18, 9, 23, 3, 7.3, -1, 38, 1),
    ],
  },
  {
    id: "soe",
    name: "经济学院",
    area: "群贤片区",
    building: "经济楼",
    note: "经济楼正面有连续的圆拱。中轴的铜像、挑出的三拱门廊和白色山墙依次叠在一起。",
    source: "https://soe.xmu.edu.cn/info/6411/1064995.htm",
    views: [
      view("economics", 0.4, 1.67, 16.24, 0, 8.1, 2.4, 77),
      view("economics", 26, 5.4, 34, 0, 9.7, 2.7, 35, 1),
    ],
  },
  {
    id: "chem",
    name: "化学化工学院",
    area: "群贤片区",
    building: "卢嘉锡楼与化学楼群",
    note: "循文庆湖西侧的化学楼群走到卢嘉锡楼。近看门厅双层拱框，远看连廊串起的几片院落。",
    source: "https://chem.xmu.edu.cn/",
    views: [
      view("chemistry", 5.3, 2.1, 25, 0, 6.9, 0, 45),
      view("chemistry", 35, 47, 47, -40, 8, -22, 42),
    ],
  },
  {
    id: "sbd",
    name: "智能制造学院",
    area: "群贤片区",
    building: "亦玄馆",
    note: "智能制造学院（萨本栋微米纳米科学技术研究院）在思明校区的联系点是亦玄馆。门前石碑记载馆名来历，远处是两端翘起的屋脊。",
    source: "https://sbd.xmu.edu.cn/dwgk/lxwm.htm",
    views: [
      view("yixuan", -10, 2.4, 22, -5.4, 4.9, 1, 42),
      view("yixuan", -15, 24.2, 57, 0, 7.3, -3, 37, 1),
    ],
  },
  {
    id: "cm",
    name: "材料学院",
    area: "凌峰片区",
    building: "圣诺楼、凌峰楼",
    note: "凌峰路旁的材料学院楼群靠着五老峰。入口有浅弧形门楣和石阶，右柱的竖匾上写着“材料学院”。",
    source: "https://cm.xmu.edu.cn/",
    views: [
      view("shengnuo", 2.6, 1.9, 12, 0, 4.8, 1.3, 49),
      view("shengnuo", 10.3, 3.9, 17.6, 1, 5.3, 1, 42),
    ],
  },
  {
    id: "sm",
    name: "管理学院",
    area: "嘉庚楼群",
    building: "保欣丽英楼（嘉庚一）",
    note: "从芙蓉湖畔望向嘉庚楼群，北端是保欣丽英楼。红瓦屋顶和竖窗沿着湖岸排列。",
    source: "https://sm.xmu.edu.cn/xygk/lxwm.htm",
    views: [
      view("jiageng1", 0.7, 2.8, 37, 0, 13.7, 0, 47),
      view("jiageng1", 37, 34, 60, -18, 17, -8, 38),
    ],
  },
  {
    id: "cfee",
    name: "卓越工程师学院",
    area: "嘉庚楼群",
    building: "钟铭选楼（教学活动点）",
    note: "学院在思明、翔安均开展活动。思明校区的钟铭选楼又称嘉庚五，104 室曾举办校企联培座谈会。",
    source: "https://cfee.xmu.edu.cn/info/1151/2455.htm",
    views: [
      view("jiageng5", 2, 2.4, 25, 0, 8.2, 0, 48),
      view("jiageng5", -22, 19, 37, 0, 7.9, -7, 39, 1),
    ],
  },
  {
    id: "archt",
    name: "建筑与土木工程学院",
    area: "大学路",
    building: "曾呈奎楼",
    note: "曾呈奎楼朝海一侧铺红瓦，东侧可见两座小山墙。转入中庭看白色张拉顶棚和环廊。",
    source: "https://archt.xmu.edu.cn/xygk/lxfs.htm",
    views: [
      view("architecture", 66, 32, 39, 6, 8.9, -3, 40),
      view("architecture", 15.7, 1.72, 0.05, 16.76, 8.91, -14, 73),
    ],
  },
  {
    id: "law",
    name: "法学院",
    area: "海滨东区",
    building: "法学院大楼",
    note: "棕榈之间的长阶通向法学院老楼。转到新楼，门楣上是中英文金字，雨棚下悬着一对灯笼。",
    source: "https://law.xmu.edu.cn/shpxyfw/lxwm.htm",
    views: [
      view("law", 0, 1.65, 43, 0, 11.8, 0, 44),
      view("lawEast", -3.7, 1.74, 14.5, -0.35, 4.61, 3.9, 43.2, 3),
    ],
  },
  {
    id: "art",
    name: "艺术学院",
    area: "海滨东区",
    building: "艺术学院楼群",
    note: "临海一侧是弧形白墙与深蓝窗带。西院台阶上方，连桥从工作室接到圆形楼梯间。",
    source: "https://art.xmu.edu.cn/xygk1/xyjj.htm",
    views: [
      siteView([485.7, 2.12, 472, 488.3, 17.13, 437.9, 33.6, 0]),
      view("arts", -23, 2, 34, -26, 9.2, 5, 44),
    ],
  },
  {
    id: "ssa",
    name: "社会与人类学院",
    area: "海韵园",
    building: "海韵园行政楼 A 栋",
    note: "学院办公室在海韵园行政楼 A 栋。沿南排坡屋顶走到端部，可以看到面向园门的题字山墙。",
    source: "https://ssa.xmu.edu.cn/xygkl/xyjg/xybgs.htm",
    views: [
      view("haiyunA", 4.7, 2.2, 28, 0, 6.1, 11.5, 52),
      siteView([953, 31, 453, 894, 14, 483, 38, 0]),
    ],
  },
  {
    id: "math",
    name: "数学科学学院",
    area: "海韵园",
    building: "海韵园行政楼 B、C 栋",
    note: "B 栋的红砖柱上有蓝色竖排院名。沿入口往西走，在 C 栋窗前还能看见花岗岩院石。",
    source: "https://math.xmu.edu.cn/xygk/jgsz.htm",
    views: [
      view("haiyunB", 1, 2.2, 29, 0, 6.7, 11.4, 47),
      view("haiyunC", 10.4, 2.1, 22, 5, 2.8, 13.4, 46),
    ],
  },
  {
    id: "film",
    name: "电影学院",
    area: "海韵园",
    building: "海韵园行政楼 C 栋",
    note: "电影学院办公室位于行政楼 C 栋。楼前的小径连接数学科学学院，几段斜屋面向海依次展开。",
    source: "https://film.xmu.edu.cn/xygk/xybgs.htm",
    views: [
      view("haiyunC", -6, 2.5, 30, -5, 7.9, 11.6, 50),
      view("haiyunC", 38, 34, 36, -14, 13, 1.5, 39, 1),
    ],
  },
  {
    id: "cpst",
    name: "物理科学与技术学院",
    area: "海韵园",
    building: "海韵园物理大楼",
    note: "物理大楼入口有弧形百叶窗带。白色圆柱托起写有中英文院名的门楣。",
    source: "https://cpst.xmu.edu.cn/xygk/lxwm.htm",
    views: [
      view("physics", 4.36, 2.51, 20.93, 5.11, 5.12, 12.9, 60),
      view("physics", -9.6, 17, 29.6, 3.8, 8.2, 10.2, 41, 3),
    ],
  },
  {
    id: "ai",
    name: "人工智能学院",
    area: "海韵园",
    building: "科研一号楼",
    note: "学院公布的招生联系点在科研一号楼 107 室。沿楼前小路看过去，窗外的遮阳板逐层展开。",
    source: "https://ai.xmu.edu.cn/info/1731/7125.htm",
    views: [
      view("research", -4.8, 1.9, 18.7, 0, 4.9, 9.3, 56),
      view("research", -21, 42, 22.5, 0, 15.8, 6.5, 54),
    ],
  },
  {
    id: "nec",
    name: "继续教育学院",
    area: "海韵园",
    building: "海韵园教学区",
    note: "学院公布的通讯地址为思明校区海韵园。这里从园门和教学区主路观察学院所在园区。",
    source: "https://nec.xmu.edu.cn/gywm/lxwm.htm",
    views: [
      siteView([981, 3.5, 482, 934, 9.2, 475.5, 47, 0]),
      siteView([1020, 88, 357, 872, 12, 449, 35, 1]),
    ],
  },
  {
    id: "tyjxb",
    name: "体育教学部",
    area: "演武片区",
    building: "王清明游泳馆",
    note: "体育教学部办公室在游泳馆三楼。从入口望向弧形看台一侧，可以看到白色桁架与红砖墙。",
    source: "https://tyjxb.xmu.edu.cn/bmgk/lxwm.htm",
    views: [
      siteView([-1220.101, 1.67, -138.072, -1229.33, 4.86, -143.604, 68, 3]),
      view("pool", 35, 20, 53, 0, 10.5, 4, 38),
    ],
  },
  {
    id: "ihe",
    name: "教育研究院",
    area: "南光片区",
    building: "黄宜弘楼",
    note: "黄宜弘楼在新闻楼西侧，淡粉色墙面上写着楼名。从圆柱之间抬头，可以看到红砖雨棚下的条灯。",
    source: "https://ihe.xmu.edu.cn/gywm/zzjg.htm",
    views: [
      view("education", 7.2, 3.1, 14.3, 0.8, 5.16, 2.6, 49),
      view("education", 17, 25, 39, 0, 8, -4, 38),
    ],
  },
  {
    id: "gifts",
    name: "台湾研究院",
    area: "群贤片区",
    building: "台湾研究院楼",
    note: "从群贤二后侧的小路看研究院。入口藏在楼体转折处，往西是化学楼群。",
    source: "https://gifts.xmu.edu.cn/",
    views: [view("taiwan", 2, 2.2, 17, 0, 6.4, 1.1, 52), view("taiwan", -15, 39, 32, 5, 6, -4, 40)],
  },
  {
    id: "wise",
    name: "王亚南经济研究院",
    area: "群贤片区",
    building: "经济楼 A 座",
    note: "研究院与经济学院同处经济楼。由侧面看门廊，可以分辨三道拱券和后面的成排小拱窗。",
    source: "https://wise.xmu.edu.cn/gywm/lxwm.htm",
    views: [
      view("economics", -26, 2.2, 28, -4.1, 8.4, 2.5, 39),
      view("economics", 7, 2, 15, 0, 3.6, 5, 47, 3),
    ],
  },
  {
    id: "chow",
    name: "邹至庄经济研究院",
    area: "群贤片区",
    building: "经济楼 N 座",
    note: "经济楼内侧的玻璃连廊架在门厅上方。深色边框、短阶和英文院名标出研究院入口。",
    source: "https://chow.xmu.edu.cn/xygk/xzbgs.htm",
    views: [
      view("chow", -1.8, 1.9, 11.7, 0, 4.3, 2.1, 53),
      view("chow", 12, 4.1, 13, 0, 4, 1.8, 42, 3),
    ],
  },
  {
    id: "ifas",
    name: "财务管理与会计研究院",
    area: "嘉庚楼群",
    building: "成枫楼（嘉庚二）",
    note: "沿芙蓉湖面向嘉庚楼群，成枫楼在颂恩楼北侧。两座楼间有一段低矮的红瓦廊道。",
    source: "https://ifas.xmu.edu.cn/",
    views: [
      view("jiageng2", -6, 2.4, 12.5, -1.1, 5.8, 0.5, 47),
      view("jiageng2", -23, 32, 65, -9, 17, -5, 40, 1),
    ],
  },
  {
    id: "brri",
    name: "一带一路研究院",
    area: "嘉庚楼群",
    building: "祖营楼（嘉庚四）",
    note: "祖营楼位于颂恩楼南侧。从湖边看红瓦屋顶，沿正面窗带走近一层门厅。",
    source: "https://brri.xmu.edu.cn/gywm/lian_xi_wo_m.htm",
    views: [
      view("jiageng4", -10, 3.7, 38, -1.2, 14.9, 0, 48),
      view("jiageng4", -8, 3.2, 13, -0.9, 5.1, 0.6, 41, 3),
    ],
  },
  {
    id: "scsi",
    name: "南海研究院",
    area: "建南楼群",
    building: "南安楼",
    note: "南海研究院的通讯地址在南安楼。沿东翼回望，拱窗、百叶和中央门廊围出前庭。",
    source: "https://scsi.xmu.edu.cn/",
    views: [
      view("nanan", 19, 4, 23, 6, 6.7, -1, 41),
      view("nananField", 22, 19.4, 38, 0, 8.1, -4, 35),
    ],
  },
  {
    id: "film2",
    name: "电影学院大楼（二期）",
    area: "海韵园二期",
    building: "电影学院大楼",
    note: "沿榕树广场看东南角的“智慧树”悬挑，再绕到北面看红色取景框。电影学院现址另见行政楼 C 栋。",
    source: "https://jjc.xmu.edu.cn/info/1281/57561.htm",
    views: [
      view("filmEast", 34.1, 3.05, 49.5, 8.71, 10.94, 15.7, 46),
      view("filmWest", 2.8, 3.8, -39.7, 0, 10.75, -20.7, 66),
      view("filmWest", -29, 3.5, 50, 3.5, 11, 21.1, 47),
    ],
  },
  {
    id: "sports2",
    name: "综合文体中心（二期）",
    area: "海韵园二期",
    building: "综合文体中心大楼",
    note: "南侧宽阶通向三开间玻璃门。沿东侧走到东北角，砖红色窗带上方的白色遮阳板连续转过墙角。",
    source: "https://jjc.xmu.edu.cn/info/1281/58291.htm",
    views: [
      view("sportsSouth", 1.5, 2.4, 28.8, 0, 7.12, 6.4, 45),
      view("sports", 44.9, 4.5, -49, 17, 8.08, -29, 39),
      view("sports", 46.9, 2.8, 7, 24, 7.4, 3, 46),
    ],
  },
  {
    id: "dewang",
    name: "德旺商学院大楼（二期）",
    area: "海韵园二期",
    building: "德旺商学院大楼 A、B 栋",
    note: "A 栋东面有成对的方柱和格栅雨棚。B 栋北面有连续横窗，换个角度还能看到通高的红褐色竖柱。管理学院的通讯地址仍是保欣丽英楼。",
    source: "https://jjc.xmu.edu.cn/info/1281/59951.htm",
    views: [
      view("dewangA", 62.9, 2.8, 1.25, 36, 9.28, 0, 47, 0),
      view("dewangB", -2.1, 2.6, -42, 0, 9.5, -15.5, 47),
      view("dewangB", -50, 3.7, 9.5, -25.8, 9.3, 1.2, 51),
    ],
  },
] as const;
