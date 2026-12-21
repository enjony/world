# 厦门大学思明校区 · 游戏建筑工程

[建筑源文件](siming.blend) · [游戏模型](../source-code/frontend-web-ux/public/assets/siming.glb) · [导出清单](manifest.json) · [白模](campus-white.blend) · [实景对照图册](../real-world/README.md) · [校园沙盘](SANDBOX.md)

[world-xmu 0.1.0](../package.json) 的游戏建筑使用 Blender 4.5.18 LTS 制作。**本版导出 538 个非空分组，共 217,405 个构件实例。** 分组可能是楼群、楼翼、校门、隧道或附属物，不能据此推算真实楼栋数。运行游戏可直接使用仓库中的 GLB，参见[启动说明](../README.md)。

## 本版模型与历史资料

| 核对项                |      数量 | 清单字段与含义                                                   |
| --------------------- | --------: | ---------------------------------------------------------------- |
| 非空分组              |       538 | `entries` 中每组的 `parts` 均大于零                              |
| 有 OSM 主体编号的分组 |       224 | `mapping` 将每个 way 编号映射到不同的分组，另有 314 组无独立编号 |
| 挤出楼体              |       204 | `extrudedShells` 仅统计按外轮廓挤出的主体                        |
| 构件实例              |   217,405 | `instances` 包括楼体、重复构件及隧道网格                         |
| 几何模板              |       303 | `geometryModules` 统计可复用几何                                 |
| 绘制批次              |       771 | `drawGroups` 按模板、饰面和区域分批                              |
| 实例展开后的三角面    | 8,814,934 | `triangles` 按各模板的实例数累计                                 |

[游戏加载器](../source-code/frontend-web-ux/src/pages/home/blender-buildings.ts) 读取 `siming.glb`，隐藏其中 5 个隧道实例，换用带独立材质的网格，计数只保留一份。[生产构建](../source-code/development-automation/build.ts) 将模型打包为 `siming-v1.bin`，校验还原后的字节与原 GLB 一致。人物 [hero.blend](hero.blend)、[鲁迅像](luxun.blend)和[陈嘉庚铜像](chen-jiageng.blend)独立加载，均不计入建筑清单。

**历史资料**　[旧覆盖报告](coverage.md) 对应 266 个分组、115,846 个实例、208 条 OSM 主体轮廓的早期版本。[旧全景](overview.png)和[旧局部图](detail.png)也仅供回顾。本版验收以 [manifest.json](manifest.json)、[白模清单](white-manifest.json)和[当前实景对照](../real-world/index.html)为准。

## 布局来源与误差

[原始 XML](../data/osm/raw/siming.osm) 于 2026 年 12 月 21 日 11:17:36（北京时间）从 OSM 官方 API 下载。数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。[本版投影数据](../data/osm/siming.json) 保留来源编号和高度依据。[游戏旧图](../source-code/frontend-web-ux/src/pages/home/siming.json) 供匹配原有编号、沿用部分估值及核对变更。详见[快照说明](../data/osm/README.md)与[差异清单](../data/osm/coverage.json)。

- **范围**　按各主体外轮廓包围盒中心归属，主校区 178 条，东部艺术学院和法学院地块 2 条，海韵实验楼地块 1 条，周边 43 条。
- **高度**　10 条直接取 OSM 高度，12 条按楼层数乘 3.5 米，193 条沿用旧估值，9 条采用默认值。白模的[几何核对](../data/osm/white-check.json)衡量转换误差，无法验证实际楼高。
- **通行空间**　从白模回读的[布局](../data/osm/white-layout.json)保留 222 条常规地面碰撞轮廓。群贤校门 `1362798450` 与芙蓉隧道西口上盖 `560033609` 独立留出通道。游戏布局另将 `560033608` 向南移 3.5 米以留净空。
- **估算平面**　[东部布局](../source-code/frontend-web-ux/src/pages/home/east-plan.ts)依据校图和照片补充海韵学生公寓、教工住宅、教学楼和海滨住宅等。模型中的「海韵教学实验楼 · 1」对应 OSM `451482426`，沿街题字楼翼为「海韵教学实验楼 · 2」。组号只表示建模顺序。

## 补绘范围与可通行空间

