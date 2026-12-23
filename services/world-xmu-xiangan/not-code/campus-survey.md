# 全校测绘记录 · 2026-12-22

在 [厦大地图](https://map.xmu.edu.cn/#/home?campus=377507) 通过 Playwright 选择翔安校区，确认 [377508](https://map.xmu.edu.cn/#/home?campus=377508)，连续放大到页面请求的最高层级 19。参考瓦片 435196、251269 为 256 × 256 像素斜视图。原图不进入客户端或 Git。

## 地点覆盖

[校园地图公开轮廓](https://map.xmu.edu.cn/openmap/mapi/bd/v1/bound) 本次返回 477 条记录。按首点经度 118.28 至 118.34 筛选出 134 条，范围约东经 118.30050 至 118.31976、北纬 24.60241 至 24.61748。至善 1 和资产处仓库各有两个轮廓，合计 132 个不同编号。这里统计地图收录情况，不能推断现实中所有建筑都已收录。

前端 sites.json 保存场景位置和估算尺寸。以德旺图书馆为锚点，x = (经度 − 118.31119366) × 99100 − 85，z = (24.60570749 − 纬度) × 110600 + 65，向南为正。取轮廓范围中点，修正斜视投影、楼间间隙和旧模型冲突。金泉楼、希平楼作为位置交叉检查。道路走向和湖泊另参照[校方平面图](https://xaxq.xmu.edu.cn/map2409.jpg)，roads.json 是简化路径。

|分类|轮廓数|表现|
|---|---:|---|
|existing|18|既有核心区模型覆盖的地点，含共用建筑群的条目|
|hall|84|宿舍楼体、立面、入口和步道|
|academic|28|教学科研、场馆、餐厅等估算体块|
|park|4|二期运动场、篮球场、高尔夫练习场、八闽园|

extension.ts 在运行时合并几何体，保留 campus.glb 和源工程。楼高、朝向、窗格、色彩、绿化、场地边界及水面均需实景复核。道路净距测试针对扩建的 112 个矩形范围和 15 条新增折线，不包含旧模型的全部三角形。高程采用下述公开栅格及场景平整处理。576 格是初期候选窗口，尚未完成全校配准或视觉评分。


## 地面高程与等高线

以下测绘记录按轮次保留。当前目录与历史位置的差异见文末复查记录。

2026-12-22 取自 [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/)，[来源与署名](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)。使用 https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/{x}/{y}.png ，x 为 3393、3394，y 为 1758、1759。按西北到东南拼接，从零起算的列 245 到 318、行 191 到 285 截取 74 × 95 个像素。按 R × 256 + G + B / 256 − 32768 解码，米值保留一位小数，存入 terrarium.json。浏览器运行无需外部地图服务。

德旺图书馆锚点对应截取数据中以像素中心计的 (40.82834, 68.86222)。当地像素间距约 34.75 米。elevation.ts 对噪声做高斯平滑，插值为 5 米场景网格，再处理建筑基座、操场、湖岸和相邻平台间坡度。terrain.ts 在内存中细分道路并替换原平地，原始 GLB 不变。步行、车辆和飞行共用场景高程。等高线间距 5 米，图例为估算地面高度，飞行时读数不含离地高度。

可移动矩形范围的模型地面约 6 至 73 米，含校区外围。原始栅格分辨率、地图投影和人工平整均会引入误差。未使用现场水准点或建筑施工标高，不能据此推断精确坡度、实地海拔或无障碍可达性。

## XA02 德旺图书馆与南门复查

参考 [City Sandbox Astra 1.3.0](https://github.com/KyrieAI-Lab/city-sandbox-astra/tree/56ddeb5357e42bec987b14a0d05d30a372f8accc) 的地块、轮廓、单体替换和多角度复核步骤。浏览器采用 Three.js，独立窗组用 Sculta MCP，未生成新的 Blender 工程。

官网 19 级 x 435193–435200、y 251265–251271 拼图能辨认南侧高体量、两侧低翼、内院、北侧坡屋顶、弧形入口和开放式门区。源 GLB 的 XA01、XA02 在运行时移除。局部原点为场景 (-84,12,74)，正 Z 向南。主楼按 8 层、北楼按 6 层、翼楼按 3–4 层、层间距按 4.2 米估算。柱网、窗组、玻璃、门扇和路灯细节为推定。未取得实测剖面及四向实景照。光照变化下的玻璃使用环境色近似。

在临时目录用 Sculta 0.4.7 执行 models/library-bay.jsonl，确认 9 个命名组件和节点变换后再复制 GLB。构建将窗组嵌入客户端。材质取自 [Poly Haven](https://polyhaven.com/license) 的 CC0 资源，文件名保留资产 ID，包含 leafy_grass、granite_tile、clay_roof_tiles、white_plaster_02、aerial_asphalt_01、rectangular_paving、bark_brown_02。

## 视觉复核

本地启动服务后，在服务目录运行。参考目录使用 x-y.png，来源 URL 由 reference-grid.ts 输出。不要提交官网图片、浏览器存档或临时截图。

~~~powershell
$env:NODE_PATH=(Resolve-Path ../world-xmu/node_modules).Path
node source-code/frontend-web-ux/tests/library.browser.cjs ../../.codex/xa/library-review
node source-code/development-automation/tests/grid.browser.cjs ../../.codex/xa/render
bun source-code/development-automation/score-grid.ts ../../.codex/xa/refs ../../.codex/xa/render ../../.codex/xa/report.json 0.90
~~~

首批 576 格向东扩展 160 格，合计 736 格。对每格 256 × 256 像素按 RGB 三通道、无重叠 8 × 8 窗计算 SSIM，负均值截为零。缺失计入总数且不得通过。楼栋中心子集按坐标去重，不能代替全量。地图相机采用 16 米统一地面基准，局部高程和地图绘制变形仍会造成偏移。相似度不等同于照片级实景验证。

## 思源餐厅与东体育场 · 2026-12-22

校方平面图 map2409.jpg（5858 × 4539）在映雪 1 南侧、映雪 3 和 4 东侧标出思源餐厅。按图中约 x 2430–2650、y 1680–1900 像素区域，补入倾斜椭圆主楼、西北与西南两个小体量及连接廊。地点使用本地编号 -1，与校园地图的 132 个正编号分开统计。现有 135 条地点、113 个扩建建筑范围。场景中心 (-362, -616)，为避让东侧道路和宿舍，范围取 72 × 78 米。主楼三层、附楼两层、窗带、屋顶和连廊高度均为推定，未核实出入口和室内布局。选择沙盘「思源餐厅」后可点击「到此漫游」。模型由 siyuan.ts 生成，共用扩建区的地形、碰撞和批次合并，未改源 GLB。

XA13 保留约 68 × 108 米草坪，按 IFAB《足球竞赛规则》第一章绘制中圈、角弧、罚球区、球门区、罚球点和罚球弧。门框内净宽 7.32 米，净高 2.44 米。标准尺寸非现场测量值。

## 建筑复查 · 2026-12-22

现有 136 条地点，包含地图原始 134 条、思源餐厅和大车库附房。后两项为本地补充。思源餐厅当前中心为 (-321, -610)，范围为 90 × 90 米。大车库附房为图中独立小体量的描述名，用途待核。114 个扩建建筑范围均生成几何，17 条道路按建筑局部坐标检查净距。此检查不涵盖旧 GLB 的全部道路或实际校区全部建筑。

地图编号 383144 的原名为综合体育馆，按用户指称在目录显示为爱秋体育馆（综合体育馆）。红砖馆身、银灰屋盖、玻璃台基和六组外梯参考 z19 图。芙蓉 1、2 使用旋转局部坐标和三条附属连廊。德旺图书馆补入内院水景、平顶翼楼和北楼采光构件。文宣楼、坤銮楼、学武楼在运行时替换原组，保持源工程独立。入口形式、楼高、材质与树种均有估算，未核实内部通行。

在服务目录运行以下命令，参数为本机保存的校方轮廓响应和临时输出目录。浏览器测试需要先启动本地站点。

~~~powershell
$env:NODE_PATH=(Resolve-Path ../world-xmu/node_modules).Path
bun source-code/development-automation/outline-audit.ts ../../.codex/xa/bound ../../.codex/xa/outlines.json
node source-code/frontend-web-ux/tests/precincts.browser.cjs ../../.codex/xa/precincts
~~~

投影轮廓按原位交并比统计。offset 为质心偏差，未用于对分数做平移校正。rows 保留 112 个有公开轮廓的扩建建筑，libraryRow 另列图书馆和三栋教学楼。连廊计入所属建筑，窗组实例和植被不计。不能用该指标替代 736 格逐格 RGB SSIM。
