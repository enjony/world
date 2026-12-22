import mooring from "../pages/home/mooring.json" with { type: "json" };
import registry from "../pages/home/reference-views.json" with { type: "json" };

type SceneName = keyof typeof registry;
type CameraView = [number, number, number, number, number, number, number, number];
type Entry = [area: string, category: string, landmark?: string, defaultAngle?: number];

// Keep coordinates in the game's camera registry. The index only adds geography,
// category and an optional link to a model projection.
const entries: Record<SceneName, Entry> = {
  群贤校门: ["群贤与演武", "校门与交通"],
  厦大南门: ["群贤与演武", "校门与交通"],
  群贤楼群: ["群贤与演武", "教学与文化", "qunxian"],
  陈嘉庚铜像: ["群贤与演武", "教学与文化"],
  鲁迅纪念馆: ["群贤与演武", "教学与文化"],
  演武场: ["群贤与演武", "体育场馆"],
  明培体育馆: ["群贤与演武", "体育场馆", "mingpei"],
  王清明游泳馆: ["群贤与演武", "体育场馆", "pool"],

  大南校门: ["嘉庚与建南", "校门与交通", "danan"],
  大南校门公交场站: ["嘉庚与建南", "校门与交通"],
  思明校区图书馆总馆: ["嘉庚与建南", "教学与文化", "library"],
  颂恩楼: ["嘉庚与建南", "教学与文化", "songen"],
  芙蓉湖与嘉庚楼群: ["嘉庚与建南", "景观与广场"],
  鲁迅广场: ["嘉庚与建南", "景观与广场"],
  科学艺术中心: ["嘉庚与建南", "教学与文化", "science"],
  建南大会堂: ["嘉庚与建南", "教学与文化", "jiannan"],
  上弦场: ["嘉庚与建南", "体育场馆"],

  自钦楼: ["芙蓉与凌云", "教学与文化", "ziqin"],
  三家村广场: ["芙蓉与凌云", "景观与广场"],
  芙蓉宿舍楼群: ["芙蓉与凌云", "食宿生活"],
  芙蓉餐厅: ["芙蓉与凌云", "食宿生活"],
  勤业餐厅: ["芙蓉与凌云", "食宿生活"],
  "情人谷（思源谷）": ["芙蓉与凌云", "景观与广场"],
  "思源谷 · 水上训练基地": ["芙蓉与凌云", "体育场馆", undefined, 4],
  凌云隧道: ["芙蓉与凌云", "校门与交通"],
  芙蓉隧道西口: ["芙蓉与凌云", "校门与交通", "furong"],
  芙蓉隧道内部: ["芙蓉与凌云", "校门与交通"],
  芙蓉隧道东口: ["芙蓉与凌云", "校门与交通"],

  白城校门: ["白城与海滨", "校门与交通"],
  东区校门: ["白城与海滨", "校门与交通"],
  白城天桥: ["白城与海滨", "校门与交通"],
  白城沙滩: ["白城与海滨", "景观与广场"],
  海滨东区教工住宅: ["白城与海滨", "食宿生活"],
  海滨餐厅: ["白城与海滨", "食宿生活"],
  艺术学院: ["白城与海滨", "教学与文化", "art"],
  法学院: ["白城与海滨", "教学与文化", "law"],

  海韵园一期教学与实验楼群: ["海韵园与学生公寓", "教学与文化", "haiyun-teaching", 2],
  海韵学生公寓入口与生活区: ["海韵园与学生公寓", "食宿生活"],
  海韵学生住宿楼群: ["海韵园与学生公寓", "食宿生活", "haiyun-student"],
  海韵学生公寓餐厅: ["海韵园与学生公寓", "食宿生活"],
  海韵学生公寓图书馆: ["海韵园与学生公寓", "教学与文化"],
  海韵北区住宅门: ["海韵园与学生公寓", "校门与交通"],
  海韵北区教工住宅: ["海韵园与学生公寓", "食宿生活", "haiyun-staff", 2],

  南普陀寺: ["校园周边", "教学与文化"],
  五老峰: ["校园周边", "景观与广场"],
  世茂双子塔: ["校园周边", "景观与广场"],
  演武大桥: ["校园周边", "校门与交通"],
  厦门软件园一期: ["校园周边", "教学与文化"],
  环岛南路: ["校园周边", "校门与交通"],
};

