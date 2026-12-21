# 思源谷水库水上训练基地岸位复核

[沙盘定位](http://127.0.0.1:5396/campus.html?mode=sandbox&topic=watersports) · [游戏登桥](http://127.0.0.1:5396/?place=情人谷水上训练基地&angle=1) · [北向上俯视](http://127.0.0.1:5396/?place=情人谷水上训练基地&angle=4) · [影像出处和切片散列](location.json) · [岸边补充照片](banks/sources.json)

登岸点位于**水库东南湾北侧凹槽口的西岸**。从这里向西南走上浮桥，器材棚在右后方，龙舟在前方，浮标沿开阔水道向西排列。相比[上一版岸位](location-previous.jpg)，浮桥锚点北移 11.9 米、西移 0.7 米。浮桥朝向也有调整，所以登岸踏步向北移动了约 12.5 米。

![北向上，左图叠加青色新桥、橙色虚线旧桥、黄色器材棚和白色水边界，右图标示凹槽口的岸台](location.jpg)

## 判断依据

1. [厦大体育教学部](https://tyjxb.xmu.edu.cn/info/1050/1521.htm)将龙舟队训练基地定位到思源谷水库。[建筑与土木工程学院活动照片](https://archt.xmu.edu.cn/info/1161/12323.htm)可见蓝色浮桥和三艘编号龙舟。两处文字都没给出经纬度。
2. [《光明日报》课堂报道](https://www.peopleapp.com/rmharticle/30009663525)里的[棚边近照](banks/dock-class.jpg)、[浮桥训练](banks/dock-boats.jpg)和[从水面回望](banks/dock-from-water.gif)显示长形草棚、木台、船只和蓝浮桥并列。对岸低矮草坪、卵石、水边斜树和格纹挡墙可以与[对岸照片](banks/dock-opposite.webp)、[长艇和小棚](banks/shore-rock.jpg)对照。[斜角照片](banks/dock-oblique.jpg)可辅助判读蓝桥与岸线的关系。[双塔方向](banks/kayaks-west.jpg)只作方向参照。低卧岸石没有可辨的题字，不拿它当[入口题石](banks/entrance-stones.png)。
3. 2025 年 3 月 20 日的 Esri World Imagery 和拍摄日期未核实的 Google 影像都能看到凹槽口有折角岸台。上一版靠近岸台南段，本版沿岸台向北移到凹槽口。2026 年 12 月 21 日重新核对两套影像的 18 张切片，散列与[上一版记录](location-previous.json)一致。影像可用于辨认岸台与水湾的关系，具体桥位、器材棚位置及常年停船点仍需实地核实。
4. 将 19 级网络墨卡托影像与 [OpenStreetMap 水库轮廓 152570681](https://www.openstreetmap.org/way/152570681)配准。凹槽尽头过窄，无法容纳 16 米宽的 T 形浮桥和并排船艇。选用西岸登岸点后，桥面向西南 217° 伸入水库，浮箱和船艇可留在水面，踏步和器材棚可接上陆地。

## 复现坐标

| 位置 | 游戏坐标 (东、南)，米 | WGS84 (北纬、东经) |
| --- | --- | --- |
| 浮桥锚点 | (75.50, −348.00) | (24.4401419°, 118.1007446°) |
| 踏步靠岸端 | (78.25, −351.65) | (24.4401749°, 118.1007718°) |

这些坐标保留小数是为了重建模型。Esri 在该处标注的分辨率为 0.34 米，定位精度为 8.47 米。不同影像中的平台位置略有偏移，OSM 水边界、投影和人工判读也会引入误差。

## 模型范围和限制

- [共享岸位参数](../../../source-code/frontend-web-ux/src/pages/home/mooring.json)供 Blender、游戏和专题机位使用。[原生渲染](preview.png)展示西南方向回望的关系。
- 展示的是校方活动照中三艘橙色龙舟并列的训练状态。编号从桥边向外依次为 3、2、1。课堂照中白艇和机动艇的停放方式有别。浮桥 T 形末端、踏步、船距、木棚尺寸和陈列器材数量按可通行空间估算。对岸石墙及沿路设施仍有简化。
- [实体接触检查](../../../artifacts/rebuild/astra/watersports-check.json)确认 236 个浮箱和 15 个浮标均在水面，器材棚落在干地，踏步接触地形和石岸。游戏另有[步行、上下船与旧存档测试](../../../source-code/frontend-web-ux/tests/training-dock.test.ts)。
- 影像只作本地核对。底图来源为 Esri、Vantor、Earthstar Geographics、GIS User Community 和 Google Maps。水边界 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。外部素材另行发布前需核实授权。
