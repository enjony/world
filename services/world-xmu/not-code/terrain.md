# 思明校区的地形与道路坡度

游戏以海岸为零点。白城沙滩打卡点的地面约高 1.3 米，白城校门打卡点约 9.3 米。经过[幼儿园外的弯道](haibin-route.md)时，校内路约 16.1 米，下方的环岛南路约 6.1 米。到情人谷，入口广场约 50.6 米，湖面约 52 米。想亲自比较两个坡脚、回头弯和隧道，可以按[两条上山路线](slopes.md)走一遍。查看[小土坡地图与分区复查](small-slopes.md)，可以逐段比较短坡的起点、坡顶和最陡区间。

**下文的游戏高度只用于场景和通行。** 校方记录能确定部分平台的高差。校内没有覆盖全部道路的实测纵断面可供这次重建使用。树冠、屋顶、桥面和隧道都会影响从空中推断地面的结果。请勿将游戏数值用于现实导航、施工或无障碍评估。

## 各片区的高低关系

下表从[打卡点](../source-code/backend-service/landmarks.ts)、[学院取景点](../source-code/frontend-web-ux/src/pages/home/college-scenes.ts)或平台中心读取地形。单位为米。每个数值只代表一个位置。建筑入口、台阶顶部和室内楼面可能另有高度。

| 片区                   | 游戏地面参考点                                                         | 可以看到的高差                          |
| ---------------------- | ---------------------------------------------------------------------- | --------------------------------------- |
| 群贤、演武             | 群贤校门 3.9，演武场 5.0，群贤楼群 5.8，经济楼 10.5                    | 从群贤门至经济楼抬高约 6.6 米           |
| 大南、芙蓉湖           | 大南校门 10.0，芙蓉湖 7.0，颂恩楼 7.3，保欣丽英楼 7.5，三家村广场 10.2 | 湖边比两侧广场和校门低约 3 米           |
| 北部山脚               | 化学学科取景点 8.3，凌峰楼 18.8，圣诺楼 19.9                           | 圣诺楼附近比化学学科取景点高约 11.6 米  |
| 上弦、白城             | [上弦场](jiannan-relief.md) 6.0，南光楼 13.9，联兴楼 16.4，新闻楼 24.5，黄宜弘楼 26.7            | 黄宜弘楼前比跑道高约 20.7 米            |
| 海滨东区               | 艺术学院西院 17.0，海滨餐厅 20.7，法学院新楼平台 24.7，东线坡脚 23.5   | 法学院新楼平台比艺术学院西院高约 7.7 米 |
| 芙蓉隧道东口、学生公寓 | 芙蓉隧道路面 18.0，公寓打卡点 19.1，第一餐厅 27.0                      | 从洞口到第一餐厅抬高约 9 米             |
| 海韵园                 | 行政楼 A、B、C 栋分别为 12.7、18.6、21.3，物理大楼 28.7                | 从 A 栋到物理大楼抬高约 16.0 米         |
| 海韵园二期             | 东入口 10.5，榕树边平台 15.6，电影学院北侧两层广场 15.9 和 20.1        | 东入口至两层广场依次上升 5.4 和 4.2 米  |

### 哪些数据有现场依据

