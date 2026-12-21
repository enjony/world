# 城市沙盘 · City Sandbox Astra

用一句话指定地点，交给 AI 规划航线、核对地理资料，再用 Blender 制作可编辑的城市沙盘和穿越机影片。

> **必须使用 GPT-6.3Astra。** 请在使用端手动选择模型。此要求仅作提示，Skill 不检测或切换模型，也不会阻止执行。

这是独立发布的 `city-sandbox-astra`，版本 **1.3.0**。安装本仓库即可使用，无需安装其他城市沙盘 Skill，也无需选择分支。原有的 `$city-sandbox-astra` 指令仍然可用。

## 一句话安装

把这句话发给能操作项目文件的 AI。

```text
帮我把 https://github.com/Kyrie11123/city-sandbox-astra 这个 Skill 装到当前项目，装好后给我一个可以直接复制的上海陆家嘴示例。
```

## 装好后，试试上海陆家嘴

```text
用 $city-sandbox-astra 帮我做一条上海陆家嘴的白天穿越机视频，15 秒，2K 30 帧。地标和路线你来选，开场就冲进楼群，地标出场时配上专属图标和艺术字名称，最后停在最震撼的全景。
```

想拍别的地方，把「上海陆家嘴」换成「深圳大学城」或「广州珠江新城」即可。只想做模型，可以直接说「用 $city-sandbox-astra 制作深圳大学城的高精度沙盘，交付可编辑的 Blender 工程，先不拍视频。」

已从旧版安装过同名 Skill 的用户只需更新原目录。请先保留自己的修改，避免安装两份同名 Skill。

<details>
<summary>手动安装、Git 命令和检查方法</summary>

[下载独立版 ZIP](https://github.com/Kyrie11123/city-sandbox-astra/archive/refs/heads/main.zip)，解压后将包含 `SKILL.md` 的文件夹改名为 `city-sandbox-astra`，放到当前项目的 `.agents/skills/` 下。也可以直接在项目根目录执行以下命令。

```sh
git clone --depth 1 https://github.com/Kyrie11123/city-sandbox-astra.git .agents/skills/city-sandbox-astra
```

安装成功后应能直接打开 `.agents/skills/city-sandbox-astra/SKILL.md`。核对 `agents/openai.yaml`、`references/` 和 `scripts/` 是否齐全。负责安装的 AI 请按[首次使用说明](SKILL.md#安装后和第一次使用)展示模型提示、上海示例和换地名的方法。手动安装后如未自动显示示例，可在项目中重新打开会话，输入 `$city-sandbox-astra`。查看示例不会启动渲染。

</details>

<details>
<summary>想自己指定航线时，可参考上海详细版</summary>

```text
请使用 $city-sandbox-astra，以全域高精度模式重建上海陆家嘴核心区约 1 平方公里，交付可编辑的 Blender 工程和 15 秒白天穿越机视频。原生 2560×1440、30 帧每秒，连续飞行，不插帧。

从江面入场，掠过东方明珠，俯冲到明珠环和世纪大道，再沿金茂大厦、环球金融中心与上海中心爬升。比选收尾机位，最后一秒放缓，让四座地标和黄浦江尽量同时可读。地标出场时用对应建筑轮廓做图标，配合清晰的艺术字名称，留出冠部、开口和视线。

先核查地图、楼高与实景，单独确认公园设施、篷顶、历史建筑和桥面。地标逐栋建模，普通楼依据用途和面宽做入口、转角、窗格及楼顶设备，树木区分树形和枝叶层次。检查航线外的背面与街面。只用有权使用的资料，保留推定记录，不生成贴图。

先用交付分辨率试拍最难的连续段，自行修正行人滑步、车船运动、树冠或桥面闪烁、遮挡与文字冲突，再完成全片。保留逐帧续渲清单，分别报告技术检查、画面判断和仍未验证的地方。默认本机执行。
```

</details>

## 需要什么环境

仓库包含制作流程、5 篇专题指南和 7 个辅助脚本。各城市的地图、照片、三维工程、音乐和成片需要按项目另行准备。

- 能读写项目文件、运行脚本和调用 Blender 的 Agent。可直接用 Blender 后台模式，已配置 Blender MCP 时也能操作当前场景。
- 白模工具使用外部 Python，准备 Shapely 2.1+ 和 GEOS 3.10+。PNG 完整性检查用 Pillow。带 `bpy` 的脚本使用 Blender 内置 Python。具体命令与文件格式见下表。
- 出片建议准备 FFmpeg 和 FFprobe。高分辨率序列需预留磁盘空间。先以本机试渲计时估算，不预设云端权限、显卡型号和渲染速度。

## 工作顺序

| 环节 | 该看什么 | 工具与说明 |
| --- | --- | --- |
| 地理与用途 | 轮廓和地坪是否对齐，篷顶是否被当成高楼 | [地理准备](references/geodata.md) · [用途筛查](scripts/context_audit.py) |
| 白模 | 高度来源、内院、部件和重复体量 | [整理](scripts/prepare_blocks.py) · [构建](scripts/build_blocks.py) |
| 深化 | 地标、周边楼群、绿化与桥路是否在多个角度成立 | [建模准则](references/modeling.md) · [镜头检查](scripts/shot_budget.py) |
| 动态 | 人有没有迈步、船有没有向前航行、动作跟环境能否对上 | [首版试拍](references/first-pass.md) · [动作核查](scripts/motion_audit.py) |
| 交付 | 工程能否重开、无损帧能否续渲、压缩后是否稳定 | [出片与续渲](references/film.md) · [工程检查](scripts/scene_audit.py) · [逐帧核验](scripts/frame_audit.py) |

[Skill 入口](SKILL.md) · [跨城市复用经验](references/nanshan.md) · [MIT 许可](LICENSE)

本项目沿用[原始公开版本](https://github.com/Kyrie11123/city-sandbox/tree/c50071eceab1b66a535d50060540f9d92f5c7515)的 MIT 许可。外部数据、建筑实景、字体、音乐等应分别核对使用许可和署名要求。
