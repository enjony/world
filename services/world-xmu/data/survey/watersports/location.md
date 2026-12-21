# 思源谷水库水上训练基地岸位复核

[沙盘定位](https://world-xmu.leikunx.com/campus.html?mode=sandbox&topic=watersports) · [游戏登桥](https://world-xmu.leikunx.com/?place=情人谷水上训练基地&angle=1) · [北向上俯视](https://world-xmu.leikunx.com/?place=情人谷水上训练基地&angle=4) · [影像出处和切片散列](location.json) · [岸边补充照片](banks/sources.json)

浮桥从**水库东南湾缺口的东岸**朝西偏南 5° 伸入水面。沿[浮桥望向对岸](https://world-xmu.leikunx.com/?place=情人谷水上训练基地&angle=2)，双子塔在左、颂恩楼在右。相比[前一版](location-north.jpg)，锚点向东移动 9 米、向南移动 7.5 米。原本伸到浮桥下的三角形草地已改为水面。

![北向上，左图标出影像上的新旧位置，右图标示东岸、修正后的水面、浮桥和地标方向](location.jpg)

## 判断依据

1. [厦大体育教学部](https://tyjxb.xmu.edu.cn/info/1050/1521.htm)将龙舟队训练基地定位到思源谷水库。[建筑与土木工程学院活动照片](https://archt.xmu.edu.cn/info/1161/12323.htm)可见蓝色浮桥和三艘编号龙舟。两处文字都没给出经纬度。
2. [《光明日报》课堂报道](https://www.peopleapp.com/rmharticle/30009663525)里的[棚边近照](banks/dock-class.jpg)、[浮桥训练](banks/dock-boats.jpg)和[从水面回望](banks/dock-from-water.gif)显示长形草棚、木台、船只和蓝浮桥并列。对岸低矮草坪、卵石、水边斜树和格纹挡墙可以与[对岸照片](banks/dock-opposite.webp)、[长艇和小棚](banks/shore-rock.jpg)对照。[斜角照片](banks/dock-oblique.jpg)可辅助判读蓝桥与岸线的关系。[双塔方向](banks/kayaks-west.jpg)只作方向参照。低卧岸石没有可辨的题字，不拿它当[入口题石](banks/entrance-stones.png)。
3. [两套卫星图](location-north.jpg)可辨认凹槽和岸台。Esri 影像拍摄于 2025 年 3 月 20 日，Google 影像的日期尚未核实。两套影像的岸台位置存在偏差，图中的旧桥位是上一版模型估算值。[本次记录](location.json)保留 18 张切片的散列和新登岸点的 Esri 元数据。
4. 根据现场方位反馈，将踏步放在缺口东岸。从锚点到游戏内双子塔和颂恩楼标记的方位角约为 261.9° 和 268.6°，取两者之间的 265° 为浮桥轴线。东西位置与朝向均为估算。
5. 保留 [OpenStreetMap 水库轮廓 152570681](https://www.openstreetmap.org/way/152570681) 的原始记录。游戏、下载地图和沙盘沿用同一段修正岸线。游戏水面增加约 28.4 平方米，沙盘原始折线简化程度不同，水面增加约 29.4 平方米。

## 复现坐标

| 位置 | 游戏坐标 (东、南)，米 | WGS84 (北纬、东经) |
| --- | --- | --- |
| 浮桥锚点 | (84.50, −340.50) | (24.4400742°, 118.1008334°) |
| 踏步靠岸端 | (89.05, −340.90) | (24.4400778°, 118.1008783°) |

这些坐标保留小数是为了重建模型。Esri 在该处标注的分辨率为 0.34 米，定位精度为 8.47 米。不同影像中的平台位置略有偏移，OSM 水边界、投影和人工判读也会引入误差。

## 模型范围和限制

- [共享岸位参数](../../../source-code/frontend-web-ux/src/pages/home/mooring.json)供 Blender、游戏和专题机位使用。[原生渲染](preview.png)展示从水面回望东岸的布局。
- 展示的是校方活动照中三艘橙色龙舟并列的训练状态。编号从桥边向外依次为 3、2、1。课堂照中白艇和机动艇的停放方式有别。浮桥 T 形末端、踏步、船距、木棚尺寸和陈列器材数量按可通行空间估算。对岸石墙及沿路设施仍有简化。
- [实体接触检查](../../../artifacts/rebuild/astra/watersports-check.json)确认 236 个浮箱和 15 个浮标均在水面，器材棚落在干地，踏步接触地形和石岸。游戏另有[步行、上下船与旧存档测试](../../../source-code/frontend-web-ux/tests/training-dock.test.ts)。
- 影像只作本地核对。底图来源为 Esri、Vantor、Earthstar Geographics、GIS User Community 和 Google Maps。水边界 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。外部素材另行发布前需核实授权。