- **施工记录。** [资料核对表](grades-evidence.md)列出海韵园二期 6 处室外标高、原文和日期。东入口至上层广场相差 9.6 米。项目高程基准未公开，游戏把记录里的标高直接用作局部平台高度。对照鸟瞰图和基坑照片估计的平面位置有约 12–25 米的不确定性。法学院 22.1、25.6、30.1 米是楼层记录，只能帮助判断建筑层间关系。
- **文字、照片和地图。** 环校跑路线可确定两侧上山顺序。建南楼群史料记载 25 级看台。联兴楼的多个入口、勤业餐厅北侧的边坡、艺术学院的大台阶均有文字依据。水库岸线、北侧凹槽和训练平台的位置参照[场景资料](scenic-references.md)，拟合时读入修订岸线和 `mooring.json`。照片只用于判断空间关系。
- **区域地形。** 3 份约 1 角秒的栅格提供山体与滨海低地的起伏，厦门附近相邻采样点相距约 28–31 米。[白城段](haibin-route.md)另对比了 ICESat-2 第 255 轨几次过境的光子高度和地面照片。轨迹只穿过少量路段。挡墙位置与相邻路面仍依赖影像判读和拟合。4 米是游戏网格间距，1 厘米是文件量化单位，两者都不能用来推断实测精度。
- **游戏设计。** 校门、运动场、水面、隧道路面和多数建筑前坪采用估计值。控制点之间的路面经过平滑拟合。上弦场看台的 50 级通行踏步共升高 7.92 米，艺术学院 32 级踏步共升高 5.28 米。情人谷大坝 8 级踏步共升高 1.4 米，北侧岔路另设 15 级。这些踏步尺寸用于衔接相邻地面。

攀岩基地在凌云路西侧的山坡上。按俯视影像估计岩壁与护垫的范围，给插值留余量后把场地拟合为约 68.35 米的平台，沿便道下降至约 66.5 米的路边。标高来自游戏地形，未取得实测高程。

## 地图和道路覆盖

原点在东经 118.100°、北纬 24.437°。游戏坐标为米，X 向东、Z 向南、Y 向上。局部换算为 `X = (经度 − 118.100) × 101390` 和 `Z = (纬度 − 24.437) × −110760`。Blender 的 `(X, Y, Z)` 对应网页的 `(X, Z, −Y)`。

[地形网格](../data/survey/terrain/ground.json)从西到东覆盖 X = −2352 至 1744，从北到南覆盖 Z = −1312 至 864，宽 4096 米、深 2176 米。1024 × 544 个方格共用 558,625 个顶点。整张网格的高度范围为 0–205.51 米，包含边界外的山体。游戏活动范围较小，X 为 −2250 至 1650，Z 为 −1120 至 715。

[地图装配](../source-code/frontend-web-ux/src/pages/home/geography.ts)把前端 `siming.json` 和 `data/osm/white-layout.json` 合并，调整芙蓉隧道西口接线和水库岸线。结果包括 222 个建筑轮廓、7 个水域外环、32 个运动场地轮廓和 340 条道路线。另补 3 条校门通道、8 条东区接线，以及通往艺术学院西院的 1 条[树间弯道](../source-code/frontend-web-ux/src/pages/home/haibin-plan.ts)。弯道编号为 `-301`，长约 118 米，朝西院方向下降约 4 米。`data/osm/siming.json` 在拟合时提供道路标签，周边楼群另读 `data/survey` 中的轮廓。

[道路纵断面汇总](../data/survey/terrain/profiles.csv)包含 **352 行，合计约 62.937 公里**。其中 315 行沿地表，合计约 54.252 公里，含上层的凌云隧道。其余行单独记录桥面或下层隧道路面。总长含校外道路、双向分幅和分段记录，不能直接当作校内道路里程。`part` 是从 0 开始的行号。全表只有 346 个不同的 `id`，按 ID 查找时须保留同一 ID 的所有分段。

| 分类                    | 行数 | 平面长度，公里 | 本类最高采样坡度及所在道路 ID    |
| ----------------------- | ---: | -------------: | -------------------------------- |
| 宽度至少 4 米的地表道路 |  195 |         43.331 | 19.16%，425103825               |
| 其余地表道路，除台阶    |  102 |         10.294 | 24.92%，253932782                |
| 地图标注的台阶          |   18 |          0.627 | 36.03%，1240889836               |
| 高架路                  |   31 |          6.583 | 按 14.2 米的结构参考高度统计 |
| 人行桥                  |    5 |          1.095 | 含白城人行天桥及演武观景步道             |
| 芙蓉隧道                |    1 |          1.006 | 路面按 18.0 米铺平               |

