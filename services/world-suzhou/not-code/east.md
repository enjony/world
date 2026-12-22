# 金鸡湖东西两岸的四处地标

`source-code/frontend-web-ux/src/region/east.ts` 汇总四个原创程序化模型。白模和彩色版共用米制坐标、建筑外轮廓和通行开口。彩色版增加玻璃分格、金属构件、雨棚和屏幕。所有构件就地生成，无需下载外部三维模型或照片。

建筑平面取自 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 的 [2026-12-21 江苏数据](https://download.geofabrik.de/asia/china/jiangsu/jiangsu-261221.osm.pbf)，派生地图数据沿用 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。[地理依据](geography.md) 给出快照校验值和投影公式。坐标以东为 X 正向，以南为 Z 正向，地面 Y 为 0 米。轮廓通常保留到 0.1 米，精度受原始测绘和简化方式影响。下列链接打开当前记录，复核以该快照为准。

## 造型依据

### 东方之门和苏州中心

[RMJM 的项目说明](https://rmjm.com/portfolio/gate-to-the-east-china/)用于确认建筑和城市轴线。[高层建筑数据库](https://www.skyscrapercenter.com/building/gate-to-the-east/499)给出 301.8 米建筑高度、261.1 米最高使用层、地上 66 层和地下 5 层。模型仅重建外部，未按楼层逐一复刻内部构造。以 301.8 米为标尺，从[公开立面轮廓](https://www.skyscrapercenter.com/img/building-outlines/Gate-of-the-Orient.png)估读主拱顶部约 238 米。地图中[空中连接体](https://www.openstreetmap.org/way/933819303)的 `min_height=250` 表示简化体块的起点，不能直接确定拱顶。不同高度的开口控制值保留在 `data/survey/orient.json` 的 `opening` 中，每行记录高度和半宽。

| 离地高度（米）         | 约 55 |   90 |  150 |  200 |  230 |
| ---------------------- | ----: | ---: | ---: | ---: | ---: |
| 按轮廓估算的全宽（米） |  66.2 | 64.8 | 56.0 | 38.6 | 19.6 |

[整体轮廓](https://www.openstreetmap.org/way/933819302)、[北翼](https://www.openstreetmap.org/way/933819304)与[南翼](https://www.openstreetmap.org/way/933819305)确定了两端不对称的裙房和中部留空。局部坐标原点为 (4258.5, −431.3)，旋转角 1.378 弧度，局部 u 向南翼，v 朝西侧商场。下列方向指观察者所在一侧。

- 从[东侧金鸡湖向西看](https://commons.wikimedia.org/wiki/File:Gate_of_the_Orient_DJI_0386.jpg)，隔着湖滨空间和星港街先看到两翼塔脚，拱内较远处有低位连接体。东向入口、塔身与西侧连廊沿进深分开建模。
- 从[西侧苏州中心向东看](<https://commons.wikimedia.org/wiki/File:Gate_of_the_Orient_DJI_0347_(2).jpg>)，商场的两道波峰遮住了塔脚。[西侧斜视照片](https://commons.wikimedia.org/wiki/File:Suzhou_Gate_to_the_East_2019.jpg)还可见双塔自身的低层屋面和连廊。模型将连廊架在离地约 24 到 44.5 米处，底部可穿行。裙房和商场之间保留星光街一带约 42 米的间隙。
- 从南侧看，主塔有窄长端面和圆拱形顶部。低层裙房向西延伸，隔街才是商场。塔顶起拱线、端面进深、连廊曲率和所有幕墙分格均为按图估算。

[苏州中心商场](https://www.openstreetmap.org/way/480395603)和[波浪形屋顶](https://www.openstreetmap.org/way/540697972)各自保留地图轮廓。[Benoy 的建成照片、总平面和剖面](https://www.benoy.com/projects/suzhou-centre)给出约 36,000 平方米的跨楼屋顶及 +51.23、+45.70 米两个剖面控制标高。其他曲面由平面边界和建成轮廓插值。连同周围七座塔楼、两座低层基座和两段架空通道，东方之门组团共替换 13 处普通楼壳。天空视图可用 `/sky-view?place=orient&mode=sandbox&side=east` 打开。将 `side` 换成 `west`、`south`、`plan` 可看西侧、南侧和总平面，`/?place=orient&side=west` 可从商场西侧进入漫游。

[结构工程师 sbp 的建成记录](https://www.sbp.de/en/project/glass-roof-capital-land-suzhou-jinji-lake/)说明自由曲面网壳由树形柱支撑，含透明和彩色面板。其统计口径下屋顶面积约 35,000 平方米。模型按地图上的实际投影边界生成双曲面，由剖面约束高度，表面区分透明感较强的中央网格和外侧彩色板带。日间与黄昏的塔身玻璃采用对应天空的近似反射。

- 对照[西广场正面](https://commons.wikimedia.org/wiki/File:Gate_of_the_Orient4.jpg)、[入口近景](https://commons.wikimedia.org/wiki/File:Suzhou_Center1.jpg)与[西侧广场](https://commons.wikimedia.org/wiki/File:Suzhou_Center_Entrance-20220709.jpg)，商场西门退进两侧弧形百叶之间。模型按门前露台、扶梯和檐口的比例估算入口宽约 46 米，地面玻璃门在 v = 191.6 米，距中央檐口约 16 米。三组扶梯靠北，在面向东方之门时位于左手。上部三层玻璃廊比地面入口更靠里。扶梯只供外观展示。
- [从塔脚之间向西看](https://commons.wikimedia.org/wiki/File:Suzhou_Center3.jpg)，可见架空连廊后方另一侧的[商场东入口](https://commons.wikimedia.org/wiki/File:Suzhou_Center2.jpg)。这侧有弧形玻璃幕墙、雨棚和两根分叉柱。入口地面沿星光街的地图边界，中心约 v = 92.85 米。商场内部不通行。
- [SWA 场地设计](https://www.swagroup.com/projects/suzhou-center/)用于理解两侧的步行联系。[湖滨铺地](https://www.openstreetmap.org/way/541284143)和[西广场](https://www.openstreetmap.org/way/539348184)保留各自轮廓。在两条步行路径外布置 58 个树池、32 盏灯和 12 个低花箱，都有地面碰撞。位置、数量及细部按游戏尺度推定。

两侧低层对照可见，东入口的玻璃大厅两侧有弧形露台，西入口的侧廊折向内院。模型按[东门](https://commons.wikimedia.org/wiki/File:Suzhou_Center2.jpg)和[西门](https://commons.wikimedia.org/wiki/File:Suzhou_Center1.jpg)照片估算楼板位置，用 Sculta 生成两面各两翼、每翼四段弧形楼板，栏板和檐下照明复用楼板边界。西侧百叶背后留出可辨认的楼层和窗格。塔脚之间按[连廊下的视线](https://commons.wikimedia.org/wiki/File:Suzhou_Center3.jpg)增加栏杆、上下两档玻璃分格和两侧弧形雨棚。门后光影按外观模拟，略去广告、品牌图案、人车和室内陈设。露台进深、幕墙分格与雨棚尺度均为游戏近似值。

首张生成图因前后关系错误已弃用。第二张使用上述数据绘制的东、西、南向正交底图作为约束。对比发现 150 米处生成图的东向开口约 54 米，模型仍取公开线图的约 56 米。仅参考第二张的玻璃色阶、金属压边和连廊分缝，采用 Sculta 生成可编辑实体。没有取得原始施工图或 BIM，所有估读值仅用于场景复原。

### 其他三处

- **苏州国际金融中心**沿[塔楼](https://www.openstreetmap.org/way/477238586)的两条弧形外缘生成 450 米高的塔身。朝湖的切面向上内收，分隔出金属边、百叶和内凹玻璃。西侧的[附楼](https://www.openstreetmap.org/way/494186756)沿两条边缘逐段抬升并接入主楼。塔冠和附楼比例参考 [KPF 设计图](https://www.kpf.com/project/suzhou-international-finance-square)与[实景](<https://commons.wikimedia.org/wiki/File:Suzhou_ferris_wheel_and_other_buildings-20241004_(Suzhou_IFS).jpg>)。附楼高度、塔冠退距与窗格节奏均为估算，分格数量不代表实有楼层。
- **苏州文化艺术中心**分别将[月牙形主楼](https://www.openstreetmap.org/way/462720282)和[水滴形玻璃厅](https://www.openstreetmap.org/way/543425460)按 0.95 米和 0.68 米容差简化。主楼屋面沿凹轮廓剖分，庭院上空留空。主楼高边和玻璃厅顶按约 22.5 米处理。银灰外墙、彩色玻璃屏和入口采光顶参考[入口照片](<https://commons.wikimedia.org/wiki/File:(SIP)_Science_&_Technical_Center.jpg>)与[湖岸侧影](https://commons.wikimedia.org/wiki/File:Suzhou_Culture_and_Arts_Centre.jpg)，高度、立面纹样和门廊位置为美术推定。
- **圆融天幕**采用[屋顶](https://www.openstreetmap.org/way/350712147)的 21 米顶高。沿东西向每 12 米取南北边缘交点，两端加密。按约 24 米间距布置双列共 40 根支柱，在[华池街](https://www.openstreetmap.org/way/372694536)上方跳过一列。柱位、支撑和曲面屏弧度为推定，屏底配色参考[天幕夜景](https://commons.wikimedia.org/wiki/File:圆融时代广场天幕.JPG)。

上述照片和设计图仅供观察，各自的许可见来源页。

## 通行与核验

`exclude` 按平面质心筛掉重复的通用建筑，`solid` 单独描述地面阻挡。主楼的质心落在文化艺术中心庭院内，不能直接用替换范围做碰撞。天幕是 `building=roof`，只为柱脚设置碰撞。东方之门的[地铁站](https://www.openstreetmap.org/relation/16109091)位于地下，不计入地上建筑。

在 `services/world-suzhou` 运行 `bun test source-code/frontend-web-ux/tests/east.test.ts`，检查 17 个被替换的建筑质心、四处起点前方 40 米的地标碰撞、模型半径与三角形有效性，并向两档模型投射射线，核对门洞、塔冠、庭院和天幕下方的空间。测试无需联网。`region.test.ts` 还检查从东侧向前约 370 米和从西侧向前约 110 米的行走路径，以及最后几米的门前碰撞。`proof.py` 重新打开 Blender 工程，独立从两个方向测量各高度的开口宽度，并用射线检查拱顶、架空连廊、雨棚和两侧玻璃门。另在南北两翼的三个高度检查露台，相邻楼板之间的立面应向内退进。
