# 苏州六区地图与地标

[六区地图](http://127.0.0.1:5308/map?area=all)提供 43 个出发点，含[通勤路线](commute.md)的 6 个新位置。平江街区继续使用[原来的模型、桥面和存档](README.md)，其余地点共用一张连续的区域地图。用地、楼高和通行规则包含游戏近似值，不宜用于导航、测绘或工程设计。

## 范围和精度

六个区域按同一时点的地图关系取并集。检查共边无面积重叠后，仅在外边界裁切道路和地块。面积为本地平面投影的计算值，含湖泊，不能直接与行政统计比较。园区按独立的游戏区域计数。原始计数见 [coverage.json](../data/survey/region/coverage.json)。

| 区域及地图关系                                                 | 面积（平方公里） | 道路（公里） | 地图建筑轮廓 | 推定体块 | 地标入口                                                                                                                                                                                                                 |
| -------------------------------------------------------------- | ---------------: | -----------: | -----------: | -------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [姑苏区](https://www.openstreetmap.org/relation/4591876)       |           82.017 |      1068.50 |       13,309 |   16,430 | [虎丘塔](http://127.0.0.1:5308/?place=tiger-hill)、[北寺塔](http://127.0.0.1:5308/?place=beisi)、[瑞光塔](http://127.0.0.1:5308/?place=panmen)                                                                           |
| [苏州工业园区](https://www.openstreetmap.org/relation/7363894) |          281.521 |      3055.85 |       11,429 |   13,415 | [东方之门](http://127.0.0.1:5308/?place=orient&side=east)、[苏州国际金融中心](http://127.0.0.1:5308/?place=ifs)、[苏州文化艺术中心](http://127.0.0.1:5308/?place=scac)、[圆融天幕](http://127.0.0.1:5308/?place=skywalk) |
| [相城区](https://www.openstreetmap.org/relation/4591881)       |          493.169 |      2351.03 |          585 |   14,466 | [苏州北站](http://127.0.0.1:5308/?place=suzhou-north)                                                                                                                                                                    |
| [虎丘区](https://www.openstreetmap.org/relation/7598901)       |          333.000 |      1636.79 |        1,234 |   16,548 | [苏州博物馆西馆](http://127.0.0.1:5308/?place=museum-west)                                                                                                                                                               |
| [吴中区](https://www.openstreetmap.org/relation/4591880)       |         2205.264 |      4090.50 |        8,309 |   38,426 | [木渎严家花园](http://127.0.0.1:5308/?place=yan)                                                                                                                                                                         |
| [吴江区](https://www.openstreetmap.org/relation/4591879)       |         1222.994 |      5410.46 |        1,659 |   43,364 | [苏州湾文化中心](http://127.0.0.1:5308/?place=bay)、[同里退思园](http://127.0.0.1:5308/?place=tongli)、[震泽慈云寺塔](http://127.0.0.1:5308/?place=ciyun)                                                                |

- **地图建筑**。去掉一处重合记录后，有 36,525 个多边形和 252 个院落孔洞。147 个轮廓有可用高度，228 个根据楼层折算，36,150 个根据类型、年代区域和占地估高。上下文检查标记 806 项，按街区和用途调整了其中 587 个推定值。对 3 个与外环或其他孔洞相碰的内环向内收 0.38 米，保证封闭性。39 个普通楼壳为地标让位，13 处原创模型可包含多个建筑及周边附属构筑物。
- **推定体块**。在已有城市用地内按地块朝向和用途填入 142,649 个体块，避开地图中的房屋、道路、河流和绿地。表现地标时另外避开 5 个与手工景观冲突的体块。相城和吴江等地的推定占比很高，不能把这些楼当作实测建筑。
- **高程和坐标**。沿用[平江投影](geography.md)，原点为东经 120.63°、北纬 31.315°。浏览器的 X、Y、Z 分别指东、上、南，Blender 使用东、北、上，单位均为米。苏州北站与宝带桥两个控制点的 WGS84 椭球距离为 18,235.914 米，投影值为 18,235.858 米。误差会随离原点距离变化。低地以零为基准，西部山地采样间隔 64 米，经过平滑与过渡处理，重点建筑的场地已整平。
- **来源**。地图来自 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright) 的 [Geofabrik 江苏 2026-12-21 快照](https://download.geofabrik.de/asia/china/jiangsu/jiangsu-261221.osm.pbf)，地图派生数据库按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。地形来自 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 的 Skadi 数据。全球 GMTED2010 和 SRTM 地形由美国地质调查局（USGS）提供，ETOPO1 来自美国国家海洋和大气管理局（NOAA）。[署名说明](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)列出各地的数据提供者。

## 从地图到三维几何

1. `extract.py` 校验江苏 PBF，提取分区、道路、桥、轨道、绿地、用地、建筑和水系。`astra_inputs.py --city suzhou` 输出具有原始 OSM ID 的米制 GeoJSON、独立控制点和上下文区域。这里使用 [KyrieAI-Lab/city-sandbox-astra](https://github.com/KyrieAI-Lab/city-sandbox-astra/tree/56ddeb5357e42bec987b14a0d05d30a372f8accc) 的实际脚本，保留原始数据和修改记录。
2. 上游 `context_audit.py` 标注需要复核的地块。`astra_review.py` 按规则记录决定并保留地标位置。上游 `prepare_blocks.py` 和 `build_blocks.py` 生成含 36,486 个普通建筑的 Blender 白模。重新打开工程后，`astra_readback.py` 按厘米核对屋顶节点，检查高度、地面和 39 个保留 ID。
3. `whitebox.ts` 交给 Sculta 0.4.7 按地理分块建实体，计入 39 个供比对的占位轮廓。1,014 批输出保留本机可编辑的 `.sculta` 和 GLB。检查绕序、密闭性、孔洞和体积，读回世界坐标后生成 `city.json`。`pack.py` 从读回结果生成客户端使用的地图源数据。
4. 用即梦 Seedream 5.5 生成地标三视图参考，东方之门修订图另加自绘结构图约束，人工对照设计资料和建成照片。将可采信的分格、色阶和构件写入 `components.ts`、`orient.ts` 及对应的前端几何代码。地图和实景优先。`data/survey/elevations.json` 记录提示和视图类型，`gate_guide.py` 重建东方之门修订稿使用的结构底图。复核照片、生成图与账号记录不随网站分发，下面的本机复算不会调用图像服务。
5. `detail.ts` 以严格模式执行 Sculta，检查实体和 GLB 回读数据，保留毫米整数坐标、索引和颜色。`plates.ts` 可离线从游戏几何导出白模与精模三视图，`native.ts` 和 `assemble.py` 将地形、水系、道路、桥梁、植物、推定体块和地标组装到白模的副本。`proof.py` 重新打开 Blender 工程核验机位和东方之门剖面。原始工程保留可编辑对象，网页以分块几何、实例和着色器绘制。

## 建筑校核

| 组团                                                  | 保留的形态和判断                                                                                                                                                                                                       |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [金鸡湖四处](east.md)                                 | 东方之门东、西、南三向沿同一份模型投影。西侧前景是独立的苏州中心。国际金融中心按湖侧切面补竖肋，文化艺术中心保留中庭和独立玻璃厅，圆融天幕按道路避让支柱。                                                             |
| [北站、西馆与虎丘塔](north.md)                        | 站房按实景保留斜撑，舍弃生成图中的方窗。西馆保留十个独立体块。虎丘塔依七层八角的轮廓收分和倾斜。                                                                                                                       |
| [木渎与吴江四处](south.md)                            | 严家花园保留五进院落，苏州湾飘带按两条轨迹扭转，退思园保留池岸和廊桥，慈云寺塔为六面五级。                                                                                                                             |
| [北寺塔](https://www.openstreetmap.org/way/206076447) | 参照[报恩寺塔](<https://zh.wikipedia.org/zh-cn/报恩寺塔_(苏州市)>)和[Beisi Pagoda](https://en.wikipedia.org/wiki/Beisi_Pagoda)，取约 76 米、九层八角，按红色回廊和浅色拱门补窗棂及檐口。                               |
| [瑞光塔](https://www.openstreetmap.org/way/608471429) | [塔身资料](https://zh.wikipedia.org/zh-cn/瑞光塔)与[复原总高记录](https://baike.baidu.com/item/瑞光塔/3470679)的口径不同。保留约 42.4 米塔身，带塔刹按 53 米建模，七级八面。下部模拟砖砌洞券，上部逐层调整门窗和木构。 |

建筑和景观均为外观复原。立面控制值含照片估读，室内、地下、在建项目和实时交通没有逐项建模。两座塔只供外部观看。

## 在工作站复算

从 `services/world-suzhou` 运行以下 Bash 命令，使用 Bun 1.4.2、Python 3.13、Blender 4.5.18 LTS 和本机 Chrome。`BLENDER` 指向 Blender 可执行文件。所有中间文件写入一个新的临时工作目录。日常开发直接使用已核对的数据，无需下载整省数据或运行 Blender。

```bash
set -euo pipefail
: "${BLENDER:?Set BLENDER to the local Blender executable}"
bun install --frozen-lockfile
WORK="$(mktemp -d)"
echo "$WORK"
R="$PWD/source-code/sculta/region"
D="$WORK/astra"
PBF="$WORK/jiangsu.osm.pbf"
python3.13 -m venv "$WORK/venv"
PY="$WORK/venv/bin/python"
"$PY" -m pip install osmium==4.4.0 shapely==2.2.0 numpy==2.5.5 pyproj==3.8.0 pillow==13.0.0
git clone https://github.com/KyrieAI-Lab/city-sandbox-astra.git "$WORK/upstream"
git -C "$WORK/upstream" checkout --detach 56ddeb5357e42bec987b14a0d05d30a372f8accc
ASTRA="$WORK/upstream/scripts"
curl -fL https://download.geofabrik.de/asia/china/jiangsu/jiangsu-261221.osm.pbf -o "$PBF"
echo "56e4b61ba46e1facd3f54b58143607c86df6cd3a4dcfbd1fb0c8e477532dede1  $PBF" | shasum -a 256 -c -
mkdir "$WORK/hgt"
for cell in N30E119 N31E119 N30E120 N31E120
do
  curl -fL "https://s3.amazonaws.com/elevation-tiles-prod/skadi/${cell:0:3}/$cell.hgt.gz" -o "$WORK/hgt/$cell.hgt.gz"
done
nice -n 16 "$PY" -B "$R/extract.py" "$PBF" "$WORK"
nice -n 16 "$PY" -B "$R/astra_inputs.py" "$WORK" "$D" --city suzhou
nice -n 16 "$PY" "$ASTRA/context_audit.py" "$D/blocks.geojson" "$D/review.json" \
  --zones "$D/zones.geojson" --special '火车站|车站|码头|博物馆|宝塔|大桥|祠|北站|东方之门|古镇|园林|景区'
bun "$R/anchors.ts" "$D"
"$PY" -B "$R/gate_survey.py" "$PBF" "$D/blocks.geojson"
"$PY" -B "$R/gate_camera.py"
"$PY" -B "$R/gate_guide.py" "$WORK/orient-guide.png"
"$PY" -B "$R/astra_review.py" "$D" "$D/anchors.json"
"$PY" "$ASTRA/prepare_blocks.py" "$D/reviewed-v2.geojson" "$D/blocks.json" --local-m
```

四个压缩高程文件的 SHA-256 在 `relief.py` 中逐一校验。地理快照可能随上游保留期下线，允许使用校验一致的本地归档。若地图版本改变，应重新核对关系、控制点、估算规则与地标替换清单。

```bash
nice -n 17 "$BLENDER" -b --factory-startup --disable-autoexec -t 2 --python-exit-code 1 \
  -P "$ASTRA/build_blocks.py" -- "$D/blocks.json" "$D/suzhou-whitebox.blend" --reserve "$D/reserve.json"
check_suzhou_scene() {
  nice -n 17 "$BLENDER" -b --factory-startup --disable-autoexec "$1" -t 2 --python-exit-code 1 \
    -P "$ASTRA/scene_audit.py" -- --out "$2"
}
check_suzhou_scene "$D/suzhou-whitebox.blend" "$D/whitebox-audit.json"
nice -n 17 "$BLENDER" -b --factory-startup --disable-autoexec "$D/suzhou-whitebox.blend" \
  -t 2 --python-exit-code 1 -P "$R/astra_readback.py" -- "$D"
nice -n 16 bun "$R/whitebox.ts" "$D" "$WORK/sculta"
nice -n 16 "$PY" -B "$R/pack.py" "$WORK" --prepared "$WORK/sculta/city.json" --dest "$WORK/survey"
for name in blocks.suz overview.suz coverage.json
do
  cmp "data/survey/region/$name" "$WORK/survey/$name"
done
bun "$R/components.ts" "$WORK/kits"
bun "$R/orient.ts" "$WORK/gate"
bun test source-code/sculta/tests/landmark-parts.test.ts source-code/frontend-web-ux/tests/{east,gate-views,north,south,region}.test.ts
nice -n 16 bun "$R/plates.ts" "$WORK/white-plates" --whitebox
nice -n 16 bun "$R/plates.ts" "$WORK/plates"
N="$WORK/native"
nice -n 17 bun "$R/native.ts" "$N"
nice -n 17 "$BLENDER" -b --factory-startup --disable-autoexec "$D/suzhou-whitebox.blend" \
  -t 2 --python-exit-code 1 -P "$R/assemble.py" -- "$N" "$N/suzhou.blend"
check_suzhou_scene "$N/suzhou.blend" "$N/assembly-audit.json"
nice -n 17 "$BLENDER" -b --factory-startup --disable-autoexec "$N/suzhou.blend" \
  -t 2 --python-exit-code 1 -P "$R/proof.py" -- "$WORK/check" east west south plan
nice -n 17 "$BLENDER" -b --factory-startup --disable-autoexec "$N/suzhou.blend" \
  -t 2 --python-exit-code 1 -P "$R/proof.py" -- "$WORK/check-photo" lake-photo mall-photo
cmp "$WORK/check/gate.json" "$WORK/check-photo/gate.json"
```

`blocks.suz` 按 Morton 顺序记录 1,200 个边长 2,048 米的网格。每条记录先写小端的 16 位编号和 32 位字节数。道路和水体在网格边界裁切，桥面保留原跨度上的距离。建筑由质心所在格持有，坐标通常按 0.25 米量化。可能损坏庭院拓扑的多边形改用毫米。`overview.suz` 存低精度二维地图。构建根据视距和位置产生带内容哈希的分片，在客户端按需读取，原始地图文件与工程均不进入网页。

工程共有 21 台相机。查看 `$WORK/check/gate.json`、四张正交图和 `$WORK/check-photo` 下的两张航拍机位渲染图，可核对重开后的几何。门洞宽度按 55、90、150、200 和 220 米五个高度从两个方向取样。[东方之门校核方法](east.md)区分了尖杆、玻璃屋顶、主拱、连廊和左右不对称的前景。`plates.json` 列出各视图顺序、比例和三角面数。东方之门南向视图仅保留轴线两侧 98 米范围，避免旁边独立塔楼遮挡。其他地标采用正面、侧面和俯视。游戏中的画面为实时透视或鸟瞰，光照与离线检查图不同。