每行按中心线平面里程等距采样，间隔不超过 0.5 米。`start_m`、`finish_m` 遵循原线方向，`min_m` 和 `max_m` 给出采样极值。`rise_m` 和 `fall_m` 分别累计上升量和下降量，都取正值或零。`max_grade_percent` 是相邻采样点 `100 × |高差| ÷ 水平距离` 的最大值。它是有限采样结果。转弯、三角形分界和厘米取整都会使结果随采样间隔略有变化。

- 两条上山快捷路线按游戏的 `west.slice(0, 23)` 和 `east` 组合，分别在每段以不超过 0.2 米的间距重采样。西线净升 37.48 米，东线净升 27.13 米。两条路线的最高采样坡度约为 10.76% 和 11.19%。单条地图道路可能超出快捷路线终点或与行进方向相反。
- 台阶栏统计的是踏步下方的地表。游戏把 18 条折线分为 21 段，在与车道相交的地方将踏步退到路缘，生成 1,233 个铺装采样段。每段沿路线长至多 0.43 米，按前后缘各 3 个点的最高处铺平。建南片区将邻近平缓段合成平台。各梯段内相邻踏步的最大高差约为 0.154 米。
- 宽度分类包含上弦场边的 `425103825`。该段设有台阶，19.16% 是地表采样结果。白城人行天桥 `308027982` 使用[步行曲线](../source-code/frontend-web-ux/src/pages/home/baicheng-walk.ts)，末段接沙滩步道。按两端接地高程和中间平台重算的最大坡度为 54.86%，不含竖直踢面。人行桥 `300926349` 按 11.2 米统计，演武观景步道三段按 3.8 米统计。
- 表中高架路记录统一结构参考值。实际[公交车道与梁底](transit.md)另取白城与演武匝道的连续纵断面。大学路下穿段按净空局部拟合，横向缓接人行道、边坡和原地面。海滨路在住宅及法学院前避让楼体，保留原始道路里程上的高度控制点，坡度表按调整后的路线重新取样。
- 两条隧道在平面坐标约 `(186.0, −143.5)` 交叉，凌云隧道路面约 48.18 米，芙蓉隧道路面 18.00 米。两路面相差 30.18 米，洞内净空还取决于各自顶板的位置。

## 从区域地形到游戏路面

1. [提取场景](../source-code/terrain/layout.mjs)。用 Bun 运行游戏实际使用的布局代码，取道路、校门、湖岸、训练平台、建筑和两条上山路线。这样修改门口接线或凹槽时，拟合与网页共用同一组位置。
2. [融合地形](../source-code/terrain/survey.py)。按栅格像元中心做双线性采样，剔除无效值。Mapzen 在本地加 0.54 米，近似换算 EGM96 到 EGM2008 的高程差。Copernicus 和修正后的 Mapzen 两者取较低值的 65% 与较高值的 35%，再估减 1.9–6.6 米的屋顶、树冠影响。低地有效的 DeltaDTM 权重最高 87%，接近 30 米时衰减。最后用标准差 3.4 个网格的高斯滤波平滑。减高和混合权重均属本场景的经验参数。
3. [按道路里程拟合](../source-code/terrain/fit.py)。沿 20 段路线按估计的里程和高度做保形分段三次插值（PCHIP），其中包括白城校门内外的两段坡路、海滨路、环岛南路的两幅车道和连接院系的支路，让折返弯沿道路逐步爬升。用 OSQP 同时拟合相邻道路、交叉口和平台，对高度偏差、一阶差分和二阶差分加权。校准水面、运动场、隧道口、台地和训练平台，向道路外侧平滑衔接边坡。然后[局部拟合建南楼群与南光台地](jiannan-relief.md)，边界与跑道固定。
4. **核对坡度。** 求解器约束东西、南北和两对角方向的格点连线。上山主线取 9.9%，其他普通道路取 10.8%，北侧发卡弯局部收紧至 9.5%，宽度至多 3 米的窄路取 23%，台阶取 40%。斜穿三角面的中心线方向可能落在两个约束方向之间。因此沿道路采得的坡度可以略高于这些参数。最终坡度要看打包后的独立采样和通行测试。
5. [打包网格](../source-code/terrain/pack.py)。以厘米整数做横纵差分，压缩连续零值后编码，网页由 [heightmap.ts](../source-code/frontend-web-ux/src/pages/home/heightmap.ts) 还原。高、低画质共用高度和碰撞。地面按最多 64 × 64 个方格分成 144 块，接边读取相同顶点和法线。路面贴图在两档分别为每米 1 和 0.5 像素。
6. [路面取高](../source-code/frontend-web-ux/src/pages/home/relief.ts)。显示、角色移动与离线采样沿东北至西南的对角线拆分方格，在同一组三角面内插值。[幼儿园挡墙](../source-code/frontend-web-ux/src/pages/home/kindergarten-bank.ts)两侧分别从本侧道路中心线延伸到墙沿，防止网格把上下两路连成一段斜坡。[白城水线](baicheng-coast.md)采用多期卫星影像的中位位置。普通可见地面下移 3.4 厘米给铺装留出空间，海面和网格边缘另行处理。车辆沿朝向前后各取 1.35 米估计坡度。桥梁、洞内路面、台阶、栈道、码头、看台和屋面单独决定可站立的高度。

