# 思源谷水库水上训练基地岸位复核

[沙盘定位](https://world-xmu.leikunx.com/campus.html?mode=sandbox&topic=watersports) · [游戏登桥](https://world-xmu.leikunx.com/?place=水上运动中心&angle=1) · [北向上俯视](https://world-xmu.leikunx.com/?place=情人谷水上训练基地&angle=4) · [影像出处和切片散列](location.json) · [岸边补充照片](banks/sources.json)

**码头接在水库东南湾缺口的东岸。** 从水面回望，左边是艇架，右边是折檐船屋。岸台经窄搭板接横向浮台，搭板两侧留有水隙。靠船屋的一端有一条宽支臂伸向西南。沿[训练水道望向对岸](https://world-xmu.leikunx.com/?place=情人谷水上训练基地&angle=2)，双子塔在左、颂恩楼在右。

**沿环湖步道到达绿网门，转向西北，从短阶下到船屋临湖一端。** 从水面看，楼梯在船屋右边。模型把长檐下的内退处做成开放过道，两侧各有一间可进入的房间。公开影像可以核对楼梯与外墙的相对位置，室内分隔仍待核实。详见[影像判断与模型取值](recent.md#台阶与分室)。

![从水面回望模型，并从环路、艇场和檐下观察入口](preview.png)

[船屋与台阶侧视](https://world-xmu.leikunx.com/?place=水上运动中心&angle=3) · [环湖通行测试](../../../source-code/frontend-web-ux/tests/reservoir-loop.e2e.ts)

## 方向与接岸位置

- [厦门大学舟艇协会航拍 03:39–03:49](https://www.bilibili.com/video/BV1GDHzzME9k/?t=219)显示横台、搭板及单侧支臂。[水库对岸近景 05:47](https://www.youtube.com/watch?v=1sNiuwTZXDk&t=347s)可核对船屋折檐、檐下装备及外侧台阶。更多校方近照、环库游记与两帧透视校正结果见[近期影像复核](recent.md)。视频发布日期不能用来确定拍摄日。
- 方位角从正北顺时针计。沿横台从内角往西北看为 308°，沿支臂向外看为 **218°**，两条边形成的开口朝 263°。训练水道和地标观景方向取 **265°**，即西偏南 5°。在[共享参数](../../../source-code/frontend-web-ux/src/pages/home/mooring.json)中，支臂使用 `platform.bearingDeg`，水道使用顶层 `bearingDeg`。
- [OpenStreetMap 水库轮廓 152570681](https://www.openstreetmap.org/way/152570681)保留原始数据。应用共享岸线 `eastBank` 后，游戏和沙盘中原来伸向码头的三角形区域均为水面，东岸接点仍在干地。岸线其他部分也有调整，旧版补水面积只适用于旧岸线。

## 复现坐标

| 位置 | 游戏坐标 (东、南)，米 | WGS84 (北纬、东经) |
| --- | --- | --- |
| 横台临水长边中点 | (79.80, −340.00) | (24.4400697°, 118.1007871°) |
| 岸台接岸校验点 | (89.05, −340.90) | (24.4400778°, 118.1008783°) |
| 船屋中心 | (96.78, −350.53) | (24.4401647°, 118.1009545°) |
| 上方网门 | (95.71, −336.72) | (24.4400401°, 118.1009440°) |
| 楼梯下口 | (92.32, −339.37) | (24.4400640°, 118.1009105°) |

表中坐标由模型反算，保留小数供复现。横台中点从航片初步投影位置平移约 8 米，使岸台接回缺口东岸。Esri 在该处标注的分辨率为 0.34 米，定位精度为 8.47 米。影像配准、地图岸线及人工取点均会带来误差。沙盘相机目标和水面标高见[总装说明](../../../models/SANDBOX.md)。

## 历史影像与旧桥位

1. [厦大体育教学部](https://tyjxb.xmu.edu.cn/info/1050/1521.htm)将龙舟队训练基地定位到思源谷水库。[建筑与土木工程学院活动照片](https://archt.xmu.edu.cn/info/1161/12323.htm)可见蓝色浮桥和三艘编号龙舟。两处文字都没给出经纬度。
2. [《光明日报》课堂报道](https://www.peopleapp.com/rmharticle/30009663525)里的[棚边近照](banks/dock-class.jpg)、[浮桥训练](banks/dock-boats.jpg)和[从水面回望](banks/dock-from-water.gif)显示长形草棚、木台、船只和蓝浮桥并列。对岸低矮草坪、卵石、水边斜树和格纹挡墙可以与[对岸照片](banks/dock-opposite.webp)、[长艇和小棚](banks/shore-rock.jpg)对照。[斜角照片](banks/dock-oblique.jpg)可辅助判读蓝桥与岸线的关系。[双塔方向](banks/kayaks-west.jpg)只作方向参照。低卧岸石没有可辨的题字，不拿它当[入口题石](banks/entrance-stones.png)。
3. [两套卫星图](location-north.jpg)可辨认凹槽和岸台。Esri 影像拍摄于 2025 年 3 月 20 日，Google 影像日期尚未核实。[切片记录](location.json)保留 18 张切片的散列和原接岸点的 Esri 元数据。
4. [早期方案](location-previous.jpg)、[前次北向上对照](location-north.jpg)及[旧版东岸叠图](location.jpg)分别记录不同阶段。旧版 T 形浮桥锚点为 (84.50, −340.50)，曾把 265° 当作整座桥的伸出方向。现版改用横台中点定位，保留东岸接点和地标视线。旧叠图中的浮桥外形、方位线与岸线仅供回看。

## 模型范围和限制

- 1、2 号龙舟停在支臂外侧，3 号在横台另一端。艇位、配色、器材数量、台阶级数、路径转角和室内隔间均为建模估计。对岸石墙及沿路设施仍有简化。
- [实体接触检查](../../../artifacts/rebuild/astra/watersports-check.json)核对了 12 个网格对象、69,908 个三角面。9 个浮箱及 15 个浮标位于水面范围内，船屋落在干地，岸台接触山体和石岸。浮箱与船艇之间的检查不含系缆等附件。游戏另有[步行、上下船与旧存档测试](../../../source-code/frontend-web-ux/tests/training-dock.test.ts)。
- 影像只作本地核对。底图来源为 Esri、Vantor、Earthstar Geographics、GIS User Community 和 Google Maps。水边界 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。外部素材另行发布前需核实授权。
