# 长沙湘江两岸的地理依据

场景以杜甫江阁为原点，向北到太平老街和五一大道，向西跨湘江至橘子洲和岳麓区。行走矩形为 X −1,335 至 619 米、Z −1,460 至 339 米，其中水面、封闭建筑和桥墩等不能通行。可见远景超出步行范围。以下平面误差说明资料进入游戏后发生的变化，实地测绘误差未知。

## 来源

平面轮廓和道路来自 Geofabrik 的 [2026-12-21 湖南 OSM 快照](https://download.geofabrik.de/asia/china/hunan/hunan-261221.osm.pbf)，同步序号 882，时间为 2026-12-21 21:22:51 UTC。地图数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。`data/survey/` 中的 `buildings.ndjson`、`streets.ndjson`、`river.json`、`park.json`、`west.json`、`outlines.json` 和 `peaks.json` 按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。OSM 链接打开现行记录。

街景参考图于 2026-12-22 查阅。拍摄日期以各图原始记录为准。照片用于判断方向、开间、外形和颜色，没有打包、临摹贴图或在运行时请求。

| 地点                       | 能确认的资料                                                                                                                                                                                                                                                                                                                                                                                                                                        | 场景处理和推定                                                                                                                                                                                                                                                   |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 杜甫江阁                   | [主阁轮廓 1304229071](https://www.openstreetmap.org/way/1304229071)、[南梯](https://www.openstreetmap.org/way/1554824413)、[北梯](https://www.openstreetmap.org/way/1554824412)、[正面](https://commons.wikimedia.org/wiki/File:Changsha_Dufu_Pavilion.jpg)、[2023 年街侧照片](https://commons.wikimedia.org/wiki/File:Du_Fu_River_Pavilion,_Changsha_20230822.jpg)和[隔江远景](https://commons.wikimedia.org/wiki/File:20230127_Du_Fu_Jiangge.jpg) | 临街入口朝东，露台朝西。外观按三重檐、回廊、白石栏杆与两侧折梯建造。地面 Y 为 0.02 米，22 级楼梯每级升高 0.151 米、进深 0.354 米，中间平台 1.681 米，露台 3.342 米。入口高差、斗拱、窗格与浮雕是复原设计。                                                       |
| 南北廊、方亭、六角亭和南厢 | [南廊](https://www.openstreetmap.org/way/1554824408)、[北廊](https://www.openstreetmap.org/way/1554824410)、[方亭](https://www.openstreetmap.org/way/1554824409)、[北亭](https://www.openstreetmap.org/way/1554824414)、[南厢地块](https://www.openstreetmap.org/way/1548347941)及[南侧花园照片](https://commons.wikimedia.org/wiki/File:DuPuJiangGe1.jpg)                                                                                          | 廊道中心线按轮廓内缩，转角处为通行让出柱位。方亭、六角亭柱网与底座同轴。南厢沿 T 形外墙建两层木构和交叉屋脊，门窗和遮挡面参考照片推定。花木、灯位与铺地为场景设计。                                                                                              |
| 湘江及道路                 | [东岸](https://www.openstreetmap.org/way/1225449902)、[西岸](https://www.openstreetmap.org/way/1225449907)、[洲岸](https://www.openstreetmap.org/way/173270489)、[湘江中路](https://www.openstreetmap.org/way/86424475)和 `river.json` 内其他道路                                                                                                                                                                                                   | 江面扣除橘子洲。江阁基座向江中挑出一小段，岸线随之裁切。两岸主地坪设为 0，洲面 −1.80 米，水面 −6.30 米。步道、路缘、车道宽度、过街信号和断面均为推定。西湖路与解放西路过路口的短段按步行连接处理。                                                               |
| 坡子街与太平老街           | [坡子街 544924642](https://www.openstreetmap.org/way/544924642)、[太平街 445814171](https://www.openstreetmap.org/way/445814171)、[北口牌坊](https://www.openstreetmap.org/way/1382705166)、[石牌坊照片](https://commons.wikimedia.org/wiki/File:太平街_牌楼.jpg)、[街巷](https://commons.wikimedia.org/wiki/File:太平老街.jpg)及[入口](https://commons.wikimedia.org/wiki/File:长沙太平老街入口.jpg)                                               | 北口取实际矩形轮廓。南口沿末段中心线向内 6.6 米，重建在约 (300.33, −766.18) 米。两座牌坊均有三个可走门洞。按 65 段临街墙面生成约 618 米铺面，经营品类、牌匾、货架及灯具为美术设计。                                                                              |
| 橘子洲大桥                 | [南幅](https://www.openstreetmap.org/way/52072501)、[北幅](https://www.openstreetmap.org/way/52072535)、[东岸匝道](https://www.openstreetmap.org/way/1524178560)、[洲上匝道](https://www.openstreetmap.org/way/184970421)、[桥梁资料](https://en.wikipedia.org/w/index.php?title=Orange_Isle_Bridge&oldid=1374776043)与[2010 年桥景](<https://commons.wikimedia.org/wiki/File:Orange_Isle_(Juzizhou)_Bridge_in_April_2010,_picture1.jpg>)           | 南北幅中心线方向相反，按同一 X 插值求中轴。南幅两端点相距约 1,305 米，包含引道。拱桥主体参考 1,250 米、21 跨。资料页将宽度写作 76 米，与两幅间距和照片不符，未采用。主线按 20 米、匝道按 7.2 米建模，主桥最高路面 12.04 米。分跨、净空、桥墩、栏杆和坡度为推定。 |
| 橘子洲园区                 | [橘子洲照片](https://commons.wikimedia.org/wiki/File:Orange_Isle,_Changsha_8.jpg)、[长沙海关公廨旧址](https://zh.wikipedia.org/wiki/长沙海关公廨旧址)、[公廨照片](https://commons.wikimedia.org/wiki/File:海关公廨旧址.jpg)及 `park.json` 内 33 条记录                                                                                                                                                                                              | 园路裁至局部窗口，共 16 段。保留池岸、木栈桥、三亭、九个建筑轮廓和主楼朝东的六开间拱廊。两层加阁楼符合所用 10 米高度。花坛、果林和长椅为推定。支路 1304683695 的显示起点向内收 1.55 米以避开匝道栏杆，保留源线。                                                 |
| 背景建筑                   | 东岸 2,491 栋、西岸 484 栋、236 段街道。[IFS 双塔](https://en.wikipedia.org/w/index.php?title=Changsha_IFS_Tower&oldid=1364378009)与 [T1](https://www.openstreetmap.org/way/527545453)、[T2](https://www.openstreetmap.org/way/527545451) 的高度吻合                                                                                                                                                                                                | 东岸 23 栋、西岸 37 栋直接采用高度标签。另有 8 和 10 栋按每层 3.25 米换算。其余 2,460 和 437 栋按用途、面积和街区估计。8 栋超过 140 米的楼独立显示，包括 452 与 315 米高的 IFS。276 栋简化远景在详细建筑就绪后按区撤下。                                         |

[江阁介绍](https://zh.wikipedia.org/w/index.php?title=杜甫江阁&oldid=92662644)记载主阁四层、高约 18 米，所附坐标在本场景地块以东约 1.2 公里。位置取与江岸、步道和照片吻合的 OSM 轮廓。外部楼身按三个可见檐层、每层 6.12 米处理，楼身高度约 18.36 米。另计基座和屋顶后，正脊中心约为 Y 25.3 米，脊饰更高。未掌握 18 米的起算基准，也未推算不可见的室内楼层。

为保持行走和地图一致，`street-plan.ts` 保留 236 条源记录，在游戏中输出 237 段。街道 [184960662](https://www.openstreetmap.org/way/184960662) 的起点段原本穿过楼房。两楼之间净宽约 4.08 米，前 36.7 米采用 3.5 米宽的巷道，随后接回 4.5 米。街道 [660904974](https://www.openstreetmap.org/way/660904974) 借用 1524178555 的路口绕过东岸匝道低端，继续从主桥下通过。以上为局部通行修正。实景、游览图与白模共用修正线，原始测绘、建筑和护栏不变。

## 山体与高程

远景使用 [Copernicus GLO-30 N28 E112](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N28_00_E112_00_DEM/Copernicus_DSM_COG_10_N28_00_E112_00_DEM.tif)，来源为 [Copernicus DEM](https://doi.org/10.5270/ESA-c5d3d65)。[产品与使用条件](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)注明主要观测期为 2011–2015 年。数据为地表高程，可能含建筑和树冠。

在 X −245 米处沿江取 21 组 3×3 像元中位值，江面中位值 26.5 米。以 32.8 米为相对基准，将西侧山体降采样至 32 列、59 行、间隔 80 米的 `yuelu.json`，边缘渐接地面。最高采样值比基准高 265 米。高程仅用于步行范围之外的山体，实际水位会随季节变化，不能据此推断桥下净空、入口高差或台阶的实测误差。

produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

## 坐标与独立检查

WGS84 原点为 (112.9630603° E, 28.1884571° N)。场景以米计，Y 向上。按原点椭球曲率固定比例，再将轮廓点取整至 0.1 米。

- X 向东为正，取 (经度 − 112.9630603) × 98190.2109558835。
- Z 向南为正，取 (28.1884571 − 纬度) × 110822.49641338382。

另用 PROJ 对原始经纬度做 WGS84 椭球反算，将距离 d 和由正北顺时针起算的方位角 A 换成 (d sin A, −d cos A)。21 组控制线共有 518 个有序点，含共享和闭合顶点，去重后为 500 个。全部样本平面偏差的均方根为 0.078 米，最大 0.273 米，最大值在游览范围外。在步行矩形内共有 371 个样本，均方根 0.051 米，最大 0.162 米。采用另一组点做独立基线复算，结果为直线距离。

| OSM 节点                  | 椭球距离（米） | 游戏平面（米） | 椭球方位角 | 游戏方位角 |
| ------------------------- | -------------: | -------------: | ---------: | ---------: |
| 317110875 → 317110876     |       1305.262 |       1305.372 |   92.4241° |   92.4280° |
| 9303561843 → 13892440038  |       1250.352 |       1250.476 |   88.1126° |   88.1165° |
| 13772616706 → 13772616774 |        463.290 |        463.263 |  203.2947° |  203.2944° |
| 12083621949 → 12097223140 |       1230.199 |       1230.240 |  138.9482° |  138.9451° |

两岸共 18,288 个建筑角点都在对应的装载范围内。东岸建筑简化容差 0.48 米，西岸 0.9 米。对比原环椭球反算，最大 Hausdorff 距离分别为 0.609 和 1.103 米。19 道横断面上 152 个探针核对了岸线两侧的地面与水面。江阁与亭廊检查 159 个柱础中心和 160 个底座边缘落点。

四栋 Kenney 建筑的本地坐标轴按地块主边旋转，底面放在 Y 0.003 米。地块 1557985209、1554824432、1558235183、1558235184 分别使用 D、K、Skyscraper A 与 C，推定高度为 9.75、16.25、58.50 和 74.75 米。包围盒底面四角与对应轮廓的最大水平偏差约 0.11 米。原始套件中共 109 个零面积或近零面积三角面，保留原网格与索引。独立生成的 Sculta 实体另行检查退化面。

## 复核步骤

在 `services/world-changsha` 运行 `bun test source-code/frontend-web-ux/tests/geography.test.ts` 可离线核对控制点、地面与水面裁切、模型轴向、支撑和建筑覆盖范围。运行 `bun run test` 还会检查实走路线、加载、存档和构建器。

重做数据提取时，把两个输入下载到仓库外，设置 `HUNAN_PBF` 和 `YUELU_DSM` 为其绝对路径。在本服务目录执行以下步骤。脚本检查原始文件的 SHA-256，并在版本不同时停止。快照地址会轮换。

```sh
set -eu
service="$PWD"
temp="$(mktemp -d)"
python3.13 -m venv "$temp/python"
"$temp/python/bin/python" -m pip install osmium==4.4.0 shapely==2.2.0 Pillow==13.0.0
cd "$temp"
mkdir -p data/survey
"$temp/python/bin/python" "$service/source-code/sculta/extract.py" "$HUNAN_PBF"
"$temp/python/bin/python" "$service/source-code/sculta/island.py" "$HUNAN_PBF"
"$temp/python/bin/python" "$service/source-code/sculta/landscape.py" "$YUELU_DSM"
diff -ru "$service/data/survey" data/survey
```

| 输入                        | SHA-256                                                            |
| --------------------------- | ------------------------------------------------------------------ |
| Hunan PBF                   | `8c46c91cbe574df34de7be9ba40a56a13b72ccf45e4e6671fed1a46e88fd33fa` |
| Copernicus N28 E112         | `07836eb7f05f2244d4f722914f3e221e3598959c6a278f14c22066fd276deaa6` |
| City Kit Commercial 2.1 ZIP | `f8b09b081c2bb88bcc126e2dec1cb40fd0dad7e7e591b6c26aaefe96fb35276b` |
