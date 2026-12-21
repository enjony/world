---
name: handoff-world-xmu-xiangan
description: Build or resume world-xmu-xiangan, the Xiamen University Xiang’an campus (厦门大学翔安校区) experience in leikunx/world. Use for the handoff from site research and city-sandbox-astra in Blender to a playable Three.js campus, verification and release planning.
---

# 厦大翔安校区漫游开发交接

目标是独立服务 `services/world-xmu-xiangan`。玩家能从有实景依据的校门进入，沿路到达院系和公共建筑，飞到屋顶，切换到校园沙盘核对位置。保留 `services/world-xmu` 的思明地图、入口、存档与部署。

先分清本次委托是调研、建模、实现、验收还是发布。只要交接或方案时，交付可接手的计划和证据缺口。要求开发时按以下顺序推进到可验证的结果。发布代码、上线网站和变更基础设施各按本次授权执行。

## 接手已有工作

在 `git rev-parse --show-toplevel` 给出的仓库根目录读 `AGENTS.md`、`README.md`，查看 `git status --short --branch`、`git log -1` 和 `bun run build:plan`。检查目标目录、已有模型清单、数据版本、已完成路线和未提交改动。保留其他人的工作。首次准备环境用 [`$setup-project`](../setup-project/SKILL.md)，建模另看 [Windows 与 macOS 的 Blender 安装](../setup-project/references/blender.md)。无需私有插件或云账号即可开发。

## 从一段能走通的路线开始

1. **核对翔安现状。** 读[校址、学院与地形调查](references/survey.md)。将南门、主楼群与德旺图书馆、湖岸及一处院系入口作为首批候选，核实现状与可通行路线。先交付有来源编号的底图、场景表、纵横剖面和待核实项。不要移植思明的地点、经纬度原点、水位或航线。
2. **先做 Blender。** 按[白模、总装与导出](references/modeling.md)运行仓库自带的 [city-sandbox-astra](../city-sandbox-astra/SKILL.md)。先用合成庭院检验工具，再处理实景轮廓。用同一组参考视角检查主楼、附近普通楼、道路与水边。保留可编辑工程，重开检查后再接入网页。
3. **做出可玩的路线。** 读[服务接入、玩法和上线](references/service.md)。先连通出生、步行、驾车、降落、存档和沙盘定位，再按同一标准扩展全校。真实遮挡、可穿行空间和碰撞要一起验收。网页交互由 Three.js 实现。
4. **按交付范围验证。** 逐场景比对实景、Blender 和桌面、手机实帧。关联学院、场景、资产与测试。未覆盖的楼背面、未知标高和推定结构要列明。检查思明回归。要上线时只在工作站构建和打包，Azure VM 只接收已验证产物。

## 留给下一位开发者

在目标服务的 `not-code/` 保存范围和时间截面、资料及许可、坐标与高度基准、场景索引、重建命令、资产版本和验收结果。交接时列出当前提交、可运行入口、已经实测的路段、剩余疑点和下一条可复现的检查。区分本地通过、GitHub 已发布、线上版本和统计实际入库。不要把临时截图、私人资料、会话记录或未获转载许可的图片提交到公开仓库。

## Evolution contract

本次执行结果写入本地目标记录，改进建议和已验证经验分开保存。后续运行证明改进有效或确认稳定的安全、运维约束后，再更新技能。记录触发原因、确切变更、证据、适用范围和回退条件，重新验证后才在后续任务中依赖它。技能变更不扩大授权。