export const scenes = (Object.keys(entries) as SceneName[]).map((name) => {
  const [area, category, landmark, angle = 1] = entries[name];
  return { name, area, category, landmark, angle, views: registry[name] as CameraView[] };
});
export type CampusScene = (typeof scenes)[number];

// These model viewpoints are separate from the numbered real-world photo pairs.
export interface Topic {
  id: string;
  name: string;
  target: [number, number, number];
  eye: [number, number, number];
  width: number;
  note: string;
  source: string;
  url: string;
  gamePlace?: string;
}

export const topics: Topic[] = [
  {
    id: "haiyun-gate",
    name: "海韵园东侧主门",
    target: [940, 5, 473],
    eye: [1000, 31, 481.43],
    width: 120,
    note: "由东向西看，台阶在门卫后方。依据街景与卫星影像，门朝东偏南约 8°，位置和角度均为估算。",
    source: "厦大数据库实验室 · 海韵园图集",
    url: "https://dblab.xmu.edu.cn/post/20/",
  },
  {
    id: "law-ne",
    name: "法学院东北翼",
    target: [312, 10, 277],
    eye: [372, 66, 217],
    width: 125,
    note: "近处折线楼翼沿 OSM 轮廓建模。四层楼高、窗格和底层退让为推测，后方是法学院新楼。",
    source: "厦大数据库实验室 · 新楼入口实拍",
    url: "https://dblab.xmu.edu.cn/post/25454",
  },
  {
    id: "east-neighbors",
    name: "法学院与艺术学院周边",
    target: [333, 12, 240],
    eye: [333, 102, 340],
    width: 620,
    note: "面向北看，法学院在左，艺术学院在右。周边楼群参考校图和 OSM 点位，楼间距与层高为估算。",
    source: "厦门大学本科招生 · 思明校区地图",
    url: "https://zs.xmu.edu.cn/zsdt/smxq.htm",
  },
  {
    id: "arts-passage",
    name: "艺术学院临海侧与东区门",
    gamePlace: "艺术学院 · 穿楼通道",
    target: [499, 8, 421],
    eye: [533, 42, 493],
    width: 150,
    note: "从东南侧看临海的题字墙和东区校门。穿楼通道的位置、宽度与建筑朝向按航片及实拍估算。",
    source: "厦门大学本科招生 · 思明校区地图",
    url: "https://zs.xmu.edu.cn/zsdt/smxq.htm",
  },
  {
    id: "software-park",
    name: "厦门软件园一期",
    gamePlace: "厦门软件园一期",
    target: [1059, 17, 340],
    eye: [947, 103, 535],
    width: 320,
    note: "从海韵园一侧向东北看，软件园位于主门对街。用地范围依据 OSM，园内各楼的位置、层高和屋顶按航片与实拍估算。",
    source: "OpenStreetMap · 厦门软件园一期用地",
    url: "https://www.openstreetmap.org/way/565178510",
  },
  {
    id: "danan-bus",
    name: "大南校门公交场站",
    gamePlace: "大南校门公交场站",
    target: [-757, 3, -540],
    eye: [-800, 33, -520],
    width: 102,
    note: "从西南侧看大南校门旁的厦大（南普陀）公交场站。场站边界和车道参考 OSM，候车区与车辆位置按影像估算。",
    source: "OpenStreetMap · 厦大（南普陀）公交场站",
    url: "https://www.openstreetmap.org/way/911425801",
  },
  {
    id: "shangxian-steps",
    name: "上弦场 · 看台阶梯",
    target: [-731, 4, 40],
    eye: [-669, 27, 86],
    width: 115,
    note: "从东南侧斜看建南大会堂前的看台。弧形看台和分段通道参考实拍，踏步数量与高差为估算。",
    source: "厦门大学 · 校园风光",
    url: "https://www.xmu.edu.cn/sdgl/xyfg.htm",
  },
  {
    id: "zeng-chengkui",
    name: "建筑与土木工程学院 · 曾呈奎楼",
    target: [-982, 8, 152],
    eye: [-922, 68, 212],
    width: 145,
    note: "从东南侧看曾呈奎楼。学院公布的地址在大学路 182 号，楼体尺寸与庭院布局为估算。",
    source: "建筑与土木工程学院 · 学院地址",
    url: "https://archt.xmu.edu.cn/xygk/lxfs.htm",
  },
  {
    id: "watersports",
    name: "思源谷 · 水上训练基地",
    gamePlace: "情人谷水上训练基地",
    target: mooring.target as [number, number, number],
    eye: mooring.eye as [number, number, number],
    width: 65,
    note: "东岸艇场由窄桥连到横台，船屋一侧的支臂向西南伸出。沿浮标望向双子塔与颂恩楼。浮台尺寸和停艇位置为估算。",
    source: "厦门大学舟艇协会 · 03:39 航拍",
    url: "https://www.bilibili.com/video/BV1GDHzzME9k/?t=219",
  },
];

