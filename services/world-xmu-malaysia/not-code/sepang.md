# 雪邦街区与校外建筑

[街区总览](https://world-xmu-malaysia.leikunx.com/sky-view?area=blocks) · [十栋建筑](https://world-xmu-malaysia.leikunx.com/sky-view?area=buildings&mode=sandbox) · [校外生活](https://world-xmu-malaysia.leikunx.com/sky-view?area=life&mode=sandbox) · [操作说明](gameplay.md#去校外逛一圈)

## 街区与地图

以校园为中心按正北起算，每 45° 一个方向。每个方向选两个道路、地块或铁路围合的区域，按标记点距离分为 1、2。距离使用本地东、北坐标，街区边界和名称用于游览。地图保留铁路、空地和绿地。落脚点优先选择可以步行到达的位置，车辆段、站区和部分绿地从边缘观看。

| 方位 | 近区 1              | 远区 2            |
| ---- | ------------------- | ----------------- |
| 北   | The Olive           | Jasper Square     |
| 东北 | Monet Lily          | Monet Springtime  |
| 东   | Persiaran Sunsuria  | ERL Depot         |
| 东南 | Celebration Centre  | Salak Tinggi      |
| 南   | Kota Warisan        | Persiaran Warisan |
| 西南 | Concord College     | KIPMall           |
| 西   | Jalan Sunsuria 绿地 | Warisan west      |
| 西北 | Tangerine Suites    | Cipta Selatan     |

[原始控制与加工数据](../data/sepang/)保留经纬度、投影和轮廓。地图基准为北纬 2.8329°、东经 101.7029°。将本地米制坐标拟合到现有校园图，环路沿线 116 个控制点在游戏坐标中的偏差中位数约 1.90，最大约 3.69。这是两张图之间的对齐误差。场景比例约为实地的 0.86 倍，图纸标注按模型原始尺寸。外部高程取自 60 米采样的地形格网，在校园边缘过渡，主要楼址做了整平。

- [街区](../data/sepang/blocks.json)、[道路与建筑](../data/sepang/streets.json)、[重点建筑](../data/sepang/sites.json)及[生活地点](../data/sepang/venues.json)使用 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 数据，提取于 2026-12-23，衍生数据库按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。保留 673 个建筑轮廓及 999 条线要素，包含道路、步道、轨道和排水等。
- 从 [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) 的马来西亚分块 132232022 补入 489 个轮廓，附 [CDLA Permissive 2.0](../data/sepang/CDLA-Permissive-2.0.txt)。另据 [Concord College 航拍与 Arena 公开材料](../data/sepang/interpretation.json) 估绘 12 栋，单独标明来源。三者共 1,174 栋，含下表十栋。其他建筑的层数、屋顶、门窗和路树分布主要为场景推定。
- 地形来自 [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 的 Terrarium 高程瓦片，来源包括 Mapzen、SRTM 和 GMTED2010，见[归属说明](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)。
- 按餐饮、文印、洗衣、寄件、采购、医疗和交通等学生日常需要选取 34 处地点。[校方学生手册](https://www.xmu.edu.my/campus-life/student-handbook) 2026 年版 PDF 第 72 页列有 Klinik Utama、Klinik Anda、Klinik Mumtaz 和 Sunsuria Medical Clinic。其余地点按地图标记、商圈与车站资料选取。未取得学生到访频次数据。沿街开间、牌匾和商场店铺位置带有推定成分，不能用于实地导航。

## 从轮廓到门面

每个编号对应一个单独的 OSM 建筑对象。先在 Blender 确定朝街轴、进深、退台和屋顶轮廓，再按白模三视图与公开影像调整开间、挑檐、连廊及立面。仅 Bell Suites 和 KIPMall 的楼层数来自地图标签。其余层数、高度、不可见立面及招牌细节均为估计。

| 建筑及参考                                                                                    | OSM way    | 从图纸到精建的重点                 | 白模 / 精建三角面 |
| --------------------------------------------------------------------------------------------- | ---------- | ---------------------------------- | ----------------: |
| [Bell Avenue](https://www.sunsuria.com/property/commercial/bell-avenue)                       | 793403995  | 长条店屋的中央通道、两侧骑楼和店面 |   2,868 / 108,324 |
| [Bell Suites](https://www.sunsuria.com/property/residential/bell-suites)                      | 793403997  | 两翼的转折、窗带和底商             |     588 / 159,112 |
| [The Olive](https://www.sunsuria.com/property/residential/the-olive)                          | 793403988  | 竖向分段、核心筒和屋面机房         |     420 / 128,844 |
| [Jasper Square](https://www.sunsuria.com/property/commercial/jasper-square)                   | 1184780109 | 商铺间距、抬高的端部及檐下通道     |      792 / 25,744 |
| [Tangerine Suites](https://www.sunsuria.com/property/residential/tangerine-suites)            | 1185477944 | 塔楼错位、退台和阳台栏杆           |     900 / 169,724 |
| [Giverny Walk](https://www.sunsuria.com/property/commercial/giverny-walk)                     | 793403920  | 沿街开间和端部玻璃立面             |    1,368 / 51,444 |
| [KIPMall Kota Warisan](https://www.kipmall.com.my/kipmall-kota-warisan/)                      | 661617399  | 入口塔、内凹檐口、屋顶光伏和采光带 |      176 / 41,186 |
| [CORE SoHo Suites](https://www.kip.com.my/properties/core-soho-suites-sepang)                 | 886413867  | 转角商业裙房、上层住宅和平台       |     100 / 125,214 |
| [Arena Xchange 周边](https://www.ioiproperties.com.my/warisan-puteri-sepang/arena-residences) | 1185186085 | 店面转角和端部玻璃收口             |      952 / 45,860 |
| [Salak Tinggi ERL](https://en.wikipedia.org/wiki/Salak_Tinggi_ERL_station)                    | 165373122  | 沿站台弦线展开曲面雨棚及支架       |   10,456 / 62,412 |

[白模工程](../models/sepang/sunsuria-study.blend)共 18,620 个三角面，[精建工程](../models/sepang/sunsuria-detail.blend)共 917,864 个三角面。每栋楼的[白模图](../models/sepang/study/)和[精建图](../models/sepang/detail/)均为 5120 × 3520 WebP。正面、右侧和屋顶采用独立正交相机和比例尺。各目录的 `index.json` 记录三张渲染的尺寸、空间尺度、内容范围与摘要。[导出清单](../data/sepang/library.json)连接白模参考图、精建几何、顶点数和校验值。

## 在工作站重建

日常构建直接使用已入库的源图、模型流和地图数据。修改建筑时，在服务目录下运行。下列命令会重写对应工程、图纸和游戏资源，请先保留要保存的手工编辑。使用 Blender 4.5.18 和装有 NumPy、Shapely 2、Pillow 的 Python 环境。Blender 可执行文件需在 PATH 中。拼版脚本默认使用 macOS 字体，其他环境可指定 `SHEET_BOLD`、`SHEET_REGULAR` 和 `SHEET_MONO`。

```sh
set -eu
P=source-code/development-automation/sepang
OUT=$(mktemp -d)
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$P/studio.py" -- --stage study --save --report "$OUT/study.json"
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$P/studio.py" -- --stage study --open --report "$OUT/study-open.json" --plates "$OUT/white" --size 4608 --samples 48
cmp "$OUT/study.json" "$OUT/study-open.json"
python3 "$P/boards.py" "$OUT/white" models/sepang/study --stage study
```

先检查白模的三面轮廓、檐口接触、入口净宽和退台，再调整 [Blender 建模脚本](../source-code/development-automation/sepang/)中的立面参数。精建读取白模图纸清单并校验摘要。支持 Metal 的 Mac 可给两条渲染命令追加 `--metal`。

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$P/studio.py" -- --stage detail --save --report "$OUT/detail.json"
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$P/studio.py" -- --stage detail --open --report "$OUT/detail-open.json" --plates "$OUT/colour" --size 4608 --samples 48
cmp "$OUT/detail.json" "$OUT/detail-open.json"
python3 "$P/boards.py" "$OUT/colour" models/sepang/detail --stage detail
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$P/export.py"
python3 "$P/region.py"
bun run build:dev
bun run test:e2e sepang.e2e.ts
```

游戏先显示白模轮廓，靠近建筑或选中对应建筑时再载入其精建几何。网页查看器只在打开三视图时请求当前图纸的分段，组合为 3200 × 2200 WebP，便于手机放大浏览和保存。首屏不下载图纸。浏览器测试覆盖关闭预取、重访缓存、图纸重试、下载校验和校外存档恢复。单元测试会验证地图方向、图纸与模型对应关系及所有校外目的地与校门之间的双向步行和骑行路线。