实现采用 Three.js。地形分块和共边可对照 [Unreal Engine Landscape 技术指南](https://dev.epicgames.com/documentation/en-us/unreal-engine/landscape-technical-guide-in-unreal-engine)，沿道路中心线、宽度与边坡衰减调整地形可参考 [Landscape Splines](https://dev.epicgames.com/documentation/en-us/unreal-engine/landscape-splines-in-unreal-engine)，规则高度数组与位置插值可对照 [Cesium HeightmapTerrainData](https://cesium.com/learn/cesiumjs/ref-doc/HeightmapTerrainData.html)。这些是实现思路的参考资料。

### 为什么 Blender 沙盘的读数不同

`models/siming.blend` 和原有沙盘保留建模时的高度基准。[原始地形](../source-code/blender/master-relief.ts)使用间距 50 米的 `hills.json`，在局部生成 336 × 310 个方格。主校区平地和芙蓉隧道路面取 0 米，情人谷入口约 39.6 米，水面 41 米。`artifacts/rebuild/ground.json` 和 `models/xmu-sandbox.blend` 走这套独立流程。网页读取 `data/survey/terrain/ground.json`，两份同名文件用途不同。

[提取脚本](../source-code/terrain/master.py)在 Blender 内核对 GLB 文件摘要、节点名、实例数与每个实例的中心位置。[对齐脚本](../source-code/terrain/align.mjs)按新旧地面算出整栋建筑的垂直位移，按 GLB 顺序以毫米写入 `buildings.json`。两栋学生公寓与六栋北区住宅沿用原建筑尺寸。对齐脚本按每栋楼的新旧中心和朝向求水平刚体变换，分组记录旋转的余弦、正弦和以米为单位的平移量。地基与前端共用[实例变换](../source-code/frontend-web-ux/src/pages/home/place-instances.ts)，在压缩实例序号前应用。道路 127162568 北段和 479151596 至 479151598 之间的住宅按航拍屋脊方向退让。海韵学生公寓分馆按教学楼西翼重新定位，圆厅及南门所在的平台约高 20.2 米。楼北侧和西侧绕行路段、旧址的地面和行车坡度由同一组网格重新计算。`null` 表示略过旧实例，例如沿坡重建的围墙或铺装。[网页端](../source-code/frontend-web-ux/src/pages/home/building-grades.ts)将墙体和门窗同步转向和移动，并用预先计算的基础延长量把承重构件底部埋入坡地，保留原顶面及门洞。详见[逐段接地与复验](siming-map.md)。

[原始地块记录](../data/survey/terrain/anchors.csv)保留 538 条原场景地块和处理方式，含 520 条整体移动、15 条重建、2 条隧道和 1 条水面记录。`source_grade_m` 指原始基准。这张表用于对照，下面的脚本不会读取或改写它。

## 数据来源和署名

- 道路、水体及建筑等地图要素经裁切和局部调整。© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，数据库许可为 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。
- [Copernicus DEM GLO-30](https://doi.org/10.5270/ESA-c5d3d65) 提供地表高度。按[发布方要求](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)标注改编数据来源。
  > produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
- [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 使用 Skadi 格式。[数据来源与署名](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)列明各区域贡献者。Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. Global ETOPO1 terrain data courtesy of the U.S. National Oceanic and Atmospheric Administration.
- Pronk, Maarten (2024). [DeltaDTM v1.1: A global coastal digital terrain model](https://doi.org/10.4121/21997565.v4). Version 4. 4TU.ResearchData. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。本项目裁切、重采样、按高度加权融合并修改局部地形。[论文](https://doi.org/10.1038/s41597-024-03091-9)介绍了上游如何用 ICESat-2、GEDI 校正 Copernicus。这里直接使用发布的地形产品。
- 高程差参照 NGA 的 [EGM96](https://cdn.proj.org/us_nga_egm96_15.tif) 和 [EGM2008](https://cdn.proj.org/us_nga_egm08_25.tif) 格网。原点附近两者的高程异常值约为 10.23 和 9.69 米。脚本沿用本地近似常量，无须下载这两份格网。

## 本地重建与验证

运行游戏或查看现有坡度只需仓库中的数据和 Bun 1.4.2。先按[项目安装说明](../../../.agents/skills/setup-project/SKILL.md)准备仓库。以下示例从仓库根目录开始，用同一终端在 macOS 或 Linux 下运行。

```sh
cd services/world-xmu
bun install --frozen-lockfile
export WORLD_XMU_DATA_DIRECTORY="$(mktemp -d)"
bun test source-code/frontend-web-ux/tests/{grade,tunnel-ride,shangxian,gate-clearance,college-scenes}.test.ts
```

以下步骤供修改地形时使用。请在独立工作副本中运行，保留仓库中的初始 `ground.json`，因为提取布局时也会加载网页模块。重建会覆盖 `data/survey/terrain` 中的 `ground.json`、`profiles.csv` 、`buildings.json` 和 `slopes.csv`。所有原始栅格、虚拟环境和中间文件留在临时目录。

### 准备输入

在 Python 3.13 环境中安装以下版本。DeltaDTM 的亚洲压缩包约 17 GB。下方命令利用 HTTP 分段请求只读取目标瓦片。若网络不支持分段请求，可从上面的 4TU 数据页下载 `Asia.zip`，取出 `DeltaDTM_v1_1_N24E118.tif` 并存为 `$work/inputs/delta.tif`。

```sh
work="$(mktemp -d)"
mkdir -p "$work/inputs"
python3.13 -m venv "$work/venv"
. "$work/venv/bin/activate"
export PYTHONDONTWRITEBYTECODE=1
python -m pip install numpy==2.5.5 rasterio==1.5.2 shapely==2.2.0 scipy==1.18.1 osqp==1.1.3 remotezip==0.12.3

tile=Copernicus_DSM_COG_10_N24_00_E118_00_DEM
curl -fLSs --retry 3 "https://copernicus-dem-30m.s3.amazonaws.com/$tile/$tile.tif" -o "$work/inputs/cop30.tif"
curl -fLSs --retry 3 "https://s3.amazonaws.com/elevation-tiles-prod/skadi/N24/N24E118.hgt.gz" -o "$work/inputs/mapzen.hgt.gz"
python - "$work/inputs/delta.tif" <<'PY'
from pathlib import Path
from remotezip import RemoteZip
import sys

url = "https://data.4tu.nl/file/1da2e70f-6c4d-4b03-86bd-b53e789cc629/672eba4c-1334-44c6-8119-8879ded25912"
with RemoteZip(url, initial_buffer_size=1048576, support_suffix_range=False, timeout=120) as archive:
    Path(sys.argv[1]).write_bytes(archive.read("DeltaDTM_v1_1_N24E118.tif"))
PY
```

核对三个输入的 SHA-256。若有差异，先查明数据版本和下载完整性。

```sh
(cd "$work/inputs" && shasum -a 256 -c - <<'CHECK'
9b4f96fbe1f09a4ed64f8a8e8e49dad2e0b2eef17d3842692be252ee92e0c8a6  cop30.tif
da8b9d3715046b5158a47075a7212cce45c4b7c788262d78a535519d8b522daa  mapzen.hgt.gz
7cb59a76914e6f9fe3d690690a763e767ba55462cfc5137c1d38c9bc7b368b3e  delta.tif
CHECK
)
```

### 拟合、打包和对齐

使用 [Blender 4.5 LTS](../../../.agents/skills/setup-project/references/blender.md)，已在 4.5.18 上验证。`BLENDER` 可指定程序的完整路径。`master.py` 在 Blender 自带的 Python 中读取 `siming.blend`，不会保存或修改原模型。核对成功后才能用 `align.mjs` 写入建筑位移。

```sh
BLENDER="${BLENDER:-blender}"
"$BLENDER" --background --factory-startup --disable-autoexec -t 4 \
  "$PWD/models/siming.blend" --python-exit-code 1 \
  -P "$PWD/source-code/terrain/master.py" -- "$work/master.json"
python source-code/terrain/fit.py "$work/inputs" "$work/fit.npz"
python source-code/terrain/pack.py "$work/fit.npz"
bun source-code/terrain/align.mjs "$work/master.json"
bun source-code/terrain/slopes.mjs
```

检查日志中的 `Verified GLB` 和 `Registered`。当前母版为 771 组、217,405 个实例。拟合应显示 `QP solved`，打包的高度矩阵应有 545 行、1025 列。未改动输入时，可用 `git diff -- data/survey/terrain` 检查输出是否一致。

### 复查道路和通行

从服务目录运行。下方第一段逐类检查坡度表，不把桥梁、台阶和下层隧道混入普通道路。第二段需要 Node.js 和 Chrome，Playwright 将在本机 5328 和 3138 端口启动独立服务。最后回到仓库根目录做完整构建。

```sh
python - <<'PY'
import csv
from collections import defaultdict

groups = defaultdict(list)
with open("data/survey/terrain/profiles.csv", encoding="utf-8") as f:
    for row in csv.DictReader(f):
        kind = row["type"]
        if kind not in {"steps", "viaduct", "footbridge", "tunnel"}:
            kind = "wide" if float(row["width_m"]) >= 4 else "narrow"
        groups[kind].append(row)
        net = float(row["finish_m"]) - float(row["start_m"])
        change = float(row["rise_m"]) - float(row["fall_m"])
        assert abs(net - change) < 0.021, row["part"]
for kind, rows in sorted(groups.items()):
    metres = sum(float(r["distance_m"]) for r in rows)
    steepest = max(rows, key=lambda r: float(r["max_grade_percent"]))
    print(kind, len(rows), round(metres, 2), steepest["id"], steepest["max_grade_percent"])
PY

bun test source-code/frontend-web-ux/tests/{grade,tunnel-ride,shangxian,gate-clearance,college-scenes,rooftops}.test.ts
bun run test:e2e relief.e2e.ts slopes.e2e.ts
cd ../..
bun run build:dev
```

`grade.test.ts` 以至多 1 米的间隔核对两侧上山起点、终点、净爬升和沿程峰值。`relief.e2e.ts` 让人物和车辆分别跑完两线，检查单帧高度变化、捷径朝向、芙蓉隧道步行穿越和交叉处读档。`tunnel-ride.test.ts` 另查双向骑行、洞壁和汽车止步。测试通过只能证明场景内部的高度与通行规则一致，现实高差仍需独立资料核对。