| 位置             | 在模型中核对什么                                                                                                                                            | 依据与限制                                                                                                                                                                                                                                                               |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 艺术学院和法学院 | 艺术学院南侧曲墙与题字、西院台阶、东西向穿楼通道。法学院东北翼的折线外轮廓和后方新楼入口                                                                    | [朝向和净空检查](../data/survey/art-orientation/README.md)记录了实拍与航片的对照。艺术学院临海立面朝南偏东约 6.3°，穿楼段最低净高约 3.47 米。法学院东北翼参考 [OSM 1486350759](https://www.openstreetmap.org/way/1486350759)。楼下开口、净高、楼层和立面均含估算。       |
| 两院周边与海韵园 | [海滨片区 82 组轮廓](../data/survey/east-neighbors/footprints.json)和[海韵园周边 141 组楼体或楼翼](../data/survey/haiyun-neighbors/README.md)均计入建筑分组 | 采用校图、航片、OSM 点位和道路关系。连片屋顶会拆分或合并，四座中庭楼按四翼留空。建筑编号仅用于复核，无法据此确定实际门牌、用途和工程进度。                                                                                                                               |
| 厦门软件园一期   | [园区模型](../source-code/frontend-web-ux/src/pages/home/software-park.ts)有 16 个分组，含西侧斜框入口、两座弧形楼、南北两区                                | [OSM 565178510](https://www.openstreetmap.org/way/565178510)给出商业用地边界。单栋位置、连廊、窗格、屋顶和层高由[实拍](../data/survey/haiyun-software/photos/sources.json)与[航片](../data/survey/haiyun-software/esri-grid.jpg)估算。                                   |
| 大南校门公交场站 | [候车区、站牌、护栏、三辆场内公交和一辆沿街公交](../source-code/frontend-web-ux/src/pages/home/danan-bus.ts)                                                                | 场站用地取自 [OSM 911425801](https://www.openstreetmap.org/way/911425801)，站内道路取自 [911425804](https://www.openstreetmap.org/way/911425804)。站名和涂装参考[不同时期的实拍](../data/survey/danan-bus/photos/sources.json)。车型、停车位置和线路展示为静态场景设定。 |
| 校门与围墙       | [12 处入口](../data/survey/gates/locations.json)和[5 个片区的围墙](../data/survey/gates/perimeter.json)。操场旁的厦大南门与南普陀旁的大南校门分列           | 校图、道闸点、门楼轮廓和实拍分别用于定位。东区门、北区门等为推定位置，山道闸门的校区归属尚未确认。墙线和开口不代表产权或现实开放情况。                                                                                                                                   |

[上弦场的阶梯与看台](../source-code/frontend-web-ux/src/pages/home/shangxian.ts)共用同一套造型和行走参数。两翼和中央分流梯每级高 0.165 米，沿 48 级升至 7.92 米高的平台。模型的 24 排座席和级数参考照片估算。[桌面步行记录](../artifacts/rebuild/shangxian-walk/README.md)保存四条路线的上行、回程和逐帧高度。

建筑分组与碰撞网格分别计数。独立导出的 [building-collision.glb](building-collision.glb) 有 3,499 个封闭网格，覆盖 529 个分组。[碰撞报告](../artifacts/rebuild/astra/building-physics.json)逐项记录其余 9 个分组的处理方式。地形和隧道另见[沙盘碰撞说明](SANDBOX.md#独立碰撞文件)。

## 实拍机位和三视图

[单体清单](../data/survey/landmarks.json)为 15 个单体选取 58 张实拍。打开 `siming.blend` 的「实景相机 · 仅供校核」集合，显示目标子集合，再在相机数据属性中启用背景图。工程中有 58 台透视参考相机，另有全景相机。照片以 `//../real-world/` 为相对路径，移动工程时需保留目录关系。背景图默认关闭，不随 GLB 导出。

[游戏实景图册](../real-world/index.html)覆盖 **49 处场景、237 对实拍与游戏截图**。另有 [32 张补充照片](../real-world/sandbox-sources.json)，合并同名场景后共有 **55 处、269 张实拍**。其中艺术学院 12 张实拍中的 6 张、软件园 4 张、厦大南门 3 张、东区校门 3 张、大南公交场站 5 张、海韵北区住宅门 5 张已配游戏截图。[定位图、备选照片、课堂动图及施工历史资料](../real-world/survey-sources.json)另有 11 份，单独登记。逐图差异见[对照记录](../real-world/review.csv)。

[游戏机位表](../source-code/frontend-web-ux/src/pages/home/reference-views.json)与[照片来源表](../real-world/sources.json)按场景和图号配对。[建模脚本](../source-code/blender/survey.py)只为单体清单选中的照片建立透视相机。机位根据画面估计，复拍后若要同步 Blender 参考相机，须在生成建筑工程时载入更新后的来源表，再重建[校园沙盘](SANDBOX.md)。沙盘另设 43 台分区正交相机，网页提供 9 个专题。

[立面三视图](../data/survey/README.md)是 Blender 正交投影，每张 2400 × 800 像素。[即梦 Seedream 5.5 参考图](../data/survey/seedream/index.json)由文本生成，只供辅助观察。两类图均不计入实拍对照，也不用于推断建筑尺寸。

## 选择编辑方式

只改楼体、构件或位置时，先保存 Blender 工程，再按下文单独导出。若希望调整在完整重建后仍保留，需同步修改布局或建模脚本。**完整重建会覆盖白模和建筑工程，请先另存手工编辑的文件。**

以下命令从仓库根目录运行。若 Blender 安装位置不同，调整可执行文件路径。

```sh
export BLENDER="$HOME/Applications/Blender-4.5.18.app/Contents/MacOS/Blender"
"$BLENDER" --version
```

## 在 Blender 中编辑

1. 在大纲视图展开「建筑 · Siming」，按中文名或 OSM 编号定位分组。[manifest.json](manifest.json) 的 `mapping` 把编号对应到分组键，`entries` 记录集合名、原点、构件数和挤出壳标记。海韵实验楼 451482426 对应「海韵教学实验楼 · 1」。
2. 移动整组时选中带 `lot` 属性的根空物体。单独改外轮廓时，选中「主体 · …」网格进入编辑模式。手工挤出或更改顶点后检查法线、入口净空及临街边线。
3. 门窗、檐口等重复构件由「立面与屋面」几何节点实例化。在相应对象的编辑模式移动布置点。点属性 `size` 为三轴缩放，`angles` 为 XYZ 欧拉角（弧度），`paint` 为线性颜色。修改「构件库 · Modules」中共享网格会影响所有引用它的实例。
4. 导出器读取带 `lot` 父级的原始网格、布置点和对象变换。请保留 `body`、`module`、`finish` 和点属性。任意添加的独立网格、应用后的实例化结果、修改器预览与自定义材质节点不会自动转换成游戏构件。保存前先退出编辑模式。
5. 场景单位为米，Blender 的 +X、+Y、+Z 分别朝东、北、上。游戏坐标为东、上、南，即 Blender 的 `(X, Y, Z)` 对应游戏的 `(X, Z, -Y)`。投影原点为东经 118.100°、北纬 24.437°。

## 从已保存的工程导出

```sh
"$BLENDER" --background --factory-startup "$PWD/models/siming.blend" \
  --python-exit-code 1 --python "$PWD/source-code/blender/export.py"
```

[export.py](../source-code/blender/export.py) 写入 `source-code/frontend-web-ux/public/assets/siming.glb` 与 `models/manifest.json`。GLB 使用 `EXT_mesh_gpu_instancing`，按构件模板、饰面和 220 米网格分批。导出器保留每个实例的颜色与自定义饰面，游戏据此恢复校门石材与隧道材质。Blender 的常规 glTF 菜单导出不生成这些项目字段和清单。

单独导出不会刷新预览图或正交投影。需要更新立面时，再按[投影说明](../data/survey/README.md)运行 `source-code/blender/projections.py`。移动楼体或修改开口后，还应核对地面碰撞、飞行净空、牌匾、机位和行走路线。

## 从地图和参数表重建

本次环境为 Bun 1.4.2、Node.js 25.8.2、Google Chrome、Python 3.10 以上、支持 WebP 的 Pillow、Shapely 2.1 以上和 GEOS 3.10 以上。保留仓库内 `.agents/skills/city-sandbox-astra/scripts/`、现存的白模布局、实拍目录及地图快照。重建使用本地 XML，无需重新下载 OSM。

```sh
bun install --frozen-lockfile
python3 -m venv .venv-models
.venv-models/bin/python -m pip install Pillow 'shapely>=2.1'
.venv-models/bin/python source-code/blender/pipeline.py all
```

[流水线](../source-code/blender/pipeline.py) 的 `all` 按以下顺序运行。可将末尾参数改为所需阶段，省略参数时只执行 `audit`。

1. `white` 从快照转换地图，经 [ground.mjs](../source-code/blender/ground.mjs) 采样地形和道路，[astra.py](../source-code/osm/astra.py) 生成建模输入。Blender 生成白模，回读布局并校验导出的白模几何。
2. `detail` 先核对白模，依赖上一步的 `artifacts/rebuild/ground.json` 和 `artifacts/rebuild/astra/` 中的 `blocks.json`、`insets.json`。[schedule.mjs](../source-code/blender/schedule.mjs) 通过本机 Chrome 和 5367 端口从[高画质场景](../source-code/frontend-web-ux/src/pages/home/scenery.ts)生成 `artifacts/rebuild/plan.json`。[model.py](../source-code/blender/model.py) 使用[构件库](../source-code/blender/kit.py)和[隧道脚本](../source-code/blender/tunnel.py)建模并添加[场地底图](../source-code/blender/site_context.py)。随后导出游戏资产并重新生成正交投影。
3. `audit` 核对快照、布局、模型与 GLB 散列、外部参考、投影图、机位和人物动画。概要写入 `artifacts/rebuild/verified.json`，需要保留白模阶段生成的地面和轮廓数据。写实程度仍须逐图评审。

## 验证更新

```sh
shasum -a 256 models/siming.blend source-code/frontend-web-ux/public/assets/siming.glb
bun run check
bun run test
bun run build
```

将两项散列分别与同次导出清单的 `blendSHA256` 和 `glbSHA256` 对照。加载游戏后在浏览器控制台检查 `document.querySelector("#world").dataset.buildingParts` 是否等于清单中的 `instances`。若画面发生变化，按[重拍与审查说明](../real-world/README.md)更新对应机位。

游戏单独渲染地形、水面、植被、动态灯光和部分玻璃反射、室内陈设及城市远景。仅查看建筑工程时，无法复现这些运行时效果。
