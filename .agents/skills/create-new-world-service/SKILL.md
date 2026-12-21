---
name: create-new-world-service
description: Create a playable world-* service in this repository or diagnose slow startup, mobile stalls, unrealistic terrain, movement or save traffic in an existing Three.js world. 适用于新建漫游服务和优化已有游戏。
---

# 从一条能玩的路线开始

从仓库根目录读 `AGENTS.md`，看 `git status -sb` 和 `bun run build:plan`。确定本次服务、玩家动作、可观察的问题和交付范围。优先复用该服务 `not-code/` 下的证据与测试。已有服务按下表选一页。只查性能时，从根目录运行 `bun .agents/skills/create-new-world-service/scripts/bench.ts world-xmu all 3` 测本地构建。明确要测公网才把 `all` 换成 `live`。

| 玩家想要什么 | 先做什么 | 怎么知道有效 |
| --- | --- | --- |
| [创建独立世界](references/service.md) | 用自己的坐标和素材打通入口 → 地标 → 返回 | 两个服务能同时运行，存档互不覆盖 |
| [两秒内能玩，移动端流畅](references/performance.md) | 测冷启动、按键、首段行驶，再拆最大瓶颈 | 真能移动，后续模型可到达，帧时间稳定 |
| [减少服务器负担](references/performance.md) | 查请求发起者、保存频率和静态压缩 | 常规游戏零 `/api/save`，重开恢复，Bun 只处理 API |
| [实景可信，路走得通](references/scene.md) | 先对照照片和剖面，再同改模型、支撑、碰撞 | 同机位对照，双向实走，空中降落后能继续走 |
| [按场景交付](references/service.md) | 工作站构建，检查目标和回退版本 | 区分本地通过、GitHub 提交、线上实玩和统计入库 |

思明是可运行的范例。新地点沿用方法，独立核实地名、比例、路线、车型和美术。首次安装见 [setup-project](../../../services/world-xmu/.agents/skills/setup-project/SKILL.md)，翔安另有[校区交接](../../../services/world-xmu/.agents/skills/handoff-world-xmu-xiangan/SKILL.md)。

逐个复现问题，记录每项改动的效果。保存一行交接记录 `提交与场景 | 设备和网络 | 动作 | 前后数据 | 证据路径 | 尚未验证项和下一步`。只重测改动和共享依赖影响的部分。发布前在工作站运行 `bun run build:dev`，Azure VM 上不检出源码、不安装依赖、不构建或压缩。发布按当前授权执行。

## Evolution Contract

任务结果留在本地目标记录。改进设想与已验证经验分开。仅在后续实测证明有效或确认稳定的安全、运维约束后更新技能，在[维护记录](references/evolution-log.md)写下原因、改动、证据、适用范围和回退条件。重新验证后再依赖新指导。技能不扩大授权。
