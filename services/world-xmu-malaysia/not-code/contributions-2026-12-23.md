# 厦门大学马来西亚分校 · 版本总结与贡献记录

**记录时间** 2026 年 12 月 23 日 15:45（马来西亚时间，UTC+8） · **服务** `world-xmu-malaysia` · **线上版本** [`e44b0a0`](https://github.com/leikunx/world/commit/e44b0a073eca129a17de0c934f348d461ea6ca49)

[校园漫游](https://world-xmu-malaysia.leikunx.com/) · [建筑白模](https://world-xmu-malaysia.leikunx.com/sky-view) · [彩色沙盘](https://world-xmu-malaysia.leikunx.com/sky-view?mode=sandbox) · [雪邦街区](https://world-xmu-malaysia.leikunx.com/sky-view?area=blocks)

## 原问题

> 请你总结一下在这个大会话里面，你总共完成了哪些事情？

## 回答（Codex）

我接续了已有的校园原型，完成了校园三维重建、漫游交互、周边街区扩建和两轮正式发布。玩家可以从校门走进百姓大楼，也可以骑车去贝尔商业街，或从地图直接前往沙叻丁宜站。地图收录 **90 个可搜索地点**，其中校内 30 个、校外 60 个。

下文按两次发布整理会话中的贡献。验收数据对应当时的版本，体验链接指向持续更新的正式站。

### 一、校园三维重建

以[厦大校园地图的马来西亚分校图层](https://map.xmu.edu.cn/#/home?campus=377510)最高缩放级别 19 为依据，确定校舍轮廓、屋顶、道路和水面的位置。地面细节参考[校方全景照片](https://vt.xmu.edu.my/)。使用 [Sculta 源模型](../models/campus.sculta)导出 22 个命名构件，并通过本地 MCP 测试核对 GLB 导出结果。

| 区域             | 完成的工作                                                                   |
| ---------------- | ---------------------------------------------------------------------------- |
| 校门广场         | 布置入口、陈嘉庚像、花坛与草坪，衔接中央直梯和两侧弧形台阶                   |
| 百姓大楼 A3      | 细化双层红顶、拱廊、玻璃幕墙、立体题字和弧形雨篷，打通玻璃门、门厅和两侧走廊 |
| A1、A2、A4、A5   | 重建弧形瓦面、屋脊、窗洞、连廊、庭院及楼间步道                               |
| 双湖与步桥       | 制作水面反射、曲面桥棚、湖岸、草坡和舞台                                     |
| 芙蓉与凌云       | 完善宿舍和餐厅外观，在餐厅玻璃后布置桌椅、档口和照明                         |
| 体育区和校园环境 | 补齐跑道、球场标线、看台、停车场、车辆、树木、路灯、铺装和地形               |

首版上线后，我根据 [140 张参考图块的校验清单](../data/survey/z19-sha256.json)核对了地图版本，再逐格比较正式站彩色沙盘与校方地图。共选定 [492 个固定网格](../data/survey/grid.json)，每格为 128 × 128 像素，验收阈值为 90%。

| 比较方式                                              | 达到阈值的网格 | 平均得分 | 最低得分 |
| ----------------------------------------------------- | -------------: | -------: | -------: |
| 四尺度 RGB 一致性，按 1、8、16、32 像素分块后等权平均 |      492 / 492 |   94.18% |   90.45% |
| 仅按原始像素比较                                      |      336 / 492 |   91.83% |   84.37% |

粗尺度会弱化屋缘、树冠等细节的偏移。分数只反映首版校内鸟瞰图的颜色和布局一致性，不能推算地面照片的真实度或后来新增的雪邦街区精度。详见[测绘与复测方法](survey.md#固定网格)和[评分脚本](../source-code/frontend-web-ux/tests/score.py)。

### 二、游戏与地图体验

- **漫游**支持步行、跑步、跳跃、骑行、飞行和降落。台阶、墙体及玻璃门会影响通行。在百姓大楼内可以沿小地图的引导走回正门。
- **地图**默认打开[白模](https://world-xmu-malaysia.leikunx.com/sky-view?mode=whitebox)，也可以切换到彩色沙盘。两种模式都提供中英文搜索、路线规划、直接前往和返回原位置的操作。
- **四角操作区**沿用思明校区的交互习惯，支持平移、旋转、缩放、切换俯角、定位、分享当前视角和下载地图。手机可用摇杆移动、滑动转头和双指缩放。
- **游览与存档**支持切换白天和黄昏、拍摄并收藏七张明信片。浏览器在本地保存位置和游览进度，刷新后可以继续。

可以按[游玩指南](gameplay.md)从校门进入百姓大楼，或直接去[双湖步桥](https://world-xmu-malaysia.leikunx.com/?place=bridge)和[黄昏的凌云餐厅](https://world-xmu-malaysia.leikunx.com/?place=LY3&time=dusk)。

### 三、向校园周围八个方位扩建

每个方位选一近一远两个街区，共 **16 个街区**。边界参考道路、铁路和地块，保留实际绿地与空地。车辆段等区域的游览点设在可通行的边缘。

| 方位 | 近区                | 远区              |
| ---- | ------------------- | ----------------- |
| 北   | The Olive           | Jasper Square     |
| 东北 | Monet Lily          | Monet Springtime  |
| 东   | Persiaran Sunsuria  | ERL Depot         |
| 东南 | Celebration Centre  | Salak Tinggi      |
| 南   | Kota Warisan        | Persiaran Warisan |
| 西南 | Concord College     | KIPMall           |
| 西   | Jalan Sunsuria 绿地 | Warisan West      |
| 西北 | Tangerine Suites    | Cipta Selatan     |

校外场景有 **1,174 栋建筑**，其中 673 个轮廓来自 OpenStreetMap，489 个来自 Microsoft 全球建筑轮廓数据，另有 12 栋依据公开影像估绘。还布置了 999 条道路、步道、轨道及排水等线要素，以及 11,088 条植被和照明记录。可查阅[街区数据、来源与授权说明](sepang.md#街区与地图)。

### 四、十栋重点建筑的 Blender 精建

从上述建筑中选出十栋，按地图轮廓在 Blender 里制作白模。先检查正立面、右立面和屋顶平面三张正交图，再结合公开影像调整开间、檐口、立面和结构，完成精建并接入游戏。当时即梦额度不足，Astra 原生生图功能也不可用。经确认，三视图改用 Blender Cycles 渲染，未消耗即梦额度或调用付费生图接口。

点击建筑名可前往游戏中的对应地点。每行的两张图纸都可以打开对照。

| 建筑与漫游入口                                                                       | 精建重点                     | 三视图                                                                                               |
| ------------------------------------------------------------------------------------ | ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| [Bell Avenue 贝尔商业街](https://world-xmu-malaysia.leikunx.com/?place=avenue)       | 中央通道、两侧骑楼与店面     | [白模](../models/sepang/study/01-avenue.webp) · [精建](../models/sepang/detail/01-avenue.webp)       |
| [Bell Suites 贝尔公寓](https://world-xmu-malaysia.leikunx.com/?place=bell)           | 双翼转折、窗带与底商         | [白模](../models/sepang/study/02-bell.webp) · [精建](../models/sepang/detail/02-bell.webp)           |
| [The Olive 橄榄公寓](https://world-xmu-malaysia.leikunx.com/?place=olive)            | 竖向分段、核心筒和屋顶机房   | [白模](../models/sepang/study/03-olive.webp) · [精建](../models/sepang/detail/03-olive.webp)         |
| [Jasper Square 贾斯珀广场](https://world-xmu-malaysia.leikunx.com/?place=jasper)     | 抬高的端部与檐下通道         | [白模](../models/sepang/study/04-jasper.webp) · [精建](../models/sepang/detail/04-jasper.webp)       |
| [Tangerine Suites 橘园公寓](https://world-xmu-malaysia.leikunx.com/?place=tangerine) | 错位塔楼、退台与阳台栏杆     | [白模](../models/sepang/study/05-tangerine.webp) · [精建](../models/sepang/detail/05-tangerine.webp) |
| [Giverny Walk 吉维尼步行街](https://world-xmu-malaysia.leikunx.com/?place=giverny)   | 沿街开间和玻璃端面           | [白模](../models/sepang/study/06-giverny.webp) · [精建](../models/sepang/detail/06-giverny.webp)     |
| [KIPMall Kota Warisan 购物中心](https://world-xmu-malaysia.leikunx.com/?place=mall)  | 入口塔、屋顶光伏和采光带     | [白模](../models/sepang/study/07-mall.webp) · [精建](../models/sepang/detail/07-mall.webp)           |
| [CORE SoHo Suites 商住楼](https://world-xmu-malaysia.leikunx.com/?place=core)        | 转角裙房、上层住宅和平台     | [白模](../models/sepang/study/08-core.webp) · [精建](../models/sepang/detail/08-core.webp)           |
| [Arena Xchange 商街](https://world-xmu-malaysia.leikunx.com/?place=arena)            | 街角店面和玻璃收口           | [白模](../models/sepang/study/09-arena.webp) · [精建](../models/sepang/detail/09-arena.webp)         |
| [Salak Tinggi ERL 沙叻丁宜站](https://world-xmu-malaysia.leikunx.com/?place=erl)     | 顺着站台展开的曲面雨棚和支架 | [白模](../models/sepang/study/10-erl.webp) · [精建](../models/sepang/detail/10-erl.webp)             |

[白模工程](../models/sepang/sunsuria-study.blend)共 18,620 个三角面，[精建工程](../models/sepang/sunsuria-detail.blend)共 917,864 个。两个工程均已重新打开核验。十栋楼各有白模与精建两版，每版渲染三个方向，共 **60 张长边 4,608 像素的原图**，拼成 20 张 5,120 × 3,520 像素的图纸。

在[建筑沙盘](https://world-xmu-malaysia.leikunx.com/sky-view?area=buildings&mode=sandbox)中，点击楼名左侧图标并打开「三视图」，可切换白模与精建、放大和保存图纸。网页按需加载 3,200 × 2,200 像素版本。

### 五、学生校外生活场景

增加了 [34 处生活地点](https://world-xmu-malaysia.leikunx.com/sky-view?area=life&mode=sandbox)，支持搜索、地图定位和街景漫游。加上 16 个街区和 10 栋重点建筑，共有 **60 个校外目的地**。

| 日常需要         | 游戏中的代表地点                                                  |
| ---------------- | ----------------------------------------------------------------- |
| 餐饮             | 蜀都火锅、沙县小吃、新疆拉面、Sushi Plus                          |
| 购物             | 99 Speedmart、7-Eleven、KK Super Mart、Econsave、MR.DIY           |
| 咖啡与茶饮       | 星巴克、蜜雪冰城、茶百道、益禾堂、Tealive                         |
| 文印、洗衣与寄件 | Hey 文具店、Dobi 自助洗衣、Sprint 洗衣店、369 快递、J&T 快递      |
| 医疗             | Sunsuria Medical Clinic、Klinik Anda、Klinik Utama、Klinik Mumtaz |
| 交通接驳         | 沙叻丁宜站旁的巴士站                                              |

### 六、性能与工程建设

独立配置了前端、Bun API、构建和发布流程。Nginx 直接提供静态资源，只有 API 请求转发到后端。玩家存档保留在浏览器中。

- 模型、纹理和地图数据在工作站构建时分片，校验重组结果与压缩副本。扩建版客户端共 393 个文件，最大单文件 97,764 字节，低于 100,000 字节上限。
- 首屏按页面、设备和存档位置加载。走近或选中重点建筑时加载对应精细模型，打开三视图时才请求相应图纸。下载失败可以重试，沙盘材质暂时不可用时可先看白模，保留地点和视角。
- 页面可交互后最多并发预取两个低优先级分段。页面隐藏、断网、慢速网络或开启节省流量时暂停预取。主动操作优先，并复用缓存和进行中的下载。
- 保留源模型、地图数据、生成脚本和测试，提供[本地构建与复测说明](README.md#构建与验证)。

### 七、测试与两轮正式发布

| 发布阶段                         | 合入 main 的功能提交                                                                          | 正式站部署版本                                                                                |
| -------------------------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 首次上线校园漫游、白模和彩色沙盘 | [`1b6170b`](https://github.com/leikunx/world/commit/1b6170b70808d25e98537d98e8639fd5692eb028) | [`e669a6a`](https://github.com/leikunx/world/commit/e669a6acd171cbc80248a94adba17f40f4ad9029) |
| 上线雪邦街区、精建建筑和生活地点 | [`e44b0a0`](https://github.com/leikunx/world/commit/e44b0a073eca129a17de0c934f348d461ea6ca49) | [`e44b0a0`](https://github.com/leikunx/world/commit/e44b0a073eca129a17de0c934f348d461ea6ca49) |

首次发布前，仓库又合入了思明校区的改动。首轮功能提交和实际部署版本中的马来西亚分校目录完全一致。

**扩建版验收结果**

| 检查项                                       | 结果                                                                           |
| -------------------------------------------- | ------------------------------------------------------------------------------ |
| 服务单元测试、浏览器端到端测试、部署相关测试 | 分别通过 196、139、90 项                                                       |
| 校门与校外目的地之间的路线                   | 60 个目的地 × 步行和骑行 × 往返两个方向，共 240 条通过                         |
| 正式站地点与图纸                             | 60 / 60 个地点进入成功，20 / 20 张图纸打开成功                                 |
| 正式站静态资源及压缩副本                     | 387 / 387 个与本地构建一致，另核对 3 个页面入口、图标、站点地图和爬虫规则      |
| iPhone 17 模拟器 Safari                      | 本地 iOS 26、27 通过，正式站 iOS 26 通过，覆盖触控、横竖屏、图纸切换和存档恢复 |

第二轮的 9,692,661 字节增量包通过临时 HTTPS 通道上传。传输及回执校验用时约 3.09 秒，另计准备、恢复和版本切换时间。撤销入口后，外部复查曾遇到一次 TLS 握手超时。重新连接后确认临时地址返回 404，Nginx 配置已恢复，74 个分段校验通过。正式包只上传了一次。记录时[线上版本](https://world-xmu-malaysia.leikunx.com/api/version)为 `e44b0a0`，[健康检查](https://world-xmu-malaysia.leikunx.com/api/health)返回 `ok`。

### 八、交付物与复查入口

| 交付内容                       | 仓库或线上入口                                                                                                                                                                                                                                                              |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 校园场景与游玩说明             | [Sculta 工程](../models/campus.sculta) · [游玩指南](gameplay.md)                                                                                                                                                                                                            |
| 校园逐格评分                   | [固定网格](../data/survey/grid.json) · [复测与生成报告](survey.md#固定网格)                                                                                                                                                                                                 |
| 雪邦生活地图与街景             | [街区总览](https://world-xmu-malaysia.leikunx.com/sky-view?area=blocks) · [60 个目的地清单](../data/sepang/directory.json) · [34 处生活地点资料](../data/sepang/venues.json)                                                                                                |
| 十栋建筑的工程、图纸与渲染记录 | [Blender 工程目录](../models/sepang/) · [白模图纸索引](../models/sepang/study/index.json) · [精建图纸索引](../models/sepang/detail/index.json) · [重建步骤](sepang.md#在工作站重建)                                                                                         |
| 验收与发布                     | [路线与模型测试](../source-code/frontend-web-ux/tests/sepang.test.ts) · [浏览器测试](../source-code/frontend-web-ux/tests/sepang.e2e.ts) · [分校发布与回滚手册](https://github.com/leikunx/world/blob/e44b0a073eca129a17de0c934f348d461ea6ca49/deployment/docs/malaysia.md) |

会话还单独交付了校园视觉总览、逐格评分报告、雪邦生活地图、白模与精建交互图册、建筑总览、工程压缩包、60 张正交原图、60 处线上街景截图和上线验收报告。原始参考图、临时截图和本地报告保留在工作站。

### 九、已知限制

- 1,174 栋校外建筑中有 10 栋做了专项精建，其余主要根据轮廓和程序化规则生成。部分高度、不可见立面、植被和店铺位置来自估算。
- 校外商铺以外观、招牌和门前空间为主。部分商场店铺用沿街标识表示，未完整制作室内。
- 生活地点依据校方手册、公开地图和日常需求选取，未取得学生实际到访频次或实时营业信息。游戏路线仅供游览。
- 首版校内鸟瞰图的四尺度最低得分为 90.45%。若把逐格阈值提高到 95% 或 99%，仍有网格需要改进。
