# 平江路、拙政园与苏州博物馆的地理依据

场景覆盖平江河两岸、东北街、拙政园和苏州博物馆本馆前院。地图、步行碰撞与建筑共用米制坐标。以下误差衡量地图数据进入游戏后的变化，不能据此断言建筑或道路具备厘米级实地精度。

## 来源与取舍

地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。使用 Geofabrik 的 [2026-12-21 江苏快照](https://download.geofabrik.de/asia/china/jiangsu/jiangsu-261221.osm.pbf)。`data/survey/` 中的派生数据库沿用 ODbL 1.0。下文的 OSM 链接打开现行记录，复核时以快照为准。

| 对象                   | 平面依据                                                                                                                                                                                                               | 游戏中的处理                                                                                                                                                                                   |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 平江河、平江路与东北街 | [河面 525823910](https://www.openstreetmap.org/way/525823910)、`canal.json` 中 18 段平江路、[东北街 447683182](https://www.openstreetmap.org/way/447683182)                                                            | 142 条东西向断面记录西岸、东岸与道路中心，断面间线性插值。东岸到步行中心线至少留 2.1 米。通往园内的 `entryWay` 是补绘连接线。                                                                  |
| 石桥、茶馆             | [众安桥 838938432](https://www.openstreetmap.org/way/838938432)、[青石桥 838900337](https://www.openstreetmap.org/way/838900337)、[伏羲琴茶馆 1267920593](https://www.openstreetmap.org/way/1267920593)                | 两座桥的 `name` 分别记作悬桥巷、南显子巷，桥名依据 `name:en`。桥轴来自端点，桥心移到河道中央。茶馆保留建筑中心与纵轴，进深收至 4.16 米。                                                       |
| 其余跨河道路           | [大儒巷 798639454](https://www.openstreetmap.org/way/798639454)、[钮家巷 801547014](https://www.openstreetmap.org/way/801547014)、[通利桥 838940841](https://www.openstreetmap.org/way/838940841)                      | 石桥长度按沿桥轴的河宽增加 4.2 米，大儒巷增加 4.02 米，以接通两岸。                                                                                                                            |
| 拙政园及周边水系       | [围界 468359738](https://www.openstreetmap.org/way/468359738)、水域关系 [7399707](https://www.openstreetmap.org/relation/7399707)、[7399712](https://www.openstreetmap.org/relation/7399712) 和脚本列出的 6 个独立水面 | 合并为 8 个水域多边形，含苏博池塘，保留岛屿内环。围界、水域、109 段步道的简化容差分别为 0.45、0.36、0.38 米。                                                                                  |
| 廊桥与厅亭             | [小飞虹 485084818](https://www.openstreetmap.org/way/485084818)、[远香堂 485084803](https://www.openstreetmap.org/way/485084803)、[荷风四面亭 485084751](https://www.openstreetmap.org/way/485084751)                  | 小飞虹取端点中点，桥面全长增加 1.5 米。36 处园内具名建筑及街区周边 227 处屋顶用最小面积旋转矩形拟合。为给步道留空，别有洞天的门墙与碰撞移至步道 508113023 端点，偏移 1.13 米，原记录保持不变。 |

东北街人行道沿道路中心线分段铺设，渲染与行走共用 `dongbei-plan.ts` 里的店面、石砌树池和铺地边界。拙政园部分步道在桥头、亭柱和门洞处调整了转折点，例如小飞虹西端绕开栏杆再接上桥轴。具体调整见 `park.ts` 的 `approach`，原始简化线保存在 `garden.json`。

[平江路街景](https://commons.wikimedia.org/wiki/File:Suzhou_Pingjiang_Road.jpg)、[平江路石拱桥](https://commons.wikimedia.org/wiki/File:A_stone_arch_bridge_in_Pingjiang_Road,_Suzhou.jpg)、[小飞虹](<https://commons.wikimedia.org/wiki/File:Flying_Rainbow_Bridge_(6399173931).jpg>)和[荷风四面亭](https://commons.wikimedia.org/wiki/File:Hefengsimianting_of_Zhuozhengyuan_Garden.jpg)用于观察外形、材质和配色。沿河民居的分间、层高、门窗、桥拱升高、桥宽、植被和室内陈设均含建模推定。平江河水位设为 −1.08 米，园池与苏博池塘均为 −0.52 米，以游戏地面为零，未使用实测高程。

## 苏州博物馆本馆

[馆区 542534202](https://www.openstreetmap.org/way/542534202) 的边界保存在 `canal.json` 的 `controls`。主入口位于东北街北侧。[主入口 1498433165](https://www.openstreetmap.org/way/1498433165)、[中央大厅 1498433168](https://www.openstreetmap.org/way/1498433168)、[前院石铺地 1498440546](https://www.openstreetmap.org/way/1498440546) 和[池塘 1498440537](https://www.openstreetmap.org/way/1498440537) 分别控制门廊、厅前转角、十字形铺地和水岸。

`survey.py` 在快照中选取编号 1498433122 至 1498433406 的闭合线，去掉末尾重复的起点。更新快照时应重新核对编号范围和属性。

| 用途       | 数据与建模方法                                                                                                                                                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 二维游览图 | `museum.json` 中的 45 条建筑轮廓带有 `building` 且未单独标高。另存前院铺地与简化池岸。地图按轮廓绘制，叠加从街对面穿过门廊到前院的引导线。水系直接取自 `garden.json`，同一池塘只画一次。                     |
| 白模与漫游 | `museum-parts.json` 含 239 条带 `height` 的构件记录。每条依次为编号、平面环、顶高、底高、屋顶高度、屋顶形式、坡向、墙材、屋面材料、墙色和屋面色。构件数不代表楼栋数。                                        |
| 屋顶       | `museum-shell.ts` 按构件轮廓切分坡面。平顶 113 条（含默认值）、单坡 102 条、双坡 18 条、攒尖 5 条、四坡 1 条。单坡按从正北顺时针量取的下坡方向计算，其余坡面结合门廊轴线或构件边线确定。挑出的坡面下方留空。 |
| 近景与步行 | `museum.ts` 按入口轴线补建门架、斜撑、玻璃雨棚、玻璃门、圆洞石屏和树池。`museum-plan.ts` 用同一坐标系限定门洞、前院和外墙，绕开树池、街灯和门前矮灯。行走范围止于中央大厅玻璃门前。                          |

外形参考 Wikimedia Commons 的[正面俯视](https://commons.wikimedia.org/wiki/File:苏州博物馆·苏州·正面.jpg)、[西南向东北俯视](https://commons.wikimedia.org/wiki/File:苏州博物馆·苏州·西南向东北.jpg)、[正门](https://commons.wikimedia.org/wiki/File:苏州新博物馆正门_-_panoramio.jpg)、[门架近景](https://commons.wikimedia.org/wiki/File:Gate_of_Suzhou_Museum.JPG)、[厅前雨棚与圆洞石屏](<https://commons.wikimedia.org/wiki/File:Suzhou_Museum,_China_(2015)_-_01.JPG>)和[馆名牌](https://commons.wikimedia.org/wiki/File:Suzhou_Museum_naamplaat.JPG)。部分高度与材质来自地图标签，杆件尺寸、分格、颜色和植栽位置另有美术调整。参考照片仅用于观察，未打包为客户端资源。照片各有作者与许可，复用前请查阅对应文件页。地图数据库的 ODbL 与茶室家具的 CC0 许可均不涵盖这些照片。

## 坐标与核验

`survey.py` 在 WGS84 原点 (120.6300° E, 31.3150° N) 按当地椭球曲率固定经纬度比例。`X = (经度 − 120.63) × 95188.885386` 向东为正，`Z = (31.315 − 纬度) × 110874.894070` 向南为正，初始节点四舍五入到 0.1 米。游戏 Y 轴向上，Sculta 的 Z 向上构件由 GLB 导出器转为 Y 向上，单位均为米。

桥端点测试直接读取下表对应的 `canal.json` 节点。另用 pyproj 的 WGS84 椭球反算，从原点到各原始节点得到距离 `s` 和由正北顺时针量起的方位角 `a`，以 `(s sin a, −s cos a)` 核对平面坐标。两个算法共用 OSM 来源。

| 端点       | OSM 节点   | 经度、纬度              | 游戏 X、Z（米） | 相对椭球反算的平面偏差 |
| ---------- | ---------- | ----------------------- | --------------- | ---------------------- |
| 众安桥东   | 7828866265 | 120.6293128, 31.3171726 | −65.4, −240.9   | 0.018 米               |
| 众安桥西   | 1446611176 | 120.6291925, 31.3171561 | −76.9, −239.1   | 0.056 米               |
| 小飞虹西南 | 7845253285 | 120.6242356, 31.3260737 | −548.7, −1227.8 | 0.058 米               |
| 小飞虹东北 | 7845253286 | 120.6243066, 31.3261269 | −541.9, −1233.7 | 0.018 米               |

- **独立距离检查**选用另外两个节点，从青石桥西端 7828511572 (120.6295613, 31.3156059) 到荷风四面亭西南角 4778541304 (120.6241628, 31.3264464)。椭球距离 1,307.171340 米，方位 336.854093°。游戏平面距离 1,307.116693 米，方位 336.853786°，分别相差 0.055 米、0.000307°。此处比较直线距离，不代表沿路步行长度。
- **朝向检查**按无向轴取模 180°。众安桥、小飞虹、远香堂北侧长边、茶馆东侧长边的原始方位分别为 80.923°、48.883°、75.565°、169.089°，游戏轴线偏差均小于 0.25°。众安桥桥心比取整后的端点中点偏东 0.47 米。
- **外围核对**使用[拙政园公开介绍的固定版本](https://en.wikipedia.org/w/index.php?title=Humble_Administrator%27s_Garden&oldid=1391205528)。标注点 (120.6256389, 31.3267222) 落在围界内。介绍所列 5.195 公顷折合 51,950 平方米，游戏简化围界为 51,876.29 平方米，少约 0.142%。两者的边界口径可能有差异，未据此缩放园林。

### 苏博门廊控制点

从 0 开始给主入口轮廓的顶点编号，取第 0、3、9、8 号点，依次对应 OSM 节点 13722956044、13722956043、13722956041、13722956042。取四角均值为门廊中心。将前后两条由西向东的边向量相加，取朝向院内的垂线为进馆方向。下表的方位从正北顺时针量取。

| 数据                       | 门廊中心 X、Z（米）       | 进馆方向    |
| -------------------------- | ------------------------- | ----------- |
| 原节点经 WGS84 椭球反算    | −601.164499, −1095.625563 | 345.263233° |
| `museum.json` 取整后的轮廓 | −601.250000, −1095.625000 | 345.243847° |

两种计算的中心相差约 0.086 米，方向相差约 0.019°。`geography.ts` 的 `museumGate` 采用后一组，`museum` 落点沿轴线向街道外移 17.35 米至 (−596.83, −1078.85)。这是游戏选定的观察位置。地图清单从人物坐标量取直线距离，白模相机则对准建筑群中部。

## 在本机复核

在 `services/world-suzhou` 下运行 `bun test source-code/sculta/tests/geography.test.ts source-code/frontend-web-ux/tests/map.test.ts`，离线检查桥端点、跨区距离、建筑朝向、园林围界、八站分组和苏博图幅。测试不下载底图，不需要 Python，也不启动服务。

重做提取时，使用 Python 3.13 和临时工作目录，避免覆盖仓库中的 `data/survey`。若下载地址已轮换，使用摘要相符的原始快照。`survey.py` 会拒绝其他版本。

```sh
set -eu
service="$PWD"
work="$(mktemp -d)"
python3.13 -m venv "$work/venv"
python="$work/venv/bin/python"
"$python" -m pip install osmium==4.4.0 shapely==2.2.0 pyproj==3.8.0
cd "$work"
curl -fL https://download.geofabrik.de/asia/china/jiangsu/jiangsu-261221.osm.pbf -o jiangsu.osm.pbf
echo '56e4b61ba46e1facd3f54b58143607c86df6cd3a4dcfbd1fb0c8e477532dede1  jiangsu.osm.pbf' | shasum -a 256 -c -
mkdir -p data/survey
"$python" "$service/source-code/sculta/survey.py" jiangsu.osm.pbf
diff -ru "$service/data/survey" data/survey
```

在同一临时目录读取原始 PBF 节点，复算四个桥端点坐标、跨区基线和四条轴向。最后将原始门廊节点的椭球反算结果与刚提取的 `museum.json` 对照。

```sh
"$python" - <<'PY'
from math import atan2, cos, degrees, dist, radians, sin
import json
import osmium
from pyproj import Geod

ids = [7828866265, 1446611176, 7845253285, 7845253286, 7828511572, 4778541304]
edges = [ids[:2], ids[2:4], [4778549233, 4778549232], [11775578172, 11775578173]]
gate_ids = [13722956044, 13722956043, 13722956041, 13722956042]
needed = set(ids).union(*edges, gate_ids)
nodes = osmium.FileProcessor("jiangsu.osm.pbf", osmium.osm.NODE)
points = {n.id: (n.location.lon, n.location.lat)
          for n in nodes.with_filter(osmium.filter.IdFilter(list(needed)))}
geod = Geod(ellps="WGS84")

def inverse(node):
    angle, _, s = geod.inv(120.6300, 31.3150, *points[node])
    return s * sin(radians(angle)), -s * cos(radians(angle))

for node in ids[:4]:
    print(node, *inverse(node))
angle, _, s = geod.inv(*points[ids[4]], *points[ids[5]])
print(s, angle % 360)
for a, b in edges:
    print(a, b, geod.inv(*points[a], *points[b])[0] % 180)

def gate(a, b, c, d):
    x, z = (sum(values) / 4 for values in zip(a, b, c, d))
    dx, dz = (v - u + t - s for u, v, s, t in zip(a, b, c, d))
    return (x, z), degrees(atan2(dz, dx)) % 360

with open("data/survey/museum.json") as src:
    ring = dict(json.load(src)["buildings"])[1498433165]
raw, bearing = gate(*(inverse(n) for n in gate_ids))
game, heading = gate(*(ring[i] for i in (0, 3, 9, 8)))
print(raw, bearing, game, heading)
print(dist(raw, game), abs((heading - bearing + 180) % 360 - 180))
PY
```
