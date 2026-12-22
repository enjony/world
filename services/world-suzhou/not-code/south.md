# 苏州南部地标

模型采用项目原有的米制坐标和批量网格，地面为 Y = 0。平面位置取自 [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright) 的[江苏数据快照](https://download.geofabrik.de/asia/china/jiangsu/jiangsu-261221.osm.pbf)，沿用 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。[坐标及来源](geography.md)说明投影和精度。屋顶、立面、树木和匾额笔画由程序生成。树木按步道净空和观景方向布置，未采用实测树位。公开照片与图纸仅用于观察，客户端不下载这些图片或外部模型。

## 吴中区 · 木渎严家花园

[园界](https://www.openstreetmap.org/way/1332751496)与[山塘街](https://www.openstreetmap.org/way/1332752094)确定场地和入口朝向。沿街从西往东偏南约 27°，从街道向东北进入。参照[严家花园的布局记载](https://zh.wikipedia.org/w/index.php?title=严家花园&oldid=91005876)，沿中轴安排门厅、怡宾厅、尚贤堂、明是楼和眺农楼五进，第三、第四进前各设一道门楼。[园内实景](https://commons.wikimedia.org/wiki/File:木渎严家花园1.JPG)用于观察灰瓦、亭檐、深色木柱和白墙。

地图没有院内各栋的实测边界。五进的间距、厅宽、檐高、侧院与亭子位置均为估算。为便于步行，前四进和两座门楼沿中轴留有连续通道。最后一进止于外墙。模型未复原全园水池、假山、室内陈设和园路。

## 吴江区 · 苏州湾文化中心

[文化中心](https://www.openstreetmap.org/way/1354966294)北侧为[大剧院](https://www.openstreetmap.org/way/1354966305)，南侧为[苏州湾博物馆](https://www.openstreetmap.org/way/1354966308)与[数字艺术博物馆](https://www.openstreetmap.org/way/1354966309)。这三处轮廓的节点在游戏坐标中取整到米。跨广场的两条轮廓 [1354966306](https://www.openstreetmap.org/way/1354966306) 和 [1354966307](https://www.openstreetmap.org/way/1354966307)与 [Christian de Portzamparc 事务所的平面、西立面和实景](https://www.2portzamparc.com/projects/centre-culturel-de-suzhou/)相互参照，作为高架飘带的平面依据。

飘带沿南北方向经过一系列横截面。每个截面的两侧分别控制高度，扭转出临湖金属外壳和跨广场的低弧。截面标高、支柱位置、玻璃分格、配色和屋面设备体量均为估算。保留场馆、支柱落点的碰撞，游人可从飘带下方穿过。未开放室内和高架观景平台。

## 吴江区 · 同里退思园

[联合国教科文组织的苏州古典园林介绍](https://whc.unesco.org/en/list/813/)将退思园列入九座园林。[园界](https://www.openstreetmap.org/way/405399687)、[园池](https://www.openstreetmap.org/way/414570682)和[步道](https://www.openstreetmap.org/way/807940514)取自同一地图快照。月洞门面向园池，环池步道仍由地图层绘制。池边水榭架在四根石柱上，台面局部伸入水面上方。两间楼厅之间设架空廊桥，下方地面可通行。

建筑组合参考[退思园记载](https://zh.wikipedia.org/w/index.php?title=退思园&oldid=94089313)及[园池对岸](https://commons.wikimedia.org/wiki/File:Retreat_garden_exp.jpg)、[临水亭](https://commons.wikimedia.org/wiki/File:Retreat_garden_moon_pavilion.jpg)、[天桥](https://commons.wikimedia.org/wiki/File:Retreat_garden_celestrial_bridge.jpg)与[坐春望月楼](https://commons.wikimedia.org/wiki/File:Retreat_garden_lasting_spring.jpg)的照片。模型选取月洞门、楼厅、临水亭与长廊来呈现园林。单体位置、月洞门朝向、楼层标高和间距按步道及视线推定，不覆盖全园。月洞门通往池岸，亭台及廊桥上层仅供观赏。

## 吴江区 · 震泽慈云寺塔

[塔身轮廓](https://www.openstreetmap.org/way/1096170632)中心用于定位。参照[慈云寺塔资料](<https://zh.wikipedia.org/w/index.php?title=慈云寺塔_(吴江)&oldid=91798193>)与[塔身实景](https://commons.wikimedia.org/wiki/File:震泽慈云寺塔,_2026-03-07_05.jpg)，模型总高 38.44 米，六面五级。二层以上每层三面设门，相邻层交错。各层出檐、外廊、塔刹和栏杆的比例按照片推定。底层回廊可绕行，塔门封闭。未复原完整寺院、壁画和塔内楼梯。

## 精模构件

按[六区建模流程](region.md)对照三视图，严家花园增加木构承托和石柱础，苏州湾文化中心增加沿飘带扭转的金属收边，退思园廊桥补充木梁、檐板和栏杆，慈云寺塔补充格扇。苏州湾附近的超高层按地图中的设计体量表现，施工进度和实际建成高度可能不同。

## 本机检查

在 `services/world-suzhou` 运行 `bun test source-code/frontend-web-ux/tests/south.test.ts`。测试读取 `blocks.suz` 中对应地图分区，以 0.25 米步长检测正前方和左右偏移路线。另用单面射线检查两档网格的通道、净高、飘带分层与塔高。

| 地标           | 初始位置 X、Z（米） | 正向可走的测试距离 | 左右偏移 | 详细 / 白模三角面 |
| -------------- | ------------------- | -----------------: | -------: | ----------------: |
| 严家花园       | −11977，6732        |              94 米 |  0.45 米 |      24296 / 3123 |
| 苏州湾文化中心 | −4738，20134        |             285 米 |     3 米 |      17536 / 1248 |
| 同里退思园     | 8182，17206         |              18 米 |  0.45 米 |      18724 / 3149 |
| 慈云寺塔       | −12280，44149       |              41 米 |  0.45 米 |      21624 / 2640 |

退思园另沿园内步道检查中心和左右各 1.34 米处的新建筑碰撞。步行结果只反映游戏模型和当前地图快照，不代表现实中的场馆开放范围。
