# 金鸡湖东西两岸的四处地标

`source-code/frontend-web-ux/src/region/east.ts` 汇总四个原创程序化模型。白模和彩色版共用米制坐标、建筑外轮廓和通行开口。彩色版增加玻璃分格、金属构件、雨棚和屏幕。所有构件就地生成，无需下载外部三维模型或照片。

建筑平面取自 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 的 [2026-12-21 江苏数据](https://download.geofabrik.de/asia/china/jiangsu/jiangsu-261221.osm.pbf)，派生地图数据沿用 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。[地理依据](geography.md) 给出快照校验值和投影公式。坐标以东为 X 正向，以南为 Z 正向，地面 Y 为 0 米。轮廓通常保留到 0.1 米，精度受原始测绘和简化方式影响。下列链接打开当前记录，复核以该快照为准。

## 造型依据

### 东方之门和苏州中心

[RMJM 的项目说明](https://rmjm.com/portfolio/gate-to-the-east-china/)说明建筑与金鸡湖城市轴线的关系。[高层建筑数据库](https://www.skyscrapercenter.com/building/gate-to-the-east/499)给出 301.8 米建筑高度、261.1 米最高使用层、地上 66 层和地下 5 层。对照[屋顶和尖顶的分别记录](https://zh.wikipedia.org/zh-cn/东方之门)、[结构说明](https://baike.baidu.com/item/东方之门/2068586)和两张航拍，模型将 301.8 米用于两端尖杆，玻璃屋顶取 281.1 米。屋顶检修横杆约 284.6 米，玻璃拱顶的起弯位置暂取 261.1 米。最高使用层和屋顶起弯线是不同概念，后者仍为外形估算。

结构说明提到南北塔在第四避难层约 229.2 米处连成一体，以上约 51.9 米。复核航拍后，模型用 229.2 米近似可见门洞顶部。结构连接高度与外饰面最低点可能不同。[地图中的空中连接体](https://www.openstreetmap.org/way/933819303)标注的 `min_height=250` 仅描述简化体块。[公开轮廓](https://www.skyscrapercenter.com/img/building-outlines/Gate-of-the-Orient.png)用于初步读形，不能将画幅最高像素直接当作玻璃顶。未取得施工图或 BIM，所有推算尺寸仅供游戏外观复原。

`data/survey/orient.json` 的 `opening` 记录各高度的半宽，`seam` 记录金属带外缘。下表第二行来自控制线，第三行是在 Blender 重新打开精模后从两侧逐高投射射线的读数。两侧读数相同。部分楼层有挑出的横向盖板，净开口略窄。

| 离地高度（米）           |   55 |    90 |   150 |  200 |  220 |
| ------------------------ | ---: | ----: | ----: | ---: | ---: |
| 估计的门洞全宽（米）     | 66.2 |  64.8 |  54.2 | 34.0 | 21.2 |
| 精模沿视线的净开口（米） | 66.2 | 63.35 | 52.75 | 34.0 | 21.2 |

[整体轮廓](https://www.openstreetmap.org/way/933819302)、[北翼](https://www.openstreetmap.org/way/933819304)与[南翼](https://www.openstreetmap.org/way/933819305)确定了两端不对称的裙房和中部留空。局部坐标原点为 (4258.5, −431.3)，旋转角 1.378 弧度，局部 u 向南翼，v 朝西侧商场。下列方向指观察者所在一侧。

- 从[东侧金鸡湖向西看](https://commons.wikimedia.org/wiki/File:Gate_of_the_Orient_DJI_0386.jpg)，隔着湖滨空间和星港街先看到两翼塔脚，拱内较远处有低位连接体。东向入口、塔身与西侧连廊沿进深分开建模。
- 从[西侧苏州中心向东看](<https://commons.wikimedia.org/wiki/File:Gate_of_the_Orient_DJI_0347_(2).jpg>)，商场的两道波峰遮住了塔脚。[西侧斜视照片](https://commons.wikimedia.org/wiki/File:Suzhou_Gate_to_the_East_2019.jpg)还可见双塔自身的低层屋面和连廊。模型将这座连廊的底部架在离地约 24 米处。西缘檐高约 39.8 米，上方的弧顶向塔身升起，地面可穿行。裙房和商场之间保留星光街一带约 42 米的间隙。
- 从南侧看，主塔有窄长端面和圆拱形顶部。低层裙房向西延伸，隔街才是商场。塔顶起拱线、端面进深、连廊曲率和所有幕墙分格均为按图估算。

[苏州中心商场](https://www.openstreetmap.org/way/480395603)和[波浪形屋顶](https://www.openstreetmap.org/way/540697972)各自保留地图轮廓。[Benoy 的建成照片、总平面和剖面](https://www.benoy.com/projects/suzhou-centre)给出约 36,000 平方米的跨楼屋顶及 +51.23、+45.70 米两个剖面控制标高。两翼檐口深度和峰谷按建成照片分别估算。东入口上方参照平面与西侧航拍向后收进，轴线处约 18 米，逐渐过渡到两翼，首层位置和屋脊保持不变。连同周围七座塔楼、两座低层基座、两段架空通道和湖边三处建筑，东方之门组团共替换 16 处普通楼壳。天空视图可用 `/sky-view?place=orient&mode=sandbox&side=east` 打开。将 `side` 换成 `west`、`south`、`plan` 可看西侧、南侧和总平面，`/?place=orient&side=west` 可从商场西侧进入漫游。

[结构工程师 sbp 的建成记录](https://www.sbp.de/en/project/glass-roof-capital-land-suzhou-jinji-lake/)说明自由曲面网壳由树形柱支撑，含透明和彩色面板。其统计口径下屋顶面积约 35,000 平方米。模型按地图上的实际投影边界生成双曲面，由剖面约束高度，表面区分透明感较强的中央网格和外侧彩色板带。日间与黄昏的塔身玻璃采用对应天空的近似反射。

- 对照[西广场正面](https://commons.wikimedia.org/wiki/File:Gate_of_the_Orient4.jpg)、[入口近景](https://commons.wikimedia.org/wiki/File:Suzhou_Center1.jpg)与[西侧广场](https://commons.wikimedia.org/wiki/File:Suzhou_Center_Entrance-20220709.jpg)，商场西门退进两侧弧形百叶之间。模型按门前露台、扶梯和檐口的比例估算入口宽约 46 米，地面玻璃门的基准线在 v = 191.6 米，距中央檐口约 16 米。三组扶梯靠北，在面向东方之门时位于左手。上部三层玻璃廊比地面入口更靠里。扶梯只供外观展示。
- [从塔脚之间向西看](https://commons.wikimedia.org/wiki/File:Suzhou_Center3.jpg)，可见架空连廊后方另一侧的[商场东入口](https://commons.wikimedia.org/wiki/File:Suzhou_Center2.jpg)。这侧有弧形玻璃幕墙、雨棚和两根分叉柱。入口地面沿星光街的地图边界，中心基准线在 v = 92.85 米。在 Blender 中沿中轴线、离地 1.6 米向两个入口投射射线，最先碰到的构件分别位于东侧 v = 92.60 米和西侧 v = 191.77 米。东入口上方离地 21.6 米的幕墙位于 v = 110.20 米。商场内部不通行。
- [SWA 场地设计](https://www.swagroup.com/projects/suzhou-center/)用于理解两侧的步行联系。[湖滨铺地](https://www.openstreetmap.org/way/541284143)和[西广场](https://www.openstreetmap.org/way/539348184)保留各自轮廓。在广场、湖畔步道和北侧公园布置 144 个树池、32 盏灯和 12 个低花箱，都有地面碰撞。位置、数量及细部按游戏尺度推定。

两侧低层对照可见，东入口的玻璃大厅两侧有弧形露台，西入口的侧廊折向内院。模型按[东门](https://commons.wikimedia.org/wiki/File:Suzhou_Center2.jpg)和[西门](https://commons.wikimedia.org/wiki/File:Suzhou_Center1.jpg)照片估算楼板位置，用 Sculta 生成两面各两翼、每翼四段弧形楼板，栏板和檐下照明复用楼板边界。西侧百叶背后留出可辨认的楼层和窗格。塔脚之间按[连廊下的视线](https://commons.wikimedia.org/wiki/File:Suzhou_Center3.jpg)增加栏杆、上下两档玻璃分格和两侧弧形雨棚。门后光影按外观模拟，略去广告、品牌图案、人车和室内陈设。露台进深、幕墙分格与雨棚尺度均为游戏近似值。

东侧近景按三个独立轮廓处理。[中段商业楼](https://www.openstreetmap.org/way/474338054)沿弯曲的水渠布置架高店面、玻璃弧廊与内院露台，临湖一侧约 14.1 米。[南段商业楼](https://www.openstreetmap.org/way/474338055)有约 15.4 米高的绿屋顶和中央圆形采光构件。[隔渠的长方形小楼](https://www.openstreetmap.org/way/541639030)取约 10.8 米，外墙有窄长窗口。三个地块均保留地图所示地面边界。高度、上层形状和色阶取自对 SWA 场地照和两张航拍的观察，不代表实测。自 `/?place=orient&side=quay` 出发可以沿岸接近塔楼。两段商业楼之间保留横向通道。

### 航拍校核方法

[东侧 DJI 0386](https://commons.wikimedia.org/wiki/File:Gate_of_the_Orient_DJI_0386.jpg)和[西侧 DJI 0347](<https://commons.wikimedia.org/wiki/File:Gate_of_the_Orient_DJI_0347_(2).jpg>)均由 David290 于 2019 年 11 月 9 日拍摄，原照按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 许可提供。照片记录当时的环境，可能与地图快照有差异。网页不加载照片。观察记录位于 `data/survey/orient-views.json`，图像宽度统一为 960 像素，原点在左上角。东、西图高分别为 713 和 720 像素。

1. 将照片拍摄点经纬度投影到场地。人工标记东侧六座、西侧四座可辨认的邻塔屋顶范围中心，并记录水岸转折和塔顶水平中心。两组屋顶来自七座独立塔楼，部分重合。用 `gate_camera.py` 最小二乘拟合焦距、机高、偏航、俯仰和横滚，西侧另有原东檐位置的低权重约束。邻塔控制点单轴均方根残差分别约 1.66 和 3.40 像素。机位估算受镜头、地图精度和人工标点影响。
2. 在 Blender 中使用拟合机位重新打开装配后的模型。对比两侧玻璃顶、主拱最高点和低连廊底边，再检查西侧商场屋顶的前后边缘。低连廊和商场在相同位置上下重叠，校核时按射线命中深度区分。用独立的网页网格射线测试复查两档几何。
3. 从保存后的模型中提取西侧檐口下沿，按照片横坐标核对 25 个位置。商场远缘和两翼檐口参与过形状拟合，复算用于检测后续改动造成的偏移。7 像素是这些指定位置的回归容限，不能换算为全楼测绘精度。
4. 固定机位和几何，另量门洞的左右边缘。东侧选夜景灯带与暗空交界处，西侧选能透过门洞看到开阔湖水的位置。每条横线在原图上取图高坐标前后 1 像素范围内的 9 个样本，取左右边界中位数。夜景取三个颜色通道最小值越过 140 的位置，日景取与同一行中央湖水的 RGB 距离超过 36 的位置，均要求连续两像素符合。西侧第 380 和 390 行的左边界四分位距超过 4 像素，剔除这两行。其余 17 组观察值记在 `openingEdges`，依次为纵坐标、左边界、右边界。
5. 在重新打开的 Blender 工程中，从画面中轴分别向左右搜索门洞边界。7 条东侧截线的投影全宽与观测值平均相差 0.68 像素，最大 1.10 像素。10 条西侧截线的模型开口偏窄，平均相差 1.51 像素，最大 2.37 像素。夜景灯带、阴影、色差阈值和机位估算都会影响读数，未据此放宽整个门洞。两侧边界和宽度分别使用 5 像素的回归容限。

第一张生成图的遮挡关系错误，已弃用。第二张参考图使用自绘的东、西、南三向正交底图。历史底图仍带有早期估算的拱高和冠部轮廓，`gate_guide.py` 保留该次输入，便于追溯。后续根据结构资料和实拍修正体量。第二张只用于参考玻璃色阶、压边和连廊分缝。最新三视图由 `plates.ts` 直接投影同一份三维几何生成。

### 其他三处

- **苏州国际金融中心**沿[塔楼](https://www.openstreetmap.org/way/477238586)的两条弧形外缘生成 450 米高的塔身。朝湖的切面向上内收，分隔出金属边、百叶和内凹玻璃。西侧的[附楼](https://www.openstreetmap.org/way/494186756)沿两条边缘逐段抬升并接入主楼。塔冠和附楼比例参考 [KPF 设计图](https://www.kpf.com/project/suzhou-international-finance-square)与[实景](<https://commons.wikimedia.org/wiki/File:Suzhou_ferris_wheel_and_other_buildings-20241004_(Suzhou_IFS).jpg>)。附楼高度、塔冠退距与窗格节奏均为估算，分格数量不代表实有楼层。
- **苏州文化艺术中心**分别将[月牙形主楼](https://www.openstreetmap.org/way/462720282)和[水滴形玻璃厅](https://www.openstreetmap.org/way/543425460)按 0.95 米和 0.68 米容差简化。主楼屋面沿凹轮廓剖分，庭院上空留空。主楼高边和玻璃厅顶按约 22.5 米处理。银灰外墙、彩色玻璃屏和入口采光顶参考[入口照片](<https://commons.wikimedia.org/wiki/File:(SIP)_Science_&_Technical_Center.jpg>)与[湖岸侧影](https://commons.wikimedia.org/wiki/File:Suzhou_Culture_and_Arts_Centre.jpg)，高度、立面纹样和门廊位置为美术推定。
- **圆融天幕**采用[屋顶](https://www.openstreetmap.org/way/350712147)的 21 米顶高。沿东西向每 12 米取南北边缘交点，两端加密。按约 24 米间距布置双列共 40 根支柱，在[华池街](https://www.openstreetmap.org/way/372694536)上方跳过一列。柱位、支撑和曲面屏弧度为推定，屏底配色参考[天幕夜景](https://commons.wikimedia.org/wiki/File:圆融时代广场天幕.JPG)。

上述照片和设计图仅供观察，各自的许可见来源页。

## 通行与核验

`exclude` 按平面质心筛掉重复的通用建筑，`solid` 单独描述地面阻挡。主楼的质心落在文化艺术中心庭院内，不能直接用替换范围做碰撞。天幕是 `building=roof`，只为柱脚设置碰撞。东方之门的[地铁站](https://www.openstreetmap.org/relation/16109091)位于地下，不计入地上建筑。

在 `services/world-suzhou` 运行 `bun test source-code/frontend-web-ux/tests/{east,gate-views,region}.test.ts`，检查 20 个被替换的建筑质心、四处起点前方 40 米的地标碰撞、模型半径与三角形有效性，并向两档模型投射射线，核对门洞、塔冠、庭院和天幕下方的空间。测试无需联网。`region.test.ts` 还检查从东侧向前约 370 米和从西侧向前约 110 米的行走路径，以及最后几米的门前碰撞。`proof.py` 重新打开 Blender 工程，独立从两个方向测量各高度的开口宽度，并用射线检查拱顶、架空连廊、雨棚和两侧玻璃门。另在南北两翼的三个高度检查露台，相邻楼板之间的立面应向内退进。