export function setupDirectory(choose: (item: CampusScene) => void) {
  const dialog = document.querySelector<HTMLDialogElement>("#directory")!;
  const browse = document.querySelector<HTMLButtonElement>("#browse")!;
  const search = document.querySelector<HTMLInputElement>("#search")!;
  const area = document.querySelector<HTMLSelectElement>("#area")!;
  const category = document.querySelector<HTMLSelectElement>("#category")!;
  const list = document.getElementById("scenes")!;
  const results = document.getElementById("results")!;
  const sections = new Map<string, HTMLElement>();
  for (const kind of new Set(scenes.map((item) => item.category))) {
    category.add(new Option(kind, kind));
  }
  const rows = scenes.map((item) => {
    let section = sections.get(item.area);
    if (!section) {
      area.add(new Option(item.area, item.area));
      section = document.createElement("div");
      const heading = document.createElement("h2");
      heading.textContent = item.area;
      section.append(heading);
      list.append(section);
      sections.set(item.area, section);
    }
    const button = document.createElement("button");
    button.textContent = item.name;
    button.onclick = () => {
      dialog.close();
      choose(item);
    };
    section.append(button);
    const keywords = [item.name, item.area, item.category];
    if (item.name === "陈嘉庚铜像") keywords.push("陈嘉庚雕像");
    return { section, button, item, keywords };
  });
  function filter() {
    const query = search.value.trim();
    let count = 0;
    for (const section of sections.values()) section.hidden = true;
    for (const { section, button, item, keywords } of rows) {
      button.hidden =
        (!!area.value && area.value !== item.area) ||
        (!!category.value && category.value !== item.category) ||
        !keywords.some((value) => value.includes(query));
      if (!button.hidden) {
        section.hidden = false;
        count++;
      }
    }
    results.textContent = count ? "共 " + count + " 处实景" : "未找到实景，请调整搜索或筛选条件";
    list.scrollTop = 0;
  }
  search.oninput = area.onchange = category.onchange = filter;
  search.onkeydown = (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    // Closing a dialog restores focus to its opener. Do not forward Enter's
    // default activation to that same button and immediately reopen the list.
    event.preventDefault();
    list.querySelector<HTMLButtonElement>("button:not([hidden])")?.click();
  };
  document.getElementById("sceneCount")!.textContent = scenes.length + " 处实景";
  browse.disabled = false;
  browse.onclick = (event) => {
    filter();
    // On iOS the first tap on a scene can simply dismiss the keyboard.
    // Keep the list visible for touch and let keyboard users type at once.
    search.autofocus = event.detail === 0 || !matchMedia("(pointer: coarse)").matches;
    dialog.showModal();
    if (search.autofocus) search.select();
  };
  return dialog;
}
