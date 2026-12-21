# World XMU 项目技能

在 `world` 或 `services/world-xmu` 目录打开 Codex。首次参与开发时，输入 [`$setup-project`](skills/setup-project/SKILL.md) 即可从仓库根目录安装依赖、验证构建并启动本地游戏。此技能仅在显式调用时运行，无需 Azure 权限。

新建漫游服务或改进现有游戏时，显式调用 [`$create-new-world-service`](../../../.agents/skills/create-new-world-service/SKILL.md)。按碰到的问题选择冷启动与帧耗时实测、实景与通行验证或独立发布流程。

开发厦大翔安校区时，显式调用 [`$handoff-world-xmu-xiangan`](skills/handoff-world-xmu-xiangan/SKILL.md)。按交接步骤核对翔安实景、验证 Blender 到 Three.js 的模型流程，再实现和验收独立服务。

下方 18 个图形和测试技能可以按任务描述自动选用，也可以用 `$技能名` 指定。它们的示例命令从 `services/world-xmu` 运行。启用技能不等于运行脚本、上传图片或发布游戏。

## 来源与版本

以下链接固定到下载时校验过的 GitHub 提交。各技能目录保留许可证和适用的署名文件。[图形示例的第三方声明](THIRD_PARTY_NOTICES.md)涵盖上游完整示例集。

| 上游仓库与提交 | 本地技能 |
| --- | --- |
| [img2threejs/img2threejs · 959fb8ee7](https://github.com/img2threejs/img2threejs/tree/959fb8ee7efb1d6a3fa29c670866517c60c0814f) | [img2threejs](skills/img2threejs/SKILL.md) |
| [gamedev-skills/awesome-gamedev-agent-skills · 2edd54a2a](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/2edd54a2af7234030770e862b155057df79988be) | [web-game-playtest](skills/web-game-playtest/SKILL.md) |
| [MengTo/Skills · b94a46da9](https://github.com/MengTo/Skills/tree/b94a46da91b50358f961db38ad27c37ac10beb69) | [3d-kasumidera-ultra-realism](skills/3d-kasumidera-ultra-realism/SKILL.md)、[3d-high-resolution-textures](skills/3d-high-resolution-textures/SKILL.md)、[3d-ultra-realistic-water](skills/3d-ultra-realistic-water/SKILL.md) |
| [CloudAI-X/threejs-skills · 0e181866f](https://github.com/CloudAI-X/threejs-skills/tree/0e181866f095b5f06d005133876e926515390d95) | [threejs-animation](skills/threejs-animation/SKILL.md)、[threejs-performance](skills/threejs-performance/SKILL.md)、[threejs-asset-pipeline](skills/threejs-asset-pipeline/SKILL.md) |
| [majidmanzarpour/threejs-game-skills · def2d5b25](https://github.com/majidmanzarpour/threejs-game-skills/tree/def2d5b2525bde4cfc1a4f4be33049f7a09c60c9) | [threejs-aaa-graphics-builder](skills/threejs-aaa-graphics-builder/SKILL.md)、[threejs-game-director](skills/threejs-game-director/SKILL.md)、[threejs-gameplay-systems](skills/threejs-gameplay-systems/SKILL.md) |
| [scottstts/Threejs-Awesome-Graphics-Agent-Skills · 9384ecd30](https://github.com/scottstts/Threejs-Awesome-Graphics-Agent-Skills/tree/9384ecd3073733427b21748eb07d10b288142392) | [threejs-reference-reading](skills/threejs-reference-reading/SKILL.md)、[threejs-procedural-architecture](skills/threejs-procedural-architecture/SKILL.md)、[threejs-procedural-vegetation](skills/threejs-procedural-vegetation/SKILL.md)、[threejs-terrain-and-landscapes](skills/threejs-terrain-and-landscapes/SKILL.md)、[threejs-water-optics](skills/threejs-water-optics/SKILL.md)、[threejs-visual-validation](skills/threejs-visual-validation/SKILL.md) |
| [KyrieAI-Lab/city-sandbox-astra · 56ddeb5](https://github.com/KyrieAI-Lab/city-sandbox-astra/tree/56ddeb5357e42bec987b14a0d05d30a372f8accc) | [city-sandbox-astra](skills/city-sandbox-astra/SKILL.md) · 1.3.0，保留 MIT 原件 |

## 适配说明

- 城市沙盘技能用于 Blender 建模与地理、镜头、场景和动作核验。网页交互和游玩验证仍用 Three.js 与 Playwright。

- 未收录的上游同级技能仅作扩展参考。保留游戏现有的 Bun、Vite、Three.js r187 和 WebGL 2 环境。r184、r186 或 WebGPU 示例需要先核对 API。技能资源独立于网页构建和运行时。
- 游戏总控使用项目内的技能表和测试命令。画质与玩法说明按本地资产、现有项目结构调整，省略了检查本机密钥的脚本和远程资产恢复流程。
- `img2threejs` 保留可编辑的单图程序化建模流程，使用 Python 3.10+ 和 Node.js 18+。未安装跨项目安装器、外部模型服务或可选领域插件。单张照片无法证实背面结构或真实尺寸。
- 浏览器回放复用项目的 Playwright 依赖。视觉对比工具使用项目内独立的 Python 环境。两者都不增加网页下载量。

## 在新机器上准备画面对比工具

在服务目录使用 Python 3.13 创建独立环境。

```sh
python3 -m venv .agents/.venv
.agents/.venv/bin/python -m pip install -r .agents/requirements.txt
.agents/.venv/bin/python .agents/skills/threejs-visual-validation/scripts/measure.py --self-test
```

## 回放校园路线

[回放用例](campus-playtest.json)会从校门上车、传送至情人谷、下车，再以步行模式传送回大南校门。它在新浏览器环境中检查地名并保存三张截图。用 Node.js 22 或更新版本运行。以下示例使用默认的本地开发端口和桌面高画质。在第一个终端运行已安装依赖的项目，在第二个终端执行回放。临时数据库可避免写入个人存档。

```sh
WORLD_XMU_DATA_DIRECTORY="$(mktemp -d)" bun run dev
```

```sh
node .agents/skills/web-game-playtest/scripts/playtest.mjs \
  'http://127.0.0.1:5298/?quality=high' --channel chrome \
  --plan .agents/campus-playtest.json --out "$(mktemp -d)/campus"
```

将 `chrome` 换成 `msedge` 即可在 Edge 回放。画面对比时将相同机位的两张图片传给 `measure.py`，使用 `--grid 4x3` 查看分区数据。画面指标只能帮助定位差异，建筑比例和地形仍需对照实景检查。
