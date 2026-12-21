# 厦门大学实景对照图册

[打开离线图册](index.html) · [逐机位验收表](review.csv) · [照片来源表](sources.csv) · [游戏建筑工程](../models/README.md) · [校园沙盘](../models/SANDBOX.md)

**2026 年 12 月 21 日的游戏画面复核覆盖 49 处场景、237 对实拍与游戏截图，每处 3 至 16 个机位。237 对均已逐图审查，尚未达到对应的写实目标。**

| 审查范围                       | 目标 | 已审对数 | 通过 | 未通过 |
| ------------------------------ | ---: | -------: | ---: | -----: |
| 鲁迅广场、陈嘉庚铜像，各 16 对 |  99% |       32 |    0 |     32 |
| 其余 47 处                     |  90% |      205 |    0 |    205 |

目标百分比是项目的写实要求。审查按画面中的具体差异给出通过或未通过，未计算每张图片的还原率。结果只适用于表内这批游戏截图。沙盘截图、Blender 正交投影、即梦 AI 生成参考图和额外的雕像面部特写均不计入图册。

## 查看和定位

保留整个 `real-world` 目录，用 Chrome 打开 [index.html](index.html)。图册从 [reviews.js](reviews.js) 和本地图片读取记录，查看来源网页时才需要联网。macOS 用户也可从仓库根目录执行以下命令。

```sh
open -a "Google Chrome" real-world/index.html
```

