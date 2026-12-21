# 厦门大学建筑立面核对

[清单](landmarks.json) 包含 15 个单体和 58 张实拍索引。每个单体有一条可独立使用的即梦 Seedream 5.5 三视图提示。网页中的 [群贤楼图纸](../../source-code/frontend-web-ux/public/assets/projection-qunxian.webp) 等 15 张图来自 Blender 模型正投影。此处的投影脚本不调用即梦，生成式参考图应与模型投影分开管理。

## 对照实拍

- `id` 是文件名使用的稳定标识。`name` 指本次核对的单体，可能仅是所属楼群的一部分。
- `lots` 对应 [模型清单](../../models/manifest.json) 的 `entries` 键。通过 `mapping` 反查 OSM 编号。独立手工分组的 `osm_id` 为空。OSM 数据来自 [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，使用 ODbL 1.0 许可。
- `photos` 的路径从 [real-world](../../real-world/) 起算。按数组顺序先查看主体，再查屋顶、转角和细节。逐张来源、授权记录、相机与 SHA-256 见 [照片来源表](../../real-world/sources.json)。整理清单及渲染投影均在本机完成，脚本不上传照片。
- `prompt` 逐栋限定正面、右侧、背面及材料。`notes` 的两位数对应同目录照片编号，并标注缺少证据的部分。结合实拍复核窗格节距、楼层对齐和檐口轮廓，侧背面推断需保留来源说明。

海韵园沿街题字山墙对应「海韵教学实验楼 · 2」，OSM 451482426 对应「海韵教学实验楼 · 1」。海韵学生公寓及教工住宅根据项目机位目标选取代表楼，组号仅表示模型序号。法学院仅取旧楼，艺术学院仅取曲墙入口主体。芙蓉隧道选西口，展示洞口后约 6 米处的截面。

## 重做模型正投影

在仓库根目录使用支持 WebP 的 Pillow 和 Blender 4.5 LTS。脚本默认使用 macOS 的冬青黑体简体中文，可通过 `SURVEY_FONT` 指定其他中文字体文件。

```sh
python3 -m venv .venv-survey
.venv-survey/bin/python -m pip install Pillow
export BLENDER="$HOME/Applications/Blender-4.5.18.app/Contents/MacOS/Blender"
.venv-survey/bin/python source-code/blender/projections.py
```

单独刷新时，在命令末尾追加一个或多个标识，如 `qunxian songen`。脚本会更新 [网页索引](../../source-code/frontend-web-ux/public/assets/projections.json) 和对应的 `projection-<id>.webp`。网页坐标按模型分组原点转换，芙蓉隧道使用西口中心。

[投影脚本](../../source-code/blender/projections.py) 只读 [siming.blend](../../models/siming.blend)。它按 `FRONTS` 中的模型朝向和局部范围选构件，读取实例的尺寸、旋转与颜色，在临时场景用一台 Cycles 正交相机同时拍摄三面。图幅为 2400 × 800，同一张图共用比例尺，方位角从正北顺时针量至立面外法线。右侧指站在正面朝建筑看时右手侧的立面。

比例尺反映模型尺寸。分组中未建模的窗洞、被截去的附楼连接处和资料缺失的背墙可能保留素面。照片中的文字、植被及网页运行时反射不参与投影。重建主模型后，先更新模型清单，再核对分组范围和立面朝向后重新渲染。
