# 乘公交逛厦大

在[厦大漫游](https://world-xmu.leikunx.com/)中按 Esc 或轻触地图，选择 **公交**。如果鼠标已锁定，先按一次 Esc 释放。点地图上的站台或用下拉框选站，点线路可以查看沿途站台。蓝点是玩家，黄圈是所选站台，白点是打开地图时的模拟车辆。选择 **步行到站** 会把人物放在候车处，汽车停在原地。关闭菜单后时间继续。

## 挑一段旅程

- [胡里山上车看海](https://world-xmu.leikunx.com/?ride=coast)。乘 2 路，切到左窗看海，按铃在厦大白城下车。也可以点左上角站名，选第二站厦大医院，一路经过演武大桥。
- [三家村上车游校](https://world-xmu.leikunx.com/?ride=campus)。在思明校区环线上经过科艺中心，到明培体育馆下车。环线上有两个方向的科艺中心，选站时可以看还差几站。
- 也可以在公交图选站后点 **乘车**，或走近有下一班车的站牌，点右上角的乘车按钮。车票列出这个方向在场景里的沿途站点。已进站的车可以直接上，选 **乘坐下一班** 会跳过候车。站台被占用时先让行，车道被自己的汽车堵住时可返回挪车。
- 拖动视角，按 **V** 或点相机切换前排、右窗、左窗和跟车。按 **C** 回正。按 **E** 或点铃预约下一站下车，再按一次取消。停车后还可以直接下车。
- 点左上角的站名或按 **M** 暂停选站。想看沿途风景就选 **继续乘车**。只想赶路可以快进到下一站，或者选目的地快进并下车。只快进一站时，车会等你选 **继续乘车** 或 **下车**。中途点 **结束快进** 可从当前路段继续。车到地图内的区间终点会自动下客。
- 乘车时刷新会恢复上车前的漫游进度。**返回原处** 也会还原原来的位置、交通方式和探索记录。下车后从站旁继续步行，汽车留在原地。

40 条模拟线路中，34 条在图内至少有一段连续停站。40 个方向站台可上车，共有 217 种站台与线路组合。车票只提供有后续站点的区间，不会从地图外的断点穿回校园。线路、停站和发车间隔用于游戏演示，出行请查[厦门公交集团](https://www.xmbus.com/)当天的公告。

## 从鸟瞰走到站牌

[校门外的公交站](https://world-xmu.leikunx.com/?scene=bus-stops)串起七个校图交通点。鸟瞰、取景和公交图用同一套线路采样、站台朝向与候车点。到站后可在游戏内反馈，地点会附上站名。取景选择一侧站台，公交图仍可切换方向。线路数不重复计算限行绕行方案。

[地点表](../data/survey/xmu-map/places.json)保留原校图的位置对照。游戏按站名把标记放到实际渲染的站牌旁。名仕旧点和模拟站台相距约 230 米，胡里山炮台站对应往白城方向的胡里山路边站。大南校门的公交场站全景继续保留。选择站点时才提前加载站台网格，默认进校仍然延后加载。

## 范围与取舍

2026 年 12 月 21 日至 22 日核对思明校区、海滨、海韵和学生公寓，沿校门外的思明南路、演武路、大学路和环岛南路延伸到沙坡尾、胡里山、珍珠湾。场景内共 **33 个站名、45 个方向站台**。19 处有候车亭，26 处用单杆站牌。站牌样式、候车位置、场站转弯和车辆数量是游戏设计。可查[各站名称、站向和近似位置](../source-code/frontend-web-ux/src/pages/home/transit-stops.ts)与[每个方向的停靠顺序](../source-code/frontend-web-ux/src/pages/home/transit-lines.ts)。

| 演示线路 | 线路名 | 每线车辆数 |
| --- | --- | ---: |
| 常规 | 1、2、20、21、22、29、32、45、47、48、52、71、86、87、92、96、100、198、759 快线 | 3 |
| 校内 | 思明校区环线、海韵高峰专线 | 3 |
| 定制及上课日 | 310、318、D100、D520、314 | 2 |
| 接驳及节假日 | B1、B3、B5、B6、B7、B9、B11、B100、北站快线 | 2 |
| 观光 | J101、J103、J105、鹭岛观光旅游 2 线、鹭岛观光夜游线 | 2 |

40 条线路共 101 辆车，两个方向共用车队。高峰和节假日班次一起展示，1、2、20、71 的限行方案只在图中用虚线标出。按道路边界截取在厦大附近可见的区间。驶离地图的车在场外等待，再从下一段入口发车。100、198、314 等的场外回路没有用直线穿城连接，759 快线只呈现思明一端。一次性赛事专车、临时接驳和未查到明确站序的服务未纳入。无法保证覆盖每个日期的全部班次。

## 证据与不确定性

[厦门大学地图](https://map.xmu.edu.cn/)的[思明地点表](../data/survey/xmu-map/places.json)有七个交通点。把校图位置与[百度地图](https://map.baidu.com/)的站名、站牌列线和线路逐站顺序交叉核对，再结合下列公告。校图的胡里山炮台附近要区分胡里山路边站和胡里山公交场站。名仕旧点与现在厦大艺术学院一带接近，按公告另设往珍珠湾的名仕站。海韵高峰专线采用完整环线顺序，站名搜索结果还会关联曾厝垵西路，因线路详情未列该站，暂不单独停靠。图形按 [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)道路和游戏现有校门、楼体配准，各站有位置误差。

| 公交集团资料 | 场景中的处理 |
| --- | --- |
| [2 月 2 日沙坡尾调整](https://www.xmbus.com/article/3913/14.html)、[2 月 12 日后续调整](https://www.xmbus.com/article/3951/14.html) | 区分思明南路单向通行、演武大桥和大学路。厦大北村按 1、45、87 停靠。100、198 采用后来可见的线路站序。 |
| [4 月 15 日沙坡尾临时迁站](https://www.xmbus.com/article/4082/14.html)、[5 月 16 日 B3 和 B5](https://www.xmbus.com/article/4153/14.html) | 向演武路方向迁移约 180 米，保留限行绕行信息。B5 标明节假日。 |
| [D520 开行](https://www.xmbus.com/article/3931/14.html)、[4 月 20 日增停](https://www.xmbus.com/article/4087/14.html) | 补上西边社。往南普陀方向保留开行公告中的厦大白城，地图查询未一致列出。 |
| [4 月 6 日 318 调整](https://www.xmbus.com/article/4057/14.html)、[4 月 25 日名仕站](https://www.xmbus.com/article/4105/14.html) | 318 从珍珠湾经曾厝垵西路、思明交警出图。名仕只设南侧，2、29、47、48、87、92、310 停靠。 |
| [5 月 25 日调整](https://www.xmbus.com/article/4181/14.html)、[9 月 7 日调整](https://www.xmbus.com/article/4491/14.html)、[11 月 22 日调整](https://www.xmbus.com/article/4636/14.html) | 199 按上课日高峰专线 314 展示，B11 终点改为溪头下，B100 终点改为霞溪路。 |

## 修改与回归

- [Blender 脚本](../source-code/blender/transit.py)生成[可编辑场景](../models/transit.blend)和[游戏模型](../source-code/frontend-web-ux/src/pages/home/transit.glb)。按米建模，导入网页后沿 +X 行驶，车门朝 +Z。站名、线路和车身方向共用一张贴图，近处另画旋转车轮和电子牌。完整校区就绪且游玩超过 5 秒后再加载，也可从菜单主动打开。
- [行车路径](../source-code/frontend-web-ux/src/pages/home/transit-roads.ts)按右侧车道偏移、路口曲线和分层高程连接。[演武匝道](../source-code/frontend-web-ux/src/pages/home/yanwu-ramps.ts)与[白城匝道](../source-code/frontend-web-ux/src/pages/home/baicheng-ramps.ts)分别放样。大学路下穿段使用[地形拟合](../source-code/terrain/fit.py)的局部缓坡。骨架和网格共享纵断面，跨层处向上检测实际梁底。公交经过的两处交叉净高按超过 4.1 米验收，实际标高待实测。
- [模拟](../source-code/frontend-web-ux/src/pages/home/transit-fleet.ts)在浏览器以 0.1 秒固定步长推进，画面在相邻状态之间插值。车辆会在弯道前减速，到站停车，在路口排队并避让玩家。测试同时检查车型尺寸、站序、键鼠和触屏选站、保留车位、本机存档及模型失败重试。

- [乘车](../source-code/frontend-web-ux/src/pages/home/passenger.ts)和[车厢](../source-code/frontend-web-ux/src/pages/home/ride-cabin.ts)在打开车票时加载。跳过候车从同一模拟车队选车，在确认站位空闲后将其调度到该线路的停靠点。乘车和快进都按原车道、站序和避让逻辑推进，快进时每帧留出时间响应操作。下车前检查站台、附近的车、行人和落脚点。

从服务目录在工作站运行下列命令。第一条会覆盖两个模型文件，修改生成脚本后才需要执行。安装见 [setup-project](../.agents/skills/setup-project/SKILL.md)。将测试进程的 `XMU_BUS_SECONDS` 环境变量设为 `10800` 可模拟三小时并逐条检查到站及每辆车的行程。

```sh
blender --background --factory-startup --python-exit-code 1 --python source-code/blender/transit.py
bun test source-code/frontend-web-ux/tests/transit.test.ts source-code/frontend-web-ux/tests/passenger.test.ts
bun run test:e2e transit.e2e.ts passenger.e2e.ts slopes.e2e.ts
```
