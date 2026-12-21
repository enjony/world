# 思源谷水库水上训练基地岸位复核

[沙盘定位](http://127.0.0.1:5396/campus.html?mode=sandbox&topic=watersports) · [游戏登桥](http://127.0.0.1:5396/?place=情人谷水上训练基地&angle=1&quality=high) · [影像出处和切片散列](location.json) · [岸边补充照片](banks/sources.json)

把登岸处放在**水库东南湾的北岸**。沿浮桥向西南眺望，器材棚在左后方，对岸是靠路的石岸。可在下图按 A、B 两处与卫星图对照。

![北向上，左侧图叠加实际模型，右侧图保留候选岸段](location.jpg)

## 判断依据

1. [厦大体育教学部](https://tyjxb.xmu.edu.cn/info/1050/1521.htm)将龙舟队训练基地定位到思源谷水库。[建筑与土木工程学院活动照片](https://archt.xmu.edu.cn/info/1161/12323.htm)可见蓝色浮桥和三艘编号龙舟。两处文字都没给出经纬度。
2. [《光明日报》课堂报道](https://www.peopleapp.com/rmharticle/30009663525)里的[棚边近照](banks/dock-class.jpg)、[浮桥训练](banks/dock-boats.jpg)和[从水面回望](banks/dock-from-water.gif)显示长形草棚、木台、船只和蓝浮桥并列。对岸低矮草坪、卵石、水边斜树和格纹挡墙可以与[对岸照片](banks/dock-opposite.webp)、[长艇和小棚](banks/shore-rock.jpg)对照。[斜角照片](banks/dock-oblique.jpg)可辅助判读蓝桥与岸线的关系。[双塔方向](banks/kayaks-west.jpg)只作方向参照。低卧岸石没有可辨的题字，不拿它当[入口题石](banks/entrance-stones.png)。
3. 2025 年 3 月 20 日的 Esri World Imagery 在 A 处能辨认临水长形平台和并排窄长船影，林间有彩色长条。Google 影像的这一岸也有人工岸台。B 处另见并排白色长艇，缺少能与同组实拍相匹配的草棚和蓝桥证据。两幅图拍摄时间未必相同，不能据此确定训练器材常年停放处。旧点靠近林缘，两幅图均未提供足够的平台证据，模型已移走。
4. [OpenStreetMap 水库轮廓 152570681](https://www.openstreetmap.org/way/152570681)用来确定陆水边界。以地图米制坐标和 19 级网络墨卡托切片配准后，将踏步放在伸入水面的陆地上。模型蓝桥原点为游戏平面 (76.2, −336.1)，登岸台阶末端为 (79.60, −339.16)，折合约 **北纬 24.44006°、东经 118.10079°**（WGS84）。从岸边向外的模型方位角为 228°。这些数字供重建时复现用，不能当作测量精度。Esri 此处影像元数据标注分辨率 0.34 米、定位精度 8.47 米，另有屋顶投影、岸线和人工判读偏差。

## 模型范围和限制

- [共享岸位参数](../../../source-code/frontend-web-ux/src/pages/home/mooring.json)供 Blender、游戏和专题机位使用。[原生渲染](preview.png)展示西南方向回望的关系。
- 展示的是校方活动照中三艘橙色龙舟并列的训练状态。编号从桥边向外依次为 3、2、1。课堂照中白艇和机动艇的停放方式有别。浮桥 T 形末端、踏步、船距、木棚尺寸和陈列器材数量按可通行空间估算。对岸石墙及沿路设施仍有简化。
- [实体接触检查](../../../artifacts/rebuild/astra/watersports-check.json)校验实存网格、浮箱、水面、岸边、船只、树木与草棚的相对位置。该结果不作为现实地理精度证据。
- 影像只作本地核对。底图来源为 Esri、Vantor、Earthstar Geographics、GIS User Community 和 Google Maps。水边界 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。外部素材另行发布前需核实授权。
