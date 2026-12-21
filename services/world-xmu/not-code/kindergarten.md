# 厦大幼儿园 · 白城园区

在「校园取景」的「厦园风景」里选择「厦大幼儿园」，或打开[白城园区街景](https://world-xmu.leikunx.com/?scene=kindergarten)。四个镜头分别看转角的金字园名墙、山侧正门、面向白城的双排山墙和海侧弯道。点「在此步行」可回到园外道路。俯视镜头也会把人物放回地面。

## 从白城校门走哪条路

从白城门内向东，沿校内路绕过幼儿园西南角，走海滨路去海滨餐厅与法学院。想看园门，可在绕弯前转进靠山的短支路。转角有一块矮墙，顺着斑马线往坡上看，玻璃雨棚旁的石柱上竖排写着「厦大幼儿园」。从海滩回望，能同时看到挡墙和两排层层退进的红瓦屋顶。下方另有环岛南路。参见[白城至艺术学院的路线与高差](haibin-route.md)。

园方的[园所介绍](https://xdyey.xmu.edu.cn/ysgk/ysjs.htm)列出白城、大南和翔安三个园区。[2026 年 7 月 29 日思明校区通告](https://xdyey.xmu.edu.cn/info/1017/94681.htm)明确写出白城园区地址为厦大海滨路 57 号。[体育教学部 2019 年环校跑规程](https://tyjxb.xmu.edu.cn/info/1013/1089.htm)和[校友总会 2023 年路线](https://alumni.xmu.edu.cn/info/1015/1041.htm)都把幼儿园列在白城校门和海滨餐厅之间。

## 哪些外观有资料可查

| 资料                                                                                                                                                                                                         | 可核对的部分                                                                   | 使用范围                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| [厦大基建处选址记录](https://jjc.xmu.edu.cn/info/1026/20061.htm)与[改扩建动工报道](https://jjc.xmu.edu.cn/info/1026/19381.htm)                                                                               | 白城原园舍于 1991 年建成，2012 年在原址改扩建。环岛干道隧道曾从园舍下方穿过。  | 选址记录中的 4,360.964 平方米是项目用地面积，8,707 平方米为建筑面积，24 米是建筑限高。均不能用来确定路面标高。 |
| [2013 年竣工照片](https://jjc.xmu.edu.cn/info/1026/18571.htm)和[揭牌报道](https://jjc.xmu.edu.cn/info/1026/18581.htm)                                                                                        | 双排红瓦檐口逐层后退，檐边浅色，屋脊端头分叉。门前有短阶、玻璃雨棚和红字立柱。 | 核对山墙轮廓和入口材质。                                                                                       |
| [2013 年侧面图集](https://photo.sina.cn/album_9_35787_150824.htm?ch=9)与[2016 年转角外景](https://www.huitu.com/photo/show/20161018/152330923500.html)                                                       | 门前道路沿山脚上坡，转角有深色园名墙、金字、绿篱和过街标线。                   | 核对转角与正门的相对位置。照片上传时间不一定等于拍摄时间。                                                     |
| [2025 年 6 月发布的航拍，约第 66 秒](https://www.bilibili.com/video/BV1JSMJzFEzB/?t=66)与[2025 年 11 月 22 日白城天桥游记](https://www.2bulu.com/community/gotohuatinfo.htm?id=p1J3hBeP6RfXfCgYytKZcQ%3D%3D) | 从海侧能复核两排屋檐、树冠、弯道、挡墙与下层车道的关系。                       | 航拍和游记用于确认遮挡与方位。手机照片叠印的海拔未用作路面高程。                                               |

平面位置参照 [OpenStreetMap 园址](https://www.openstreetmap.org/way/1353055229)和[校内道路](https://www.openstreetmap.org/way/129281220)，© [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。园址外环用于定位，不能当作建筑轮廓或用地红线。以 [Esri World Imagery 图层](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)交叉核对两排屋顶和东端横楼。该点的[影像元数据](https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/identify?f=json&geometry=118.09887%2C24.43507&geometryType=esriGeometryPoint&sr=4326&tolerance=1&mapExtent=118.0987%2C24.43498%2C118.0991%2C24.43511&imageDisplay=510%2C650%2C96&returnGeometry=false)标注 Vantor，2025 年 3 月 20 日，分辨率 0.34 米，定位精度 8.47 米。树冠和屋顶投影还会遮挡地面。

## 模型与复查

[场景代码](../source-code/frontend-web-ux/src/pages/home/kindergarten.ts)以 [游戏坐标](terrain.md)约 `(−118, 196)` 为楼群参考点，长边向东偏北约 12°。金字墙约在 `(−173, 198)`，正门约在 `(−152, 187)`。这些点是依据地图和照片估计的游戏位置。两排楼共用同一楼面，门前铺装随局部地形起伏。入口踏步按路面与楼面的高度差生成。

[屋面代码](../source-code/frontend-web-ux/src/pages/home/kindergarten-roofs.ts)为两排楼各建三段递升的屋檐。游戏采用约 3.58 米的层高，屋面坡度、开间、踏步数、花纹和树木位置按外观推定。楼群只表现临街外观，入口、窗面和绿化以程序生成。照片和视频仅作观察参考。

在 `services/world-xmu` 运行下列命令。单元测试核对两档画质的碰撞范围、校内弯道、屋面和步行存档。浏览器测试从第 4 个镜头进入，轮换四个视角后切换到步行，检查人物落点和移动。

```sh
WORLD_XMU_DATA_DIRECTORY="$(mktemp -d)" bun test source-code/frontend-web-ux/tests/kindergarten.test.ts
bun run test:e2e kindergarten.e2e.ts
```
