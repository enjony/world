# world-xmu

[进入厦大漫游](https://world-xmu.leikunx.com/) · [游戏内反馈](https://world-xmu.leikunx.com/?feedback=1) · [玩家反馈列表](https://world-issues.leikunx.com/) · [打开全景沙盘](https://world-xmu.leikunx.com/campus.html?mode=sandbox) · [返回 World](../../README.md)

在情人谷，可以[从水上训练基地的浮桥出发](https://world-xmu.leikunx.com/?place=情人谷水上训练基地&angle=1)、[从浮台远望双子塔与颂恩楼](https://world-xmu.leikunx.com/?place=情人谷水上训练基地&angle=2)，或[俯视缺口东岸](https://world-xmu.leikunx.com/?place=情人谷水上训练基地&angle=4)。[岸位复核记录](data/survey/watersports/location.md)包含新旧桥位对照和定位误差。[近期影像复核](data/survey/watersports/recent.md)说明如何用舟艇协会航拍和对岸实拍定位接桥、船屋与侧梯。游戏和沙盘在电脑上默认使用高画质，在手机和平板上自动使用低画质。

厦门大学与周边的 3D 漫游游戏。使用 Bun、Vite、Three.js 和 SQLite。在本服务目录（`services/world-xmu`）运行以下命令。

```sh
bun install --frozen-lockfile
bun run dev
```

打开 [本地游戏](http://127.0.0.1:5298/)。可以在[本地反馈页](http://127.0.0.1:5298/issues.html)检查刚提交的内容。正式环境由 Nginx 提供静态文件，Bun 只处理 API。详见[操作、存档、验证及地图来源](not-code/README.md)。

在大南校门旁按 **E** 上车，驾驶挂着绿牌「闽D·168888」的红色电动跑车。按 **空格** 刹车，停稳后再按 **E** 下车。按 **F** 使用喷气背包起飞，骑摩托时起飞展开飞翼。空中按 **B** 切换两种动力飞行方式。上升时略微抬头，下降时轻轻前倾。在开阔地带升降会略向前滑，悬停时保持原位。按 **F** 降落会脱离载具并自动开伞。接近地面时减速，着陆后收伞步行。落地前再按一次 **F** 可恢复原来的动力飞行方式。

飞到建筑上方，看到「屋顶降落」时按 **F** 或点按钮开伞。落地后可以在屋顶行走，走到檐边会停下，再按 **F** 起飞。芙蓉隧道两端都能骑摩托进出，按 **B** 上下车，洞内不能起飞。

电脑上单击游戏画面即可锁定鼠标，移动鼠标环顾。按 **Esc** 释放鼠标。浏览器不支持锁定时可以按住鼠标拖动。手机上仍用左侧摇杆移动、滑动屏幕环顾，点「腾云」起飞、点「降落」开伞，落地前可以点「复飞」。

鼠标释放后按 **Esc** 打开大地图，选择「从凌云路出发」或「从法学院出发」体验上坡，也能直接传送到情人谷。按 **M** 显示小地图。[查看路线图来源及高度估算](not-code/slopes.md)。

在此目录打开 Codex 即可使用 [18 个项目技能和浏览器回放用例](.agents/README.md)。

## 思明与海韵全景沙盘

在本服务目录用 `VITE_PORT=5396 bun run dev` 启动本地网页版。已有服务运行时，直接选下面的入口。

| 场景 | 网页入口 | 可查看的内容 |
| --- | --- | --- |
| [全校鸟瞰](http://127.0.0.1:5396/campus.html?mode=sandbox) | 校门索引与实景索引 | 12 处出入口，9 个专题，49 处实景。可以隐藏围墙、剖开山体或切到白模。 |
| [大南校门公交场站](http://127.0.0.1:5396/campus.html?mode=sandbox&topic=danan-bus) | [从站台出发](http://127.0.0.1:5396/?place=大南校门公交场站&angle=1&quality=high) | 候车岛、中文与拼音站牌、车辆和三拱门。公交车为静态展示。 |
| [厦门软件园一期](http://127.0.0.1:5396/campus.html?mode=sandbox&topic=software-park) | [园内取景](http://127.0.0.1:5396/?place=厦门软件园一期%20·%20园区漫游&angle=2&quality=high) | 主入口、玻璃转角和海韵园周边楼群。 |
| [艺术学院与东区门](http://127.0.0.1:5396/campus.html?mode=sandbox&topic=arts-passage) | [穿楼通道](http://127.0.0.1:5396/?place=艺术学院%20·%20穿楼通道&angle=2&quality=high) | 西院台阶、临海题字墙和通往东区门的步行路线。 |
| [海韵公寓主入口](http://127.0.0.1:5396/campus.html?gate=apartments) | [从门外出发](http://127.0.0.1:5396/?gate=apartments&quality=high) | 双塔门厅、门前广场和围墙接缝。 |

点击「在此步行」「从通道出发」或「从校门出发」开始操作。WASD 移动，按 F 腾云或降落，空格升高，Q 下降。沙盘位置和高度包含影像推定，不能作为实地导航。建模依据见[沙盘说明](models/SANDBOX.md)，写实差异见[本地对照图册](real-world/index.html)。

[查看三处实拍与游戏截图](artifacts/rebuild/photo-comparison.jpg) · [公交场站资料](data/survey/danan-bus/README.md) · [软件园航片和楼位](data/survey/haiyun-software/README.md) · [艺术学院朝向与通行](data/survey/art-orientation/README.md)
