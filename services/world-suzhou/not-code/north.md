# 苏州北站、苏博西馆与虎丘塔

三个地标的参考底图均来自[地理数据说明](geography.md)所列的江苏 OpenStreetMap 快照。地图数据 © OpenStreetMap 贡献者，遵循 [ODbL](https://www.openstreetmap.org/copyright)。以下采用平江路同一米制坐标系，X 向东，Z 向南，建筑底部 Y 为零。照片用来判断构造和比例，客户端只接收本项目编写的几何生成代码，不含照片、外部模型或字体。

| 地标与行政区            | 中心 X、Z        | 步行起点 X、Z     | 视线方位角、仰角（弧度） |
| ----------------------- | ---------------- | ----------------- | ------------------------ |
| 苏州北站 · 相城区       | 845.8，−12047    | 790.62，−11944.72 | 0.532，0.198             |
| 苏州博物馆西馆 · 虎丘区 | −8211.9，2605.7  | −8126，2580       | −1.657，0.235            |
| 虎丘塔 · 姑苏区         | −5106.4，−2548.9 | −5158.4，−2558.9  | 1.761，0.342             |

## 位置与建模依据

- **苏州北站**以[站房 476958172](https://www.openstreetmap.org/way/476958172)面质心为原点，[南侧站台](https://www.openstreetmap.org/way/476958170)与[北侧站台](https://www.openstreetmap.org/way/476958171)的长边确定轴线和约 450 米的高架段。参考[站房正面](https://commons.wikimedia.org/wiki/File:Suzhou_North_Railway_Station.jpg)、[北广场](https://commons.wikimedia.org/wiki/File:201609_North_Square_of_Suzhoubei_Station.jpg)、[南进站口](https://commons.wikimedia.org/wiki/File:South_entrance_of_Suzhou_North_Railway_Station-20211010.jpg)与[站房介绍](https://zh.wikipedia.org/wiki/苏州北站)，组合原站房的扇形玻璃屋面、斜撑和较低的南侧扩建入口。屋面弧度、标高、支柱和门窗分间为推定。高架站台与地图生成的六条轨道对齐，站前视线略偏离长边法线，绕开正中的高架桥墩。模型留出约 12 米宽的南北贯通步行通道，便于游戏通行。没有模拟实际安检、检票限制或在建北扩工程。
- **苏州博物馆西馆**位于[狮山文化广场](https://www.openstreetmap.org/relation/20353084)。[馆舍关系 17918221](https://www.openstreetmap.org/relation/17918221)中的十个四边形为 1306272022 至 1306272031，九个标为内环的四边形实际位于外环之外。根据[建筑介绍](https://zh.wikipedia.org/wiki/苏州博物馆西馆)、[模型俯视](https://commons.wikimedia.org/wiki/File:Model_of_Suzhou_Museum_West.jpg)与[模型侧面](https://commons.wikimedia.org/wiki/File:Model_of_Suzhou_Museum_West_2.jpg)，每一环独立取质心，按 25.5 米边长近似方厅。各厅高度、单坡方向、天窗与连廊按照片推定。参考[外观](https://commons.wikimedia.org/wiki/File:20261004_Suzhou_Museum_West.jpg)和[入口](https://commons.wikimedia.org/wiki/File:SUZHOU_MUSEUM_WEST_20220904.jpg)布置东侧穿孔墙、门廊和立体馆名。步行止于内退约 1.88 米的玻璃门，连廊下方保持畅通。
- **虎丘塔**即云岩寺塔，按[塔基 206069300](https://www.openstreetmap.org/way/206069300)的面质心与 48 米高度建模。参考[形制说明](https://zh.wikipedia.org/wiki/云岩寺塔)、[全景](https://commons.wikimedia.org/wiki/File:Yunyan_Pagoda_at_Tiger_Hill.JPG)、[塔身近景](https://commons.wikimedia.org/wiki/File:20090926_Suzhou_Yunyan_Pagoda_6094.jpg)和[塔顶](https://commons.wikimedia.org/wiki/File:Pagoda_Yunyan_Ta.jpg)。七层八面逐层收分，砖砌檐带、斗拱、梯形折线门洞、木栅和塔顶按可见比例简化。以塔顶偏北偏东约 2.8 米近似倾斜效果，未复测倾角、方位或各层位移。塔基封闭，供外部观赏。

## 精模构件

用[六区建模流程](region.md)对照三视图后，北站增加喇叭形柱头、斜撑和檐口，站房仍按实景的连续玻璃处理。西馆补齐十个方厅的斜向采光构件。虎丘塔在逐层收分的八角塔身上重复放置三种砖砌承托。三处的近景构件分别载入，白模仍保留外形和主要通道。

## 本机检查

在服务目录运行 `bun test source-code/frontend-web-ux/tests/north.test.ts`。检查两档几何的法线、半径、底部与三角形预算，并从各起点沿行走方向比对地标碰撞体和视线射线。北站的 182 米通道、西馆玻璃门前的 37.2 米路径和塔基前的 44 米路径均按 0.30 米人物净空测试。最后一项测试读取区域数据 blocks.suz，核对分区与替换楼栋数，再按实际移动代码从三个起点直行。北站另对生成的高架桥墩做三道视线测试，检查中心和两侧各 0.30 米是否通畅。浏览器画面和动态加载另由城市集成验证。

地标使用同一个 Batch 生成每档模型。步行档保留标牌、构造、灯具与树木，俯瞰档保留主体、开口与轮廓。铺地仅覆盖站前步行区和西馆前庭。广场灯具、园树和标牌的位置为构图估计。
