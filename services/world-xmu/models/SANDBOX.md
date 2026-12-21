# 厦门大学思明校区与海韵园全景沙盘

[打开 Blender 沙盘](xmu-sandbox.blend) · [总装清单](sandbox.json) · [游戏建筑工程](README.md) · [实景对照图册](../real-world/README.md)

## 从网页查看

从仓库根目录进入 `services/world-xmu` 启动本地服务。仓库已带模型，查看时无需安装 Blender。

```sh
cd services/world-xmu
bun install --frozen-lockfile
VITE_PORT=5396 bun run dev
```

打开[全景沙盘](http://127.0.0.1:5396/campus.html?mode=sandbox)或[建筑白模](http://127.0.0.1:5396/campus.html)。以下链接使用上面指定的 5396 端口。若使用其他端口，请按终端显示的地址调整链接。

- 拖动旋转，右键拖动平移，滚轮缩放。点击指北针恢复朝北，「全校鸟瞰」「垂直俯视」「芙蓉湖」可切换观察范围。
- 点击白模建筑查看 OSM 编号和高度来源。在全景沙盘中，可点选部分楼群查看模型序号和估算面宽、进深。可分别切换植被、围墙或区域标注，选择「剖开山体」查看隧道。芙蓉隧道内部机位会自动剖开山体。
- 「实景索引」按区域、类别或名称检索 **49 处场景、237 个取景机位**。沙盘采用正交相机，沿用游戏机位的目标和方位，并提高视点以减少遮挡。「游戏取景」打开相应透视画面。逐机位照片与截图见[离线图册](../real-world/index.html)。
- 「重点建筑」可比较 15 个单体的 Blender 正交三视图与即梦 AI 辅助图。两类图的用途和局限见[立面说明](../data/survey/README.md)和[生成图核对记录](../data/survey/seedream/assessment.md)。
- 「校门索引」收录 [12 处入口](../data/survey/gates/gate-atlas.jpg)，支持门名、别名和片区搜索。例如[大南校门](http://127.0.0.1:5396/campus.html?gate=danan)在南普陀旁，[厦大南门](http://127.0.0.1:5396/campus.html?gate=south)在演武场与篮球场之间。点击「从此门漫游」可切换正面、侧面和俯瞰三个游戏视角。选择「从校门出发」后，人物站在门线外侧约 4 米，朝向门内。

## 九个专题

用「专题定位」切换视角，拖动后按「复位机位」恢复取景。表中坐标是相机对准的目标，按游戏的东、上、南三轴排列，单位为米。Blender 帧号指向相关区域，艺术学院的三个细部机位与网页专题取景范围不同。详见[场景目录](../source-code/frontend-web-ux/src/campus/scenes.ts)。

| 直达专题                                                                               | Blender 帧 | 目标 XYZ       | 观察要点                                                                                                                                                                                                                                                                |
| -------------------------------------------------------------------------------------- | ---------: | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [海韵园东侧主门](http://127.0.0.1:5396/campus.html?topic=haiyun-gate)                  |         17 | 940, 5, 473    | 从东侧看，门卫在前，台阶在后。按[街景与卫星图](../data/survey/haiyun-gate/threeview/README.md)估算，主门朝东偏南约 8°。                                                                                                                                                 |
| [法学院东北翼](http://127.0.0.1:5396/campus.html?topic=law-ne)                         |         18 | 312, 10, 277   | 近处折线楼翼依据 [OSM 1486350759](https://www.openstreetmap.org/way/1486350759)，后方为[新楼入口](https://dblab.xmu.edu.cn/post/25454)。四层、窗格和底层退让均为估算。                                                                                                  |
| [法学院与艺术学院周边](http://127.0.0.1:5396/campus.html?topic=east-neighbors)         |         23 | 333, 12, 240   | 面朝北，法学院在左，艺术学院在右。可对照[海滨片区标注图](../data/survey/east-neighbors/annotated.jpg)核对两院周边楼群。                                                                                                                                                 |
| [艺术学院临海侧与东区门](http://127.0.0.1:5396/campus.html?topic=arts-passage)         |      25–27 | 499, 8, 421    | 看南侧题字墙、斜置椭圆屋顶和东侧入口。「游戏取景」进入穿楼通道，可沿楼下走向东区门。[航片与实拍核对](../data/survey/art-orientation/README.md)记录了西院与通道净空。                                                                                                    |
| [厦门软件园一期](http://127.0.0.1:5396/campus.html?topic=software-park)                |         40 | 1059, 17, 340  | 从海韵园向东北看对街的园区入口和两栋弧形楼。用地范围见 [OSM 565178510](https://www.openstreetmap.org/way/565178510)，楼位、层数、圆筒立面和园路按[实拍与航片](../data/survey/haiyun-software/photos/sources.json)估算。                                                 |
| [大南校门公交场站](http://127.0.0.1:5396/campus.html?topic=danan-bus)                  |         41 | −757, 3, −540  | 从西南看大南门旁的候车亭、站牌及三辆公交车。用地和站内道路分别参考 [OSM 911425801](https://www.openstreetmap.org/way/911425801) 与 [911425804](https://www.openstreetmap.org/way/911425804)。车辆涂装和泊位按[实拍](../data/survey/danan-bus/photos/sources.json)推定。 |
| [上弦场 · 看台阶梯](http://127.0.0.1:5396/campus.html?topic=shangxian-steps)           |         24 | −731, 4, 40    | 从东南侧斜看建南大会堂前的弧形看台。对照[实拍 02](../real-world/web_images/上弦场/02.jpg)观察中央平台、阶梯通道和座席。                                                                                                                                                 |
| [建筑与土木工程学院 · 曾呈奎楼](http://127.0.0.1:5396/campus.html?topic=zeng-chengkui) |         19 | −982, 8, 152   | [学院地址](https://archt.xmu.edu.cn/xygk/lxfs.htm)为大学路 182 号曾呈奎楼 A 座，在上弦场西南侧。对照[学院航拍](https://archt.xmu.edu.cn/info/1422/18724.htm)看东侧五层、山墙和白色膜顶。                                                                                |
| [思源谷 · 水上训练基地](http://127.0.0.1:5396/campus.html?topic=watersports)           |         20 | 85.1, 42, −345.6 | 从水面回望东岸，艇架在左，折檐船屋在右。窄桥跨过水隙接横台，支臂从船屋一侧伸向西南。第 21、22 帧分别查看龙舟和训练水道。参见[影像与模型对照](../data/survey/watersports/recent.md)。 |

水上训练基地有两组游戏取景。从「专题定位」点「游戏取景」进入[水上训练基地](http://127.0.0.1:5396/?place=情人谷水上训练基地&angle=1)，可依次看岸台全景、[向西望双子塔与颂恩楼](http://127.0.0.1:5396/?place=情人谷水上训练基地&angle=2)、船屋侧面和[北向上俯视图](http://127.0.0.1:5396/?place=情人谷水上训练基地&angle=4)。从「实景索引」选「思源谷 · 水上训练基地」会打开 5 个实拍配对机位中的第 4 个。[原图册](../real-world/index.html#watersports-4)记录了更早的停艇方式，当前布置见下文。

软件园和公交场站的「游戏取景」打开实景配对组的第 1 张。点「在此步行」可到达园区西门或公交场站出口。取景菜单还提供「厦门软件园一期 · 园区漫游」和「大南校门公交场站 · 全景」。这些附加机位、校门漫游和穿楼通道机位单独编排，均不增加实景对照数。

### 如何核对模型

- **校门与围墙**　[门位核查](../data/survey/gates/locations.json)逐项记录道闸节点、校图与照片依据。[校图](../real-world/maps/思明校区官方地图.png)能对应其中 7 个入口。东区门、海韵北区门和公寓门等位置含估算。山道闸门对应 OSM 的无名道闸，尚未确认它与五老峰后门的关系及校区归属。[围墙示意图](../data/survey/gates/perimeter.png)覆盖 5 个片区。[路线表](../data/survey/gates/perimeter.json)记录 11 条开放折线，裁出门洞和支路后，模型墙段总长约 9.63 千米。支路门禁另计。墙线不能用于地籍、权属或开放状态判断。
- **白城和海滨道路**　[白城高架与人行天桥净空检查](../artifacts/rebuild/baicheng-gate/README.md)记录了高架在门前向南渐移最多 12 米的处理。卫星图上的入口与模型仍有十余米偏差。海滨校门与东区门分别依道路 166300027 和 127162244 接到沿海道路。
- **艺术学院**　根据现场方位说明、[校图](https://zs.xmu.edu.cn/zsdt/smxq.htm)和航片，将临海题字墙定位在南侧，约朝南偏东 6.3°。西院的宽台阶和连廊朝西侧停车坪。楼下通道由西向东，经挑檐下转向东区校门。[模型检查](../data/survey/art-orientation/README.md)得到穿堂最低净高 3.47 米。OSM 只提供建筑外缘，通道位置和实地高度待核。
- **海韵园周边**　[航片核查](../data/survey/haiyun-neighbors/README.md)按教学区及北侧 14 组、西侧 26 组、南侧 62 组和软件园东侧 39 组，补绘了 141 组楼体或楼翼。互连屋面有拆分或合并，施工区和树荫下的房屋误差较大。软件园核心的 16 个建筑分组另计。可结合第 6、40、42 帧观察路口和退界。
- **海滨片区**　[楼群清单](../data/survey/east-neighbors/footprints.json)列出 82 个补绘轮廓，已计入共用建筑。海滨新区 1–3（D01–D03）有[校图](https://zs.xmu.edu.cn/zsdt/smxq.htm)和 OSM 宿舍点佐证。山脚的 P01 按[校图与航片](../data/survey/east-neighbors/postdoc.jpg)标为海滨博士后公寓。[校方资料](https://postdoctor.xmu.edu.cn/info/1028/2314.htm)记载思明校区博士后公寓共 4 栋、每栋 6 层，尚不能确认 P02–P04 的归属。其余楼号仅供建模，楼高、间距和屋顶按影像估算。
- **上弦场**　模型沿看台通道设 48 级台阶，每两级对应一排座席，共 24 排，总高差 7.92 米。中央平台与第 16 级齐平。[看台建模](../source-code/frontend-web-ux/src/pages/home/jiannan.ts)和[游戏行走高度](../source-code/frontend-web-ux/src/pages/home/geography.ts)共用[同一套参数](../source-code/frontend-web-ux/src/pages/home/shangxian.ts)。实际级数和尺寸未经测绘。
- **思源谷**　[体育教学部](https://tyjxb.xmu.edu.cn/info/1050/1521.htm)确认龙舟队基地在思源谷水库，帆船训练另在临海码头。对照[舟艇协会航拍](https://www.bilibili.com/video/BV1GDHzzME9k/?t=219)看接桥和水隙，对照[水库对岸的近景](https://www.youtube.com/watch?v=1sNiuwTZXDk&t=347s)看红棕折檐和深框玻璃。模型在 [OSM 水库 152570681](https://www.openstreetmap.org/way/152570681) 东南湾缺口东岸保留接岸点，旧模型中伸向码头的三角形草地已还原成水面。[定位参数](../source-code/frontend-web-ux/src/pages/home/mooring.json)中，`platform.bearingDeg` 为支臂朝向 218°，顶层 `bearingDeg` 为训练水道和远眺方向 265°。岸位、建筑尺寸和停艇方式均为估算。
- **照片范围**　[实拍库](../real-world/README.md)合并同名场景后共 **55 处、269 张**。[游戏配对清单](../real-world/sources.json)收录 49 处、237 张，含[水上训练基地 5 张](../data/survey/watersports/sources.json)。[沙盘补充清单](../real-world/sandbox-sources.json)另收录 32 张，其中[艺术学院](../data/survey/art-orientation/README.md) 6 张、[曾呈奎楼](../data/survey/architecture-school/sources.json) 6 张、[水库两岸](../data/survey/watersports/banks/sources.json) 8 张、[博士后公寓](../data/survey/east-neighbors/photos/sources.json) 4 张，其余 8 张涉及大学路校门、公寓两门、五老峰后门、公交场站、东区门和海韵北区住宅门。部分场景在两份清单中均有照片。[定位图、备选照片、课堂动图和施工历史等 11 份资料](../real-world/survey-sources.json)另列，与即梦辅助图一样不计入实拍数。原图不随 GLB 导出，再发布和商用授权须逐图核实。

## 资产与统计范围

[总装清单](sandbox.json)记录 Blender 4.5.18 LTS 生成的文件和 SHA-256。网页从[白模](../source-code/frontend-web-ux/public/assets/campus-white.glb)建立可选轮廓，切换全景后再组合建筑与实体场地。

| 文件                                                                                                                          | 内容                                                     | 清单校验字段                                     |
| ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------ |
| [campus-white.blend](campus-white.blend) 与 [campus-white.glb](../source-code/frontend-web-ux/public/assets/campus-white.glb) | 224 个带来源编号的建筑主体及场地参照                     | [白模清单](white-manifest.json)的 `blend`、`glb` |
| [siming.blend](siming.blend) 与 [siming.glb](../source-code/frontend-web-ux/public/assets/siming.glb)                         | 共用建筑，538 个非空分组、217,405 个构件实例             | `source`、`buildingsGLB`                         |
| [xmu-sandbox.blend](xmu-sandbox.blend)                                                                                        | 可编辑总装，含建筑、地面、场景构件、照明、相机与外部参考 | `blend`                                          |
| [campus-site.glb](../source-code/frontend-web-ux/public/assets/campus-site.glb)                                               | 「沙盘 · 实体场地」集合，含雕塑、曾呈奎楼和水上训练基地  | `glb`                                            |
| [watersports.glb](../source-code/frontend-web-ux/public/assets/watersports.glb)                                               | 从实体场地单独导出的游戏水上训练设施，沙盘中只计一次     | `waterTraining.gameGLB`                          |

**统计范围**　[共用建筑](manifest.json)实例展开后有 8,814,934 个三角面。[总装清单](sandbox.json)另列曾呈奎楼楼翼、回廊与顶盖（`architectureSchool`，60,328 个三角面）和水上训练设施（`waterTraining`，12 个网格对象，69,908 个三角面）。

224 条 OSM 主体轮廓均有建筑分组。其余 314 个分组包括补绘楼群、通道、围墙、公交设施和附属物。曾呈奎楼缺少独立 OSM 轮廓，作为沙盘实体场地的补绘单列。分组、模板、构件和实际楼栋的计数不可互换。

- **地表与交通**　[地图快照](../data/osm/README.md)由 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 提供，采用 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。[路网脚本](../source-code/blender/shore.py)在 `roadNetwork.ways` 记录 419 个编号，另有 11 条估算路径。[白城天桥](../source-code/blender/baicheng.py)单独建模。部分道路按沙盘边界截断，路宽、桥面高度和桥墩间距含估值。
- **山体与水岸**　[地形脚本](../source-code/blender/relief_solid.py)依据[建筑主工程的地形](../source-code/blender/master-relief.ts)和 OSM 轴线开挖芙蓉、凌云两条隧道。凌云覆土和开挖断面为造型推定。五老峰采用 [hills.json](../source-code/frontend-web-ux/src/pages/home/hills.json) 的 50 米采样，插值为 8 米网格并在边缘收坡。原始高程来自 [Mapzen Terrarium](https://registry.opendata.aws/terrain-tiles/)，含 USGS GMTED2010、SRTM 和 NOAA ETOPO1。详见[数据署名](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)。
- **场地与植被**　[运动场](../source-code/blender/playing_fields.py)使用 44 个场地轮廓。[树木脚本](../source-code/blender/grove.py)按道路、水岸、庭院与坡地布置 5,202 株树木，位置和树种为推估。各区数量见[总装清单](sandbox.json)的 `trees`。其中上弦场的 52 株棕榈在场地中只保存树冠，树干来自共用建筑。网页按共享网格合并为 6 个实例批次。
- **单独建模的细部**　总装引入[陈嘉庚铜像](chen-jiageng.blend)与[鲁迅像](luxun.blend)，并增加[建筑细部](../source-code/blender/landmark_trim.py)、[洞口和题字](../source-code/blender/portals.py)、[曾呈奎楼](../source-code/blender/architecture_school.py)和[水上训练设施](../source-code/blender/watersports.py)。水上场景含 1 座折角浮台、3 条龙舟、4 艘皮艇、2 块桨板和 15 个浮标。1、2 号龙舟停在支臂外侧，3 号停在横台另一端。岸上有 1 座船屋、4 组三层艇架、12 条存放的艇身和 14 件救生衣。模型中，东南侧步道经绿网门下 13 级台阶到临湖入口。船屋长檐下的开放过道两侧各设一间房。实际间数、级数和转角仍待核实，见[台阶与分室](../data/survey/watersports/recent.md#台阶与分室)。临水檐下挂 5 件，另 9 件挂在侧檐下。以上为模型清单，照片中的器材会随训练安排变动。
- **位置和单位**　原点为东经 118.100°、北纬 24.437°。Blender 三轴朝东、北、上，网页和 GLB 三轴朝东、上、南，故 Blender 的 `(X, Y, Z)` 对应网页的 `(X, Z, -Y)`。校图、[手工布局](../source-code/frontend-web-ux/src/pages/home/east-plan.ts)与实拍补充地图空白，尺寸和高程仅供场景观察。

### 水上设施的坐标

在 [`sandbox.json`](sandbox.json) 的 `waterTraining` 中，`anchorGameXYZ` 为横台临水长边中点在水面上的投影 `(79.8, 41.055, −340)`，`targetGameXYZ` 为沙盘专题的相机目标 `(85.1, 42, −345.6)`。岸台与东岸相接的校验点为平面坐标 `(89.05, −340.90)`，按东、南排列。三个点用途不同。

沙盘水面采用主工程标高 41.055 米，[游戏地形数据](../data/survey/terrain/ground.json)中水库的水位为 52 米。[游戏加载器](../source-code/frontend-web-ux/src/pages/home/blender-buildings.ts)按 `lakeLevel + 0.018 - mooring.blenderLake` 将整组设施上移 10.963 米，含 0.018 米的水面显示偏移。两套标高均为模型参数。核对游戏站立高度时，以[游戏的台面与搭板计算](../source-code/frontend-web-ux/src/pages/home/training-dock.ts)为准。

## Blender 中的 43 个分区机位

打开 `xmu-sandbox.blend`，切换至相机视图，在时间轴跳转到下表帧号。「沙盘 · 分区机位」中的正交相机各对应一个独立标记。相邻帧会切换机位，无法用来判断漫游动画是否流畅。

|  帧 | 画面                    |  帧 | 画面                          |
| --: | ----------------------- | --: | ----------------------------- |
|   1 | 全景 · 思明与海韵       |  13 | 海韵 · 学生公寓细部           |
|   2 | 芙蓉湖 · 嘉庚楼群       |  14 | 海韵 · 北区住宅背面           |
|   3 | 建南大会堂与上弦场      |  15 | 南普陀与五老峰                |
|   4 | 群贤与演武              |  16 | 演武大桥与双子塔              |
|   5 | 海韵 · 学生公寓及教工区 |  17 | 海韵园 · 东侧主门             |
|   6 | 海韵 · 教学楼群         |  18 | 法学院 · 东北翼               |
|   7 | 芙蓉隧道 · 西口         |  19 | 建筑与土木工程学院 · 曾呈奎楼 |
|   8 | 白城天桥与海岸          |  20 | 情人谷 · 思源谷水上训练基地   |
|   9 | 艺术与法学              |  21 | 思源谷 · 码头与龙舟           |
|  10 | 情人谷 · 山地           |  22 | 思源谷 · 水库与浮标           |
|  11 | 思明及周边 · 总平面     |  23 | 法学院与艺术学院周边          |
|  12 | 芙蓉隧道 · 海韵侧       |  24 | 上弦场 · 看台阶梯             |

第 25 至 27 帧分别看艺术学院的[临海题字墙](../artifacts/rebuild/astra/native/0025.png)、[西院台阶与连廊](../artifacts/rebuild/astra/native/0026.png)、[海岸与东区校门](../artifacts/rebuild/astra/native/0027.png)。第 28 至 39 帧按[校门目录](../source-code/frontend-web-ux/src/pages/home/gates.ts)顺序排列。下表的入口名称链接到网页沙盘。

|  帧 | 校门                                                        |  帧 | 校门                                                                   |
| --: | ----------------------------------------------------------- | --: | ---------------------------------------------------------------------- |
|  28 | [大南校门](http://127.0.0.1:5396/campus.html?gate=danan)    |  34 | [东区校门](http://127.0.0.1:5396/campus.html?gate=dongqu)              |
|  29 | [群贤校门](http://127.0.0.1:5396/campus.html?gate=qunxian)  |  35 | [海韵园东侧主门](http://127.0.0.1:5396/campus.html?gate=haiyun)        |
|  30 | [厦大南门](http://127.0.0.1:5396/campus.html?gate=south)    |  36 | [学生公寓主入口](http://127.0.0.1:5396/campus.html?gate=apartments)    |
|  31 | [大学路校门](http://127.0.0.1:5396/campus.html?gate=daxue)  |  37 | [学生公寓西门](http://127.0.0.1:5396/campus.html?gate=apartments-west) |
|  32 | [白城校门](http://127.0.0.1:5396/campus.html?gate=baicheng) |  38 | [海韵北区门](http://127.0.0.1:5396/campus.html?gate=north)             |
|  33 | [海滨校门](http://127.0.0.1:5396/campus.html?gate=haibin)   |  39 | [山道闸门](http://127.0.0.1:5396/campus.html?gate=hill)                |

最后四帧依次为 [40 · 软件园一期](../artifacts/rebuild/astra/native/0040.png)、[41 · 大南校门公交场站](../artifacts/rebuild/astra/native/0041.png)、[42 · 海韵教学区外围](../artifacts/rebuild/astra/native/0042.png) 和 [43 · 思明与海滨园区边界](../artifacts/rebuild/astra/native/0043.png)。

总装还保留 58 台来自[单体实拍清单](../data/survey/landmarks.json)的透视参考相机。保留 `models/`、`real-world/` 和 `data/survey/` 的相对位置，避免丢失背景照片或即梦参考图。调整实拍配对时，先同步[游戏机位表](../source-code/frontend-web-ux/src/pages/home/reference-views.json)及[照片索引](../real-world/sources.json)，再刷新建筑工程和沙盘。调整分区正交机位时，核对[总装脚本](../source-code/blender/sandbox.py)中的 `cameras` 和网页专题参数。外部照片、生成图和 Blender 相机不会写入场地 GLB。

## 生成与复核

以下命令在 `services/world-xmu` 目录运行。环境要求见[建筑工程说明](README.md)和 [Windows 与 macOS 的 Blender 安装说明](../.agents/skills/setup-project/references/blender.md)，还需保留 `.agents/skills/city-sandbox-astra/scripts/`。使用本机 Chrome、Bun、Node、Python 3.10 以上、支持 WebP 的 Pillow、Shapely 2.1 以上及 GEOS 3.10 以上。道路铺装脚本由 Blender 调用外部 Python，`XMU_PYTHON` 需为绝对路径。

**重建会替换现有模型、导出文件和报告。** 先另存需保留的手工改动。只复核现有模型时跳过重建和碰撞导出，保留与模型同版的 `artifacts/rebuild/`。

```sh
export BLENDER="$HOME/Applications/Blender-4.5.18.app/Contents/MacOS/Blender"
export XMU_PYTHON="$PWD/.venv-models/bin/python"
bun install --frozen-lockfile
python3 -m venv .venv-models
"$XMU_PYTHON" -m pip install Pillow 'shapely>=2.1'
```

1. [流水线](../source-code/blender/pipeline.py)先生成白模、地面和轮廓，再生成建筑、三视图与清单。已有同版白模、`ground.json`、`astra/blocks.json` 和 `astra/insets.json` 时可从 `detail` 开始。若建筑也已导出，且有同版 `plan.json` 和上述中间文件，可直接总装。

```sh
"$XMU_PYTHON" source-code/blender/pipeline.py white
"$XMU_PYTHON" source-code/blender/pipeline.py detail
"$XMU_PYTHON" source-code/blender/pipeline.py audit
```

2. [总装脚本](../source-code/blender/sandbox.py)核对主工程散列，替换参照底图，并输出独立的沙盘工程、场地 GLB、水上设施 GLB 和总装清单。随后检查外部依赖和水上设施接触关系。

```sh
"$BLENDER" -b --factory-startup --disable-autoexec models/siming.blend \
  --python-exit-code 1 -P source-code/blender/sandbox.py
"$BLENDER" -b --factory-startup --disable-autoexec models/xmu-sandbox.blend \
  --python-exit-code 1 -P .agents/skills/city-sandbox-astra/scripts/scene_audit.py
"$BLENDER" -b --factory-startup --disable-autoexec models/xmu-sandbox.blend \
  --python-exit-code 1 -P source-code/blender/check_watersports.py
```

3. 在 `artifacts/rebuild/astra/` 下查看 `terrain.json` 与 `wulao.json` 的坏边和坏顶点数。[水上设施检查](../artifacts/rebuild/astra/watersports-check.json)覆盖 12 个对象。重新打开保存的沙盘后，检查脚本确认船屋接触干地，岸台衔接山体和石岸，9 个浮箱和 15 个浮标落在水域内，窄桥两侧留有水隙。另核对两间房的隔墙、门洞和净空，并用上下两侧射线检测了 588 处步道与台阶支撑、200 处船屋基座。浮箱与其余对象检查了 11 对，其余对象之间检查了 55 对，`unexpectedContacts` 为 0。浮箱检查排除系缆等附件。上述检查针对 Blender 静态网格，游戏通行需另行验证。只比较既有报告时，在最后一条命令末尾加 `-- --check`。

4. 可选渲染全部 43 帧。默认 Cycles 输出 1920 × 1200 PNG。以下命令把本次结果写到新目录，便于与旧预览分开。

```sh
frames="$(mktemp -d "$PWD/artifacts/rebuild/astra/frames.XXXXXX")"
"$BLENDER" -b --factory-startup --disable-autoexec models/xmu-sandbox.blend \
  -o "$frames/####" -F PNG -s 1 -e 43 -a
"$XMU_PYTHON" .agents/skills/city-sandbox-astra/scripts/frame_audit.py \
  "$frames" --start 1 --end 43 --width 1920 --height 1200
```

## 独立碰撞文件

两份 GLB 都采用米制世界坐标，每个网格分别作为静态凹三角网格使用。对整组生成凸包会封住隧道和通道。网页沙盘用于观察，游戏仍使用自身的运行时通行判断。

| 输出与报告                                                                 | 覆盖与检查                                                                                                                                                                                                       |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [terrain-collision.glb](terrain-collision.glb) · `physics.json`            | 校区山体、五老峰、陆地地坪、芙蓉隧道底板共 4 个网格。沿两条隧道的中心线与左右各偏移 3.5 米的线做净空检查，模型内两隧道交叉处实体间隔约 25.19 米。水、植被、道路设施及可见衬砌另计。                              |
| [building-collision.glb](building-collision.glb) · `building-physics.json` | 从游戏登记的障碍提取 3,499 个封闭网格，覆盖 529 个分组，含 2,534 个围墙和支路门柱碰撞体。用半径 0.34 米的行走圆盘复核 48 条路线、15,160 个采样点。未登记的装饰构件、沙盘单独补绘的曾呈奎楼和动态障碍不在此范围。 |

重建沙盘后运行[地形导出](../source-code/blender/collision.py)和[建筑导出](../source-code/blender/building-collision.mjs)。两份报告写入 `artifacts/rebuild/astra/`。本次导出的[地形碰撞](../artifacts/rebuild/astra/physics.json)有 299,868 个三角面，[建筑碰撞](../artifacts/rebuild/astra/building-physics.json)有 45,060 个三角面。本地重建后以新报告为准。

```sh
"$BLENDER" -b --factory-startup --disable-autoexec models/xmu-sandbox.blend \
  --python-exit-code 1 -P source-code/blender/collision.py
node source-code/blender/building-collision.mjs
```

只复核同版 GLB 与已有报告时执行以下命令。

```sh
"$BLENDER" -b --factory-startup --disable-autoexec models/xmu-sandbox.blend \
  --python-exit-code 1 -P source-code/blender/collision.py -- --check
node source-code/blender/building-collision.mjs --check
```

## 桌面验证与限制

| 验证记录                                                      | 本轮范围                                                                                                                                                                                                           |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [沙盘专题与索引](../artifacts/rebuild/topics-check/README.md) | 10 项桌面用例通过。另抽查 52 张彩色沙盘图和 21 张白模及建筑图。前者包含每处实景一张及全校、湖区、海韵教学区三张鸟瞰图。                                                                                            |
| [校门与步行](../artifacts/rebuild/gates-check/README.md)      | 4 项用例通过，其中 2 项同时计入沙盘用例。每处门拍摄 1 张沙盘图、3 张游戏取景和 1 张步行起点图。12 处门线均可从门外 4 米向内步行至少 8 米。公寓另验从门外 30 米到门内 17 米的往返，以及公交场站和软件园的步行起点。 |
| [上弦场](../artifacts/rebuild/shangxian-walk/README.md)       | 两翼和中央分流梯共 4 条路线，8 段步行均记录到 48 次高度变化。游戏按键实走与几何净空核查分别记录。                                                                                                                  |
| [艺术学院](../data/survey/art-orientation/README.md)          | 对照西院、穿堂和东口的游戏截图及 Blender 网格检查，核实人物可沿通道到东区门。                                                                                                                                      |

```sh
bun run check
bun run test
bun run build
bun run test:e2e 'campus.*\.e2e\.ts|gates\.e2e\.ts|shangxian\.e2e\.ts|arts-walk\.e2e\.ts'
```

[沙盘用例](../source-code/frontend-web-ux/tests/campus-sandbox.e2e.ts)与[专题用例](../source-code/frontend-web-ux/tests/campus-topics.e2e.ts)通过 Chrome 检查模型切换、点选、目录、专题方位与取景链接。测试服务使用本机端口 5328 和 3138。需要另存桌面全景和场景截图时，保持上文的 5396 端口开发服务运行，在另一终端执行以下命令。

```sh
CAMPUS_PORT=5396 PYTHON="$PWD/.venv-models/bin/python" \
  node source-code/frontend-web-ux/tests/inspect-sandbox.mjs
CAMPUS_PORT=5396 PYTHON="$PWD/.venv-models/bin/python" \
  node source-code/frontend-web-ux/tests/inspect-campus.mjs
```

[网页截图检查](../source-code/frontend-web-ux/tests/inspect-sandbox.mjs)默认写入 `artifacts/rebuild/astra/sandbox-shots/`，检查资源、重复画面与空白画面。网页光照、植被合批、材质和相机与 Blender 渲染有差别。截图完整、网格闭合、路线抽查通过均不能证明建筑尺寸、现实通行条件或写实度达标。判断与实景的差异仍需查阅[逐机位观察](../real-world/review.csv)。