- 在「场景总览」搜索场景或筛选结果。进入场景后点选机位，或按左右方向键切换。按 S 在并排对照与滑动对照之间切换，按 Esc 退出放大。
- [实拍目录](web_images/) 有 55 处、269 张照片。[游戏截图目录](game_images/) 有 49 处、237 张截图。按场景目录和两位编号配对。例如 [王清明游泳馆 02](index.html#pool-2) 对应 `web_images/王清明游泳馆/02.webp` 和 `game_images/王清明游泳馆/02.jpg`。
- 图册地址中的 `key` 是稳定索引，尾数不一定等于场景内序号。查找对应游戏机位时，以 [sources.json](sources.json) 的 `scene` 和文件编号为准。游戏运行后可使用 `/?place=海韵学生住宿楼群&angle=4` 直接取景。

## 本轮新增取景

[大南校门公交场站](index.html#danan-bus-1)可核对黄车、站牌、蓝车正侧面与沿街绿车。黄车前门朝候车岛，画面右后方是大南校门。站牌采用较早的照片，车辆组合来自不同时期。可另看[厦大南门](index.html#south-gate-1)、[东区校门](index.html#east-gate-1)、[海韵北区住宅门](index.html#north-gate-1)、[厦门软件园一期](index.html#software-park-1)和[艺术学院临海斜面](index.html#arts-seaside-6)。

[补充实拍](sandbox-sources.json)有 32 张，包含曾呈奎楼、博士后公寓、艺术学院、水库两岸与部分门面等。大学路校门、海韵学生公寓西门和主入口、五老峰后门的独立目录目前各只有一张。海滨校门缺可靠正面照片。未配对的照片不计入 237 组，也不计作相似度通过。

## 画面差异示例

| 机位                                       | 复核记录                                                                             |
| ------------------------------------------ | ------------------------------------------------------------------------------------ |
| [大南校门 01](index.html#west-1)           | 三拱与题字位置接近。游戏两侧拱洞较窄，门前缺少实拍中的帐篷、人群和车辆。             |
| [凌云隧道 02](index.html#east-24)          | 游戏中拱顶折角明显，左侧缺少抬高的人行道和瓷砖墙面，也看不到实拍中的明亮出口。       |
| [海韵学生住宿楼群 04](index.html#haiyun-8) | 重调机位后能看见走廊远端，门列与开口朝向吻合。栏板颜色、顶部管线和楼外植被仍有差异。 |
| [鲁迅广场 03](index.html#core-48)          | 游戏取景更靠近手臂，倚石大半被裁去，树冠间也缺少实拍中的斜向光束。                   |
| [陈嘉庚铜像 08](index.html#tan-4)          | 游戏帽沿偏宽，持杖手和双腿的明暗区分较弱，肩后屋脊的起翘与瓦饰较简化。               |
| [王清明游泳馆 03](index.html#pool-3)       | 夜景中膜顶偏暗，球场和周围楼群的照明不足，背景山坡与实拍天际线不同。                 |

## 图像来源和使用限制

[来源清单](sources.json) 记录 189 个不同的来源页面地址。237 张配对照片中，42 张的来源页位于厦门大学域名下，其他来源包括 Wikimedia Commons、设计机构、媒体和个人游记。每条记录保存来源网页、图片地址、作者或发布平台、本地路径、日期、授权说明和照片 SHA-256。空日期表示未查到可靠日期，发布日期不能直接作为拍摄时间。[海滨餐厅 02](index.html#haibin-2) 使用搜索索引留存的带水印图，清单同时保留原站链接。

9 张照片记录了开放许可，其中 CC BY 2.0 有 3 张，CC BY-SA 3.0 有 1 张，CC BY-SA 4.0 有 5 张。再使用前应逐张核对署名、版本及共享方式等条件。其余 228 张的再发布或商用授权尚未核实，仅作为本地比对资料。壁画、雕塑等作品可能另有权利归属。拍摄脚本将场景、机位、光照与画幅传入游戏，实拍图留在本地。

以下资料独立于本次验收。

- [旧图索引](previous.json) 保留 37 条早期路径。当前目录没有这些路径指向的 `previous_images` 文件。
- [铜像史料](historical.json) 有 2 张，包含 1983 年建造中的铜像。[备选图](alternate.json) 有 6 张，[待核名图](unverified.json) 有 1 张。它们分别存放在 `historical_images`、`alternate_images` 和 `unverified_images`。
- [本轮其他资料](survey-sources.json)共 11 份，含航片、区位与路线图、同一画面的大图、旧门架、施工记录和课堂动图，按场景存入 maps 或 alternate_images。
- [地图目录](maps/) 保存校区示意图和游戏场景规划图，供核对布局。

## 游戏版本与复核方法

图册保留多轮拍摄的 [world-xmu 0.1.0](../package.json) 桌面高画质画面。前一轮检查或更新了 91 个机位。水上训练基地移到[北侧凹槽口](../data/survey/watersports/location.md)后，已同步复拍[思源谷的 5 个机位](index.html#watersports-1)，拍摄时已加载全部 217,405 个建筑构件实例。其他画面沿用各自拍摄时的模型，重现时应核对以下文件及每张截图的散列。

| 对照输入                                                                                 | SHA-256                                                            |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| [游戏建筑模型 siming.glb](../source-code/frontend-web-ux/public/assets/siming.glb)       | `fa1a387548590d14babd5893737ce5139f3dea7ebbd319cadceca9a22f97340a` |
| [水上训练设施 watersports.glb](../source-code/frontend-web-ux/public/assets/watersports.glb) | `7ad7bde6ae1ae3d91ae4a1fb2a8c9860d787e70f0d0e0f0ccf1a3b0fd1d37439` |
| [复拍后的游戏机位表](../source-code/frontend-web-ux/src/pages/home/reference-views.json) | `8a48dce1290f4d55728d531f2c931d3a105242d1e6cc382b5ec113d32c182243` |

1. 根据照片中的建筑轮廓、透视、构图和光照估计机位。`camera` 依次记录相机 XYZ、目标 XYZ、垂直视角（度）和光照编号。坐标单位为米，三轴朝东、上、南。光照 0、1、2、3 依次为晴天、日落、夜景、阴天。
2. [capture.mjs](capture.mjs) 在 Chrome 中等待游戏、建筑材质和雕像就绪，通过游戏摄影界面选择相同场景和机位，隐藏界面后按实拍宽高比截图。季节、天气、行人和器材等条件无法完全重现。
3. 对照构图、建筑细部、道路、植被、材质、光影和活动人群。每条 [visual-review.json](visual-review.json) 记录包含可核对的观察、结论及对应游戏截图的 SHA-256。更换画面需要重新审查。
4. [review.py](review.py) 核对文件集合、场景、散列和机位，宽高比相对误差须小于 0.5%。脚本校正实拍 EXIF 方向，以实拍长边不超过 512 像素确定共同尺寸，经 Lanczos 重采样后计算 RGB 结构相似性指数（SSIM）。本批范围为 0.04621 至 0.56742，中位数为 0.21554。该指标对构图偏移和曝光敏感，只用于辅助查找差异。

## 校验、重拍与重新审查

以下命令从仓库根目录执行。只需核对现有记录并重新生成 `review.csv`、`reviews.js` 时，使用 Python 3 环境，不开启 `-O` 优化。

```sh
python3 -m venv .venv-review
.venv-review/bin/python -m pip install Pillow numpy scikit-image
.venv-review/bin/python real-world/review.py
```

**重拍会覆盖选中的游戏截图。** 先备份要保留的画面和记录。修改模型后先按[建筑工程说明](../models/README.md)导出。修改机位后同步更新游戏机位表、`sources.json` 和 `sources.csv`。使用 Bun、Node.js 与 Google Chrome 构建游戏后，可按机位键或场景名的正则表达式重拍。

```sh
bun install --frozen-lockfile
bun run build
node real-world/capture.mjs '^pool-3$'
```

省略筛选参数会重拍全部机位。脚本使用临时存档目录，默认本机端口 5357，目标长边 1440 像素。可通过 `CAPTURE_PORT` 和 `SHOT_SIZE` 调整。

需要重新组织整批审查时，选择尚不存在的输出目录运行 [recheck.py](recheck.py)。第一步生成并排图、场景索引和空白记录，不会修改现有图册。

```sh
.venv-review/bin/python real-world/recheck.py prepare --out artifacts/rebuild/review-next
```

逐对查看 `pairs/` 或 `sheets/`，在该批次 `notes/` 中按机位填写 `result`（通过或未通过）和 `note`（具体观察）。确认待审数为零后，执行 `publish` 更新本地的 `visual-review.json`、`review.csv` 和 `reviews.js`。脚本会拒绝缺失的观察、变化的输入和沿用旧图说明的新截图。

```sh
.venv-review/bin/python real-world/recheck.py status --out artifacts/rebuild/review-next
.venv-review/bin/python real-world/recheck.py publish --out artifacts/rebuild/review-next
```
