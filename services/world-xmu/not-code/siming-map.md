# 思明鸟瞰与建筑接地

从 [思明鸟瞰](https://world-xmu.leikunx.com/?place=思明鸟瞰) 进入，也可以在游戏中按 Esc 选择「鸟瞰 · 查楼」。拖动平移，右键拖动调整方位，滚轮缩放。触屏支持拖动、双指缩放和旋转按钮。选择楼名可以看出处、收藏、选择室外步行起点或指引方向。收藏和进度保存在当前浏览器。地图视角独立于玩家，退出后可回到原位置。

## 地点和资料

[厦门大学地图](https://map.xmu.edu.cn/)中的思明校区编号为 377507。[地点表](../data/survey/xmu-map/places.json)收录 285 个区域轮廓、4 个校园景观和 60 个设施点。另收录水上运动中心、攀岩基地、演武篮球场、海韵北区住宅和四处运动场地，目录共 357 条。区域含楼群、校门、运动场和公共空间。海滨 51 的两条轮廓共用一个来源编号，海滨东区 01 的两处用南北区分。地点与独立楼模的数量不同。室内设施只标大致方位，游戏不可用于现实导航或急救。

- [来源清单](../data/survey/xmu-map/sources.json)记录 2026 年 12 月 21 日公开快照。[院系对照](../data/survey/xmu-map/organizations.json)可用于检索院系和楼名。[照片索引](../data/survey/xmu-map/photos.json)记录校方图片链接。
- 已观察的思明校图、校内单位、景观、设施、照片、方向示例和参考图块按摘要保存在本机服务的 `not-code/runtime/xmu-map/siming-20261221`。可在该目录执行 `shasum -a 256 -c SHA256SUMS`。原始图像和校方网页仅作建模参考，未随网站分发。
- 校图轮廓和四条示例路线只有二维坐标。区域记录均未标注可下载的三维模型。颂恩楼楼层平面资料无法给出道路海拔。游戏沿用[地形资料](terrain.md)，楼高、檐口、植被和[屋顶类型](../data/survey/xmu-map/roofs.json)属于建模估计。
- 校图位置采用 24 组同名建筑配准。对该批公开坐标尝试 GCJ-02 转换并按对应点校正，留一检验的中位偏差约 6 米，90 分位约 15 米。以已确认的游戏入口、实体或院系场景为优先，另设室外步行点。地图中心和楼门可能相差数十米。

## 思源谷北的高尔夫球场

- [高尔夫教学练习场](https://world-xmu.leikunx.com/?scene=golf)有场边、打位和空中三个机位。Esc 选择「运动场馆」可搜索「高尔夫球场」「高尔夫球练习场」等称呼。沿思源谷北侧步道在岔口向东走，打位楼西端有入口。新增场地沿用原存档中的探索编号。
- 2026 年 12 月 21 日 UTC 核对了[校图 390057](https://map.xmu.edu.cn/#/detail/fireBound/390057)的思明归属和名称、[厦大体育教学部照片](https://tyjxb.xmu.edu.cn/info/1050/1518.htm)中的弧形双层练习楼、白柱、分隔打位和距离牌，以及[校友总会对水库与高尔夫场地的描述](https://alumni.xmu.edu.cn/info/1025/22461.htm)。体育部文章发布于 2021 年 6 月 28 日，照片拍摄日期未标明。只参考照片，不再分发。
- [OSM 152570613](https://www.openstreetmap.org/way/152570613) 提供球场范围，[152570609](https://www.openstreetmap.org/way/152570609) 提供步道末端。对照 [World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) 估算南侧弧形屋顶的位置、进深和面向西北的球道。打位数量、楼高、标牌距离、场地标高、外围墙位置和树林密度是游戏估值。游戏没有室内测绘或真实球场运营信息。
- 旧导入只提取了普通 `leisure=pitch`。高尔夫的 `leisure=golf_course` 标签保留下来，轮廓却丢了。旧目录的步行检查能通过，搜「高尔夫球场」没有结果，鸟瞰只见树冠。现在[运动场地导入](../source-code/osm/siming.py)独立保留其他休闲用地及多边形内孔，避免普通球场找平逻辑抹去山谷。三维草坪沿地形三角面铺开。两档植被、校墙、碰撞、小地图与降落面共用这份位置依据。
- 在服务目录执行 `python3 source-code/osm/siming.py --check` 和 `bun test source-code/frontend-web-ux/tests/golf.test.ts`。后者检查实际朝上的草地面积、打位、围墙避让、楼下通道和屋顶降落。浏览器用 `bun run test:e2e golf.e2e.ts` 验证整个世界载入后的落点、场景切换和本机存档。

## 东苑球场

- [校图 1441416](https://map.xmu.edu.cn/#/detail/fireBound/1441416)标为东苑球场。[OSM 152570610](https://www.openstreetmap.org/way/152570610)的名称为东苑体育场，提供 L 形外轮廓。两者和「东苑网球场」「东苑排球场」「东苑羽毛球场」都能找到[同一片场地](https://world-xmu.leikunx.com/?scene=dongyuan)。
- [体育教学部 2021 年图文](https://tyjxb.xmu.edu.cn/info/1050/1517.htm)的最后一张照片标明是 2019 年改造后的鸟瞰图。按场地轮廓和周围道路定向，图左对应北侧。模型将八片网球场安排在较宽的南部，中央留出树荫过道。北部按可见边线估计四片排球场和两片羽毛球场。灯、围网开口、座椅、被树遮住的边线及尺寸均作游戏估算。
- `dongyuan.test.ts` 从渲染三角形量取三种场地的总面积，检查网带高度、碰撞和步行通道。`siming-sports.e2e.ts` 在完整场景中验证两档画质的搜索、导览、到达与进度恢复。

## 风雨球场

- [校图 382448](https://map.xmu.edu.cn/#/detail/fireBound/382448)的「风雨球场」和[体育教学部](https://tyjxb.xmu.edu.cn/info/1050/1516.htm)的「风雨球馆」共用[同一场景](https://world-xmu.leikunx.com/?scene=fengyu)。1956 年建成的石墙球馆在 2015 年更换了金属屋顶。按 2021 年文章的正、背面照片复原三扇拱门、雨棚、窗格、高窗与双坡屋顶。照片日期不详。
- [楼体 152570634](https://www.openstreetmap.org/way/152570634)和北侧[步道 152570615](https://www.openstreetmap.org/way/152570615)用于估算入口朝向与台阶位置。檐高、屋顶坡率、颜色和台阶数是游戏拟合。保留 Blender 楼壳并将顶面移到檐口，隐藏原通用楼层与屋顶。母版模型不改动。正面三门和背面两门沿地势设不同踏步，门后没有室内空间。
- `fengyu.test.ts` 读取真实 GLB 验证檐高，再单独检查替换后的屋顶、门廊和五条台阶路线。`campus-roofs.test.ts` 覆盖两档画质的伞降和读档。

## 海韵学生公寓北侧运动场

- [海韵北区运动场](https://world-xmu.leikunx.com/?scene=haiyun-sports)有四个室外步行起点和一个全景。棒垒球练习场参照[厦大体育教学部 2021 年图文](https://tyjxb.xmu.edu.cn/info/1050/1519.htm)中的扇形草地和白色边线。将[运动区轮廓](https://www.openstreetmap.org/way/1587334089)与 World Imagery 航拍配准，和公寓道路、场地间步道一起确定方向。
- 篮球、网球、足球场地参照 OSM 路径 1486219855 至 1486219857，环形跑道保留[关系 20294581](https://www.openstreetmap.org/relation/20294581)的内孔。北区各场地称呼用于游戏定位，校图没有提供单独的区域编号。垒包、投手丘、灯柱、围网和场地标高均为估计。三块平台由缓坡和通道衔接。
- `haiyun-sports.test.ts` 检查场地坡度、运动区和小地图内外环。`haiyun-sports.e2e.ts` 在两档画质中检查实际通路、指引和切换。

## 大南园区的幼儿园

- [厦大幼儿园（大南）](https://world-xmu.leikunx.com/?scene=danan-kindergarten)在国光楼旁，与[白城园区](https://world-xmu.leikunx.com/?scene=kindergarten)各有一个入口。校方[园所介绍](https://xdyey.xmu.edu.cn/ysgk/ysjs.htm)列出两个思明园区。园所概况中提到的山坡面积没有明确归属，未作为大南的场地尺寸。
- [校图 389862](https://map.xmu.edu.cn/#/detail/fireBound/389862)的范围包括空地和路面，详情点在原有[校舍 560033648](https://www.openstreetmap.org/way/560033648)内。保留楼壳和基础，替换原先推定的坡屋顶、门窗与装饰。青绿色双平顶、红橙色窗柱、浅蓝色活动区及圆弧边界来自校图鸟瞰。楼高沿用游戏估值，层数、色彩、标识、种植池及地面跳格属示意。没有据此推断当季使用情况。
- `danan-kindergarten.test.ts` 加载原始楼模，检查两档画质的门廊、通路、屋顶伞降和存档。`siming-visits.e2e.ts` 从别名和鸟瞰分别进入场地，再从室外步行点重新读档。

## 海滨小区

- [海滨小区](https://world-xmu.leikunx.com/?scene=haibin-residences)从海滨校门上空、16 号楼门前和北坡三个角度看住宅群，沿主路可进入楼间小径。在「鸟瞰 · 查楼」中输入楼号可在这栋楼的入口起步。例如[海滨 01](https://world-xmu.leikunx.com/?place=思明鸟瞰&site=b510889)、[海滨 16](https://world-xmu.leikunx.com/?place=思明鸟瞰&site=b510887)和[博士后公寓 4](https://world-xmu.leikunx.com/?place=思明鸟瞰&site=b510841)。[海滨东区教工住宅](https://world-xmu.leikunx.com/?place=海滨东区教工住宅)的五个机位位于东侧的另一片楼群。
- 2026 年 12 月 22 日 UTC 对照校图楼号、海滨校门和[海滨餐厅](https://map.xmu.edu.cn/#/detail/fireBound/388625)相对位置，用 World Imagery 俯视图辨认背山面海的各排屋面。影像拍摄时间未确认。以 [OSM 129281220](https://www.openstreetmap.org/way/129281220)、[1486350753](https://www.openstreetmap.org/way/1486350753) 和 [1486350754](https://www.openstreetmap.org/way/1486350754) 校验通行空间。校图图钉有偏移，原始记录保留。游戏按楼排顺序和屋面重新对齐，部分轮廓为避让现有道路、校门和围墙作了微调。
- 海滨 01 至 14、16 至 45 和博士后公寓 3、4 共用一套分批生成的外墙、窗格、阳台、号码牌和屋面。原版八栋通用楼及其碰撞、硬地和种植带从游戏移除，保留 Blender 母版。其他楼身沿用已有测绘。门向、立面、层数、色彩、窄巷和树荫下的步道为游戏估计，不能用于现实寻址。
- `haibin-residences.test.ts` 检查楼号、步行落点、楼前地面、主路净空和住宅四周实际边线的接地。加载原 GLB 检查旧屋顶已退出，再按两档画质逐栋降落和恢复存档。`siming-visits.e2e.ts` 验证两档的导览、步行、反馈地点与读档。

## 曾厝垵学生公寓教学楼

- [教学楼](https://world-xmu.leikunx.com/?scene=zengcuoan-teaching)有南廊、正门、西翼俯视和分馆入口四个视角。循南廊门牌的箭头向西，沿小径到圆厅南面可进[阅览室](https://world-xmu.leikunx.com/?place=海韵学生公寓图书馆)。搜「海韵学生公寓分馆」或「原信息工程分馆」也可以找到此楼。到门口按右上角反馈，附带地点会区分教学楼和分馆。
- 2026 年 12 月 22 日 UTC 对照[校图 390034](https://map.xmu.edu.cn/#/detail/fireBound/390034)和[厦大图书馆分馆介绍](https://library.xmu.edu.cn/gybg/hyxsgyfg/fgjj.htm)。图书馆明确说明该分馆位于此楼，介绍中的 2001 年是分馆建馆年份。World Imagery 可辨认略向东北延伸的长屋面、西端较宽的楼翼和南侧圆弧。影像拍摄时间、真实层数、入口位置、铺装和高程未实测。将已有圆形阅览室放在西翼，南廊、立面和绿化为游戏估计。
- 以游戏坐标计，将原阅览室向东移 200 米、向北移 167 米，门窗、家具、标牌、屋面、碰撞和室内机位同步移动，保留 Blender 原始记录。原游戏道路 `-203` 改从教学楼西北绕过，分馆入口步道接到 [OSM 127162237](https://www.openstreetmap.org/way/127162237)。
- `zengcuoan-teaching.test.ts` 核对校图入口、实载 GLB 屋面、地表、绕行路段、两翼和廊顶降落。旧存档中被新增教学楼或海滨住宅挡住的地面角色与车会移到近处可通行的位置，保留原有装扮和探索记录。[小土坡统计](small-slopes.md)和通行测试使用更新后的道路。

## 厦大花圃

- 由[花圃入口](https://world-xmu.leikunx.com/?scene=nursery)向里走可见下方的苗床、山坡上的棚房和[独立标注的卫生间](https://world-xmu.leikunx.com/?place=思明鸟瞰&site=p390044)。原来这里能查到地点，但实际没有苗床和房屋，游戏围墙也穿过了东侧院落。
- 2026 年 12 月 22 日 UTC 对照[校图花圃区域](https://map.xmu.edu.cn/#/detail/fireBound/390053)、[设施点 390044](https://map.xmu.edu.cn/#/poi/detail/poi/390044)、[校友总会关于水库与花圃的记录](https://alumni.xmu.edu.cn/info/1025/22461.htm)、[道路 127162425](https://www.openstreetmap.org/way/127162425)尽头和 World Imagery。影像可见两组排列的苗床、几片浅色屋面和小路，拍摄日期未确认。游戏用五组屋面、十二排苗床表示。把服务间安排在设施点最近的屋面下。棚顶弧度、分间、花色和步道细节为估计，不能据此判断现场开放情况。
- [推算围墙](../data/survey/gates/perimeter.json)从坡侧绕过东侧棚房。保留湖面、码头、环湖步道和原路纵坡。低空植物和鸟瞰树冠共用场地范围。坡地支撑取自地形网格，弧形顶面也可以降落。

## 建南矿泉水公司

- [从院内看厂房](https://world-xmu.leikunx.com/?scene=jiannan-water)。沿凌云路上坡，经过高尔夫练习场西侧支路，在山道闸门南面的弯道进入院子。「建南矿泉水厂」也能找到校图的同一地点。
- 2026 年 12 月 22 日 UTC 对照[校图区域 390058](https://map.xmu.edu.cn/#/detail/fireBound/390058)、校方鸟瞰图、[山道 1240889779](https://www.openstreetmap.org/way/1240889779)和 World Imagery，路东两条长屋脊相交，短翼与内院朝向道路。原步行点会落入屋内，现设于内院。屋面、坡地基础和车道同步检查。层高、入口、标牌、厂房内部用途和路旁种植没有实测，模型不表示企业的营业或开放状态。

## 攀岩基地

- [从攀岩墙下看思源谷北坡](https://world-xmu.leikunx.com/?scene=climbing)。沿凌云路向北，攀岩基地在建南矿泉水公司对面的山坡。可以步行去岩壁下方，也可从空中降到雨棚上。游戏未模拟攀爬。
- [体育教学部 2021 年的场地介绍和照片](https://tyjxb.xmu.edu.cn/info/1050/1520.htm)区分了明培馆旧址与水库旁的新场地。[校友总会](https://alumni.xmu.edu.cn/info/1025/22461.htm)记述了附近的日本桥、结构实验室和高尔夫场地。地点独立收录，保留体育教学部出处。
- 将校图鸟瞰中的红白岩壁和厂房、[凌云路](https://www.openstreetmap.org/way/1240889779)与俯视图中的窄屋顶配对。岩壁方位、折面、岩点、场地大小、护垫、棚高和后方围墙均为游戏估算。

## 华侨之家

- [从东苑球场看华侨之家](https://world-xmu.leikunx.com/?scene=huaqiao)。沿球场北侧过路，岔口的小径通向红砖楼前坪。原来的步行点在背坡，改在门前，可以从两条支路抵达。
- 核对[校图 393354](https://map.xmu.edu.cn/#/detail/fireBound/393354)、校图鸟瞰和 World Imagery，按东苑网球场、凌云宿舍、路口三处定位。校图鸟瞰显示红砖、横窗、灰平顶和浅色后楼。分层、门廊、窗格、材质、前坪及楼间间距为建模估计。院地随坡，主楼主体、突出部分和附楼分别有屋面支撑与落点。

- 扩大前坪时，裁剪一棵树曾改变后续植被采样，导致 1.5 公里外的海韵公寓路上出现树干。海韵片区现在独立沿用两档画质各自原有的随机序列，散植时另外避让车道。对照 `slopes.e2e.ts` 的两档上坡和下坡通行检查。

## 海韵北区住宅与坡路

- [海韵北区住宅](https://world-xmu.leikunx.com/?scene=haiyun-housing)从北门内的岔口、楼间、球场侧、西侧和空中看楼群。旧名称「海韵北区教工住宅」和五个机位编号在游戏里仍可用。鸟瞰落脚点位于楼前，沿花坛中间的小径到门廊，室内不开放。
- 对照 [OSM 住宅区](https://www.openstreetmap.org/way/1587334090)、[北段弯道](https://www.openstreetmap.org/way/127162568)及 World Imagery。旧版有一栋压在 [479151598](https://www.openstreetmap.org/way/479151598) 中线上，另有楼角侵入弯道。沿用六栋游戏住宅的尺寸，根据航拍屋顶排列、围墙和运动场调整位置与朝向。楼数、楼高、门廊和绿化沿用或补充为游戏估算，不推断楼号和住户。
- [通行检查](../source-code/frontend-web-ux/tests/haiyun-housing.e2e.ts)沿北门内四段道路逐半米检查两条车道，测试双向行驶，覆盖缓坡和平路。楼下平台重新拟合后，127162568 的一段长坡被缓段分开，按[坡段规则](small-slopes.md)新增两段小坡。检查时需要同时核对楼顶四角、楼基和道路，避免只移动碰撞体。

## 逸夫楼内院

- [校图 382466](https://map.xmu.edu.cn/#/detail/fireBound/382466)包含多翼楼群，原来的 [OSM 156166981](https://www.openstreetmap.org/way/156166981) 只表达临近芙蓉湖的东翼。将校方思明鸟瞰、World Imagery 航拍和道路交叉口对齐，沿该翼方向补建北面的阳台高楼、红瓦连楼与大堂。各段台基分别接坡。楼层、材料、窗格、雨棚和庭院铺装按图片估算。
- [逸夫楼](https://world-xmu.leikunx.com/?scene=yifu)内院可以从东北小路进入。鸟瞰定位保留校图对应点，步行镜头另朝西侧门牌。洗手间 389974 和 AED 422817 共用楼外入口和第二机位，不提供室内路线。医疗设备以现场标识为准。
- 在两档画质下检查九个新楼段的落伞、存档和恢复，以及从内院到大堂、北楼和小路的通行。静态导览与鸟瞰中的远景树冠都避开内院。

## 演武场西侧篮球区

- [体育教学部的场馆介绍](https://tyjxb.xmu.edu.cn/info/1050/1512.htm)说明 2017 年改造后有 19 片标准篮球场。改造后的照片中，球区在蓝色跑道西侧，底色蓝绿相间。OSM 1116456166 至 1116456184 的 19 个轮廓各约 15.5 米 × 29.5 米，与照片位置相合，原始运动类型却标成了足球。保留原始记录，游戏按校方说明绘制篮球场。东边跑道内的足球场照旧。
- [演武篮球场](https://world-xmu.leikunx.com/?scene=yanwu-basket)有 19 块 15 米 × 28 米场地、38 个篮架和三条横向通道。线宽、灯具与绿篱为游戏估算。北排两块场地曾与相邻台地重叠，局部高差约 0.8 米。重新拟合时给每块场地保留一个网格对角线的余量，与跑道同高。楼脚接地量、校内小坡总数和坡段长度未变。
- [两档画质测试](../source-code/frontend-web-ux/tests/yanwu-basket.test.ts)量取渲染三角形的场地面积和篮圈高度，并检查篮架和场地四角。浏览器测试沿 1213243555 步道跨过球区，直到跑道西侧。树木避让范围延到步道终点。

## 群贤门北的厦大信箱

- [校图区域 391447](https://map.xmu.edu.cn/#/detail/fireBound/391447) 与邮局物流点 389940 指向同一处。卫生间 389963 位于其西北，入口分开。此前两条信箱记录都可检索，附近却只有路、树和围墙。
- [厦大信箱](https://world-xmu.leikunx.com/?scene=mail)按 2025 年 3 月 20 日的 Esri World Imagery 影像（Vantor，分辨率 0.34 米，标称位置精度 8.47 米）区分红瓦屋顶和平顶小屋。檐口高度、信箱格数和门窗为表现性设计。影像不随游戏分发。
- 校门内侧小路、信箱前廊和小屋西侧入口可通行。桌面与触屏都检查了三处步行点、两座屋顶的碰撞与降落、重新进入和地点反馈。室内服务点仅作场景提示。

## 从坡地到墙脚

1. [对齐脚本](../source-code/terrain/align.mjs)先按实际导出顺序应用地块位移和被替换部件的移除记录。重新生成时须使用当前模型配套的 Blender 实例清单，命令见[地形重建说明](terrain.md)。
2. [基础计算](../source-code/terrain/foundations.mjs)在本机读取 GLB 实际尺寸，分别检查轮廓、落地墙、边柱、踏步与部分异形楼体。每条边按地形三角形的水平、竖直和斜边交点取样。幼儿园挡墙和台阶另作细分。修正量向下取整到分米，留出草地表面偏移和接缝余量。
3. `buildings.json` 的 `bases` 以压缩后的分组内序号记录起点、连续个数和延长分米数。[网页端](../source-code/frontend-web-ux/src/pages/home/building-grades.ts)固定顶部再增加高度，保持平面位置、檐口、门窗及屋顶降落点。额外生成的门廊与围墙通过 `Campus.support` 贴合地形。芙蓉隧道上盖保留高位底板，北侧支座避开骑行净空。跨街构件、拱门、阳台和浮桥保留设计留空。
4. 在服务目录运行 `bun test source-code/frontend-web-ux/tests/foundations.test.ts`。此测试从实际 GLB 读取变换，另以不大于 19 厘米间距检查底边，并验证顶面误差、错位旋转的地基和隧道净空。`split-campus.test.ts` 核对分区和整包的实例变换一致。`campus-roofs.test.ts` 在两档画质下校验新增屋顶的降落和存档恢复。

这些修正用于游戏及游戏内鸟瞰。独立的 Blender 原始模型查看器采用建模时地面和剖切模式，保留原始测绘基准。
