# 沙盘专题与桌面验证

2026 年 12 月 21 日在桌面 Chrome 上验证。实景索引包含 49 处、237 个对照机位。左上角的「专题定位」下拉菜单另设九个正交机位，选择后自动载入彩色沙盘并恢复山体。拖动视角后可按「复位机位」。

![专题定位九个桌面视角](topics.jpg)

| 机位原图 | 项目内直达路径 | 水平视宽 |
| --- | --- | --- |
| [海韵园东侧主门](e2e/campus-topics.e2e.ts-专题定位独立于实景索引，复位可恢复视角和山体/haiyun-gate.png) | `/campus.html?mode=sandbox&topic=haiyun-gate` | 120 米 |
| [法学院东北翼](e2e/campus-topics.e2e.ts-专题定位独立于实景索引，复位可恢复视角和山体/law-ne.png) | `/campus.html?mode=sandbox&topic=law-ne` | 125 米 |
| [法学院与艺术学院周边](e2e/campus-topics.e2e.ts-专题定位独立于实景索引，复位可恢复视角和山体/east-neighbors.png) | `/campus.html?mode=sandbox&topic=east-neighbors` | 620 米 |
| [艺术学院临海侧与东区门](e2e/campus-topics.e2e.ts-专题定位独立于实景索引，复位可恢复视角和山体/arts-passage.png) | `/campus.html?mode=sandbox&topic=arts-passage` | 150 米 |
| [厦门软件园一期](e2e/campus-topics.e2e.ts-专题定位独立于实景索引，复位可恢复视角和山体/software-park.png) | `/campus.html?mode=sandbox&topic=software-park` | 320 米 |
| [大南校门公交场站](e2e/campus-topics.e2e.ts-专题定位独立于实景索引，复位可恢复视角和山体/danan-bus.png) | `/campus.html?mode=sandbox&topic=danan-bus` | 102 米 |
| [上弦场 · 看台阶梯](e2e/campus-topics.e2e.ts-专题定位独立于实景索引，复位可恢复视角和山体/shangxian-steps.png) | `/campus.html?mode=sandbox&topic=shangxian-steps` | 115 米 |
| [建筑与土木工程学院 · 曾呈奎楼](e2e/campus-topics.e2e.ts-专题定位独立于实景索引，复位可恢复视角和山体/zeng-chengkui.png) | `/campus.html?mode=sandbox&topic=zeng-chengkui` | 145 米 |
| [思源谷 · 水上训练基地](e2e/campus-topics.e2e.ts-专题定位独立于实景索引，复位可恢复视角和山体/watersports.png) | `/campus.html?mode=sandbox&topic=watersports` | 65 米 |

## 水上训练基地的两个入口

- [实景索引中的第 4 个机位](sandbox/0047.png)连接[实拍对照的游戏近景](e2e/campus-topics.e2e.ts-专题定位独立于实景索引，复位可恢复视角和山体/watersports-paired.png)。全组 5 个机位，默认从浮桥看龙舟。
- 专题卡片的「游戏取景」连接[独立游戏机位](e2e/campus-topics.e2e.ts-专题定位独立于实景索引，复位可恢复视角和山体/watersports-game.png)。全组 4 个机位，默认俯瞰船队和码头。

## 校门、围墙和周边楼群

- 东区门旁的[穿楼通道](e2e/campus-topics.e2e.ts-东区临海专题可独立切换围墙图层，并直达穿楼通道/art-game.png)、[大南校门公交场站](e2e/campus-topics.e2e.ts-专题定位独立于实景索引，复位可恢复视角和山体/danan-bus-game.png)和[厦门软件园一期](e2e/campus-topics.e2e.ts-专题定位独立于实景索引，复位可恢复视角和山体/software-park-game.png)均从专题卡片打开对应的游戏机位。另见[海韵园新增周边楼体](../../../data/survey/haiyun-neighbors/README.md)。
- 沙盘上的围墙默认显示。保持视角不变，截取[开启](e2e/campus-topics.e2e.ts-东区临海专题可独立切换围墙图层，并直达穿楼通道/perimeter-on.png)、[隐藏](e2e/campus-topics.e2e.ts-东区临海专题可独立切换围墙图层，并直达穿楼通道/perimeter-off.png)与[重新开启](e2e/campus-topics.e2e.ts-东区临海专题可独立切换围墙图层，并直达穿楼通道/perimeter-restored.png)三幅局部画面。重新开启时的画面与首次截图完全一致。切换至白模后隐藏围墙按钮。
- [校门索引与步行记录](../gates-check/README.md)包括各入口的正面、侧向、俯瞰与步行起点。
- 上弦场 [52 棵看台棕榈](crowns.json)的树冠与树干逐一对齐。[剖开山体](stand-section.png)后树冠仍然保留，[关闭植被](stand-bare.png)后消失，[重新开启](stand-restore.png)后恢复。

## 验证范围

- [桌面端到端测试](e2e.log)共 10 项通过，包括全部实景与游戏方向匹配、楼群选择、机位复位、白模切换、山体恢复和两个水上训练基地入口。
- [彩色沙盘](sandbox/preview.jpg)有 [52 张通过核验](sandbox/audit.json)，其中 49 张对应逐处实景，另有全校、湖区及海韵园鸟瞰。另行保存的[白模与建筑巡查](campus/preview.jpg)有 [21 张通过核验](campus/audit.json)。两个批次均为 1440 × 900 像素。
- [专题机位与图像测量值](topics.json)记录视向、视宽、截图摘要与局部对比度。水上训练基地中央区域的 8 × 8 像素块亮度标准差中位数为 1.89。缩小至船队与码头后为 7.12，供辨别空画面时复查。
- [模型摘要](models.sha256)对应本轮核验。照片和卫星图用于估算建筑方位，见[海韵园正门核查](../../../data/survey/haiyun-gate/threeview/README.md)和[两院补建前的楼体记录](../east-neighbors/README.md)。实拍、卫星图与沙盘的比例存在差异，截图核验只覆盖画面完整性及构图。上弦场的[人物步行测试](../shangxian-walk/README.md)单独核验了两翼梯和中央分流梯的可达性。
