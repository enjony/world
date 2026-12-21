# 从轮廓到可编辑沙盘

仓库已收录 [city-sandbox-astra 1.3.0](../../city-sandbox-astra/SKILL.md)（[上游版本](https://github.com/KyrieAI-Lab/city-sandbox-astra/tree/56ddeb5357e42bec987b14a0d05d30a372f8accc)）。直接使用随仓库提供的脚本即可。Astra 负责离线 Blender 制作。网页加载、选取和物理另在游戏里检查。

## 先跑不写入项目的试件

按[安装说明](../../setup-project/references/blender.md)配置 Blender 4.5.18 LTS 和外部 Python 3.13，设置绝对路径 `BLENDER`、`XMU_PYTHON`。外部 Python 需 Shapely 2.1+ 和 GEOS 3.10+，Blender 自带 Python 负责 `bpy`。用 Bun 1.4.2 在 `services/world-xmu` 做一次 `bun install --frozen-lockfile`，为验证脚本提供 Three.js。回到 **world 仓库根目录**。

```sh
"$XMU_PYTHON" services/world-xmu/.agents/skills/handoff-world-xmu-xiangan/scripts/check-whitebox.py
```

Windows PowerShell 使用同一个脚本。

```powershell
& $env:XMU_PYTHON services/world-xmu/.agents/skills/handoff-world-xmu-xiangan/scripts/check-whitebox.py
if ($LASTEXITCODE -ne 0) { throw "Check the model toolchain" }
```

[试件脚本](../scripts/check-whitebox.py)只在临时目录写入一个虚构庭院。它检查用途筛选、白模、重开、依赖与 GLB 导出，再用 [Three.js](../scripts/check-glb.mjs) 检查来源 ID、方向、尺寸与射线。成功以 `PASS test-court` 结束。地坪 4 米、楼高 12 米、屋顶 16 米均为测试值。

## 制作翔安白模

先读[首版试拍](../../city-sandbox-astra/references/first-pass.md)和[地理数据契约](../../city-sandbox-astra/references/geodata.md)。写下最容易失真的三个局部、观察距离及复核条件。例如低机位检查校门净空，侧面看坡道与楼基，俯视检查中庭和水岸。保留全区覆盖图，再选一片含地标、普通楼和临水道路的近景试做。

1. 整理建筑专用 `FeatureCollection`。先组装 OSM 关系、外环、内院和分离岛，处理重复、部分重叠与 `building:part`。只传闭合的 `Polygon` 或 `MultiPolygon`。每条记录用唯一稳定的 `id`，若同时有 `properties.source_id` 则两者须一致。原始 OSM 查询结果不能直接喂给白模脚本。
2. 记录 `building` 或 `use`、`ground_m`、`ground_source`、`height`、`height_source`、`min_height`。顶高和底高均相对地坪，第三个坐标不会代替地坪。缺失地坪会生成 `flat_test`，须在精模前补证。只有 `building:levels` 时按本地样本准备 `--rules rules.json`，按用途给出 `floor_m`。缺楼层时另需有依据的 `fallback_m`，保留估算标记。
3. 以下示例从仓库根目录运行。假定新服务的 `data/survey/blocks.geojson` 已按上述方法整理为去原点的本地米制东、北坐标。保留原始地理文件。若输入仍为 WGS84 经纬度，初检可把 `--local-m` 换成 `--origin` 后跟经度、纬度，重新检查控制点。

```sh
S="$PWD/services/world-xmu/.agents/skills/city-sandbox-astra/scripts"
INPUT="$PWD/services/world-xmu-xiangan/data/survey/blocks.geojson"
OUT="$(mktemp -d)"
"$XMU_PYTHON" "$S/context_audit.py" "$INPUT" "$OUT/review.json" \
  --special '体育馆|泳池|看台|廊桥|门楼|水榭'
```

逐项填写报告副本的 `decision`、`reference` 和 `change`，修复用途、檐高及架空空间，重新筛查修改后的输入。可用 `--zones` 加入同坐标的水岸和特殊地块。脚本按新文件名写入，重跑时换新输出目录。

```sh
"$XMU_PYTHON" "$S/prepare_blocks.py" "$INPUT" "$OUT/blocks.json" --local-m
"$BLENDER" -b --factory-startup --disable-autoexec --python-exit-code 1 \
  -P "$S/build_blocks.py" -- "$OUT/blocks.json" "$OUT/white.blend"
"$BLENDER" -b --factory-startup --disable-autoexec "$OUT/white.blend" \
  --python-exit-code 1 -P "$S/scene_audit.py" -- --out "$OUT/audit.json"
```

核对 `meta.objects`、`meta.parts`、`whitebox_source_ids`、`whitebox_holes` 和 `missing`。同一来源的多个分片可能产生多个物体。已有地标全覆盖某来源时，在 `build_blocks.py` 命令的输出路径后加 `--reserve` 和字符串 ID 数组文件路径，核对保留清单与落位锚点。部分替换须先拆分 ID。白模脚本只挤出建筑，还需制作地面、道路与场地。

## 深化、总装和网页导出

- 按[建模准则](../../city-sandbox-astra/references/modeling.md)逐栋做地标和可近看的邻楼。核对背面、屋顶、门廊、架空通道和街面遮挡。地形、水、道路桥梁、楼群、植被与动态分集合管理。保持父子关系、稳定 ID 和实例种子。按实地锚点替换同址白模，检查重复体量、悬空物与穿插。
- 阅读思明的 [pipeline.py](../../../../source-code/blender/pipeline.py)、[建筑工程](../../../../models/README.md)和[总装流程](../../../../models/SANDBOX.md)。在翔安服务内实现对应的 `white → detail → audit` 阶段及 `sandbox.py` 总装。替换硬编码的地图、地标数量、模型路径和校验表，先验证输出根目录。直接运行思明重建会覆盖它的资产。
- 保留可编辑 `.blend`、构建脚本与来源索引。新进程打开总装跑 `scene_audit.py`，核对主场景、相机、外部依赖、材质与实帧。单独导出白模、建筑、场地和需要的碰撞体。网页只加载必要的 GLB。Blender 米制 `(东, 北, 上)` 经 Y-up 导出得到 Three.js `(东, 上, -北)`，加载后勿再翻轴。将一个地面控制点、一个屋顶和一个内院在两端读回比较。记录来源 ID、锚点、网格数、尺寸、SHA-256 与版本，查重并防止混用旧碰撞。
- 对照首轮机位试拍低位、逆光、贴楼和俯瞰，检查沿街与路线外视角。对动画分开检查位移、局部动作和接触，Blender 可用 `motion_audit.py`。仅在受托制作影片时读[航拍与断点续渲](../../city-sandbox-astra/references/film.md)，用 `shot_budget.py` 检查可见对象，先试最难连续段，再用 `frame_audit.py` 查漏帧，另做成片回放。网页任务以真实浏览器游玩验证收尾。
