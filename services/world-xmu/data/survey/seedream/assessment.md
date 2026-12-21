# 即梦三视图与校园模型逐楼校核

2026 年 12 月 21 日，逐一比对 15 张即梦原稿、58 张实拍和 15 张 Blender 正投影。重点检查轮廓、开间、构件连接和通行空间。个别生成图含透视或前后立面互相矛盾，尺寸以模型比例尺和实景证据为准。

## 复查方法

1. 从各楼标题下的链接打开原稿、正投影和实拍。照片编号沿用各自目录的文件名。[原稿索引](index.json) 提供 Seedream 5.5 文本生图参数及 SHA-256，[建筑清单](../landmarks.json) 记录提示词和模型分组，[实拍目录](../../../real-world/sources.json) 记录来源、授权状态及文件校验值。
2. 对照 [正投影脚本](../../../source-code/blender/projections.py) 的取景范围和 [模型清单](../../../models/manifest.json) 的分组。下文每栋附投影文件 SHA-256 前 12 位。投影中的留白可能来自附楼截断或渲染时省略文字，不能单凭留白认定现场墙面无开口。
3. [沙盘补件](../../../source-code/blender/landmark_trim.py) 单独补充颂恩楼、建南大会堂、科学艺术中心和海韵教工住宅。下列投影取自补件前的 [建筑母版](../../../models/siming.blend)，未包括独立沙盘图层。其余调整列为后续核查事项。

建筑母版 SHA-256 为 `a999a4612bdb95adffe8791ffa6c9775ae73e07eaa6ebf9a953abff6a0ebd3b3`。照片与原稿的校验值已按索引逐项核对。以下意见只覆盖看得到的构件，无法据此确认整楼达到某一还原率。

## 01　群贤楼主楼

[即梦原稿](qunxian.png) · [Blender 正投影](../../../source-code/frontend-web-ux/public/assets/projection-qunxian.webp) · 实拍 [01](../../../real-world/web_images/群贤楼群/01.jpg) · [02](../../../real-world/web_images/群贤楼群/02.jpg) · [03](../../../real-world/web_images/群贤楼群/03.jpg) · [04](../../../real-world/web_images/群贤楼群/04.jpg) · [05](../../../real-world/web_images/群贤楼群/05.jpg)

模型分组 `群贤楼群 · 156122784`　投影校验 `641840305c7b`

**实拍依据**　01 的中央门厅高于左右两层长廊，03、04 可见上层柱列与向上卷起的翼角，05 可辨红色窗扇和浅色石缝。

**原稿取舍**　保留三拱入口。原稿压低并缩短两翼，把中央山花转到了正面，靠后的屋顶也被遮掉。

**模型校核**　模型两翼已有两层开间和连续底拱。可按 03、05 补出檐下层次和侧山花边线。背面中央素墙的开口数量待核。

## 02　颂恩楼

[即梦原稿](songen.png) · [Blender 正投影](../../../source-code/frontend-web-ux/public/assets/projection-songen.webp) · 实拍 [01](../../../real-world/web_images/颂恩楼/01.jpg) · [02](../../../real-world/web_images/颂恩楼/02.webp) · [03](../../../real-world/web_images/颂恩楼/03.webp) · [04](../../../real-world/web_images/颂恩楼/04.jpg) · [05](../../../real-world/web_images/颂恩楼/05.jpg)

模型分组 `OSM 156122776`　投影校验 `3e410621ace7`

**实拍依据**　01、05 可见广场轴线和低拱廊。02 从塔角拍到相邻两面高窗，03 显示弧形绿雨棚，04 显示橙瓦顶上有透空构架。

**原稿取舍**　原稿把侧面收成数列小窗，拱廊也缩短。可参考塔冠层次，需保留 02 的侧面大窗。

**模型校核**　模型保留转角两侧窗墙和拱廊，屋顶以矮座和单杆收尾。沙盘沿原压顶加透空支架和两道微翘上沿。构架间距和背面支座待量。

## 03　建南大会堂

[即梦原稿](jiannan.png) · [Blender 正投影](../../../source-code/frontend-web-ux/public/assets/projection-jiannan.webp) · 实拍 [01](../../../real-world/web_images/建南大会堂/01.jpg) · [02](../../../real-world/web_images/建南大会堂/02.webp) · [03](../../../real-world/web_images/建南大会堂/03.jpg) · [05](../../../real-world/web_images/建南大会堂/05.jpg)

模型分组 `OSM 560033573`　投影校验 `0ef7187fea68`

**实拍依据**　01 的高窗下有一排红窗。02 近照可数出四根圆柱，三个门洞上方中间为圆窗，两侧带四向石饰。03、05 可见后厅橙瓦及侧山花。

**原稿取舍**　原稿压扁中央高窗，省去中间窗排，把门厅装饰变成上下两排圆孔。背墙的五个拱洞无照片支持。

**模型校核**　模型已有两侧菱形底座，正投影难辨四向收头。沙盘补两组石饰外缘和嵌边，保留中央圆窗。后厅素墙仍需背面实拍。

## 04　大南校门

[即梦原稿](danan.png) · [Blender 正投影](../../../source-code/frontend-web-ux/public/assets/projection-danan.webp) · 实拍 [01](../../../real-world/web_images/大南校门/01.jpg) · [02](../../../real-world/web_images/大南校门/02.jpg) · [03](../../../real-world/web_images/大南校门/03.jpg) · [04](../../../real-world/web_images/大南校门/04.jpg) · [05](../../../real-world/web_images/大南校门/05.jpg)

模型分组 `大南校门`　投影校验 `5a82ec5e944b`

**实拍依据**　01、03 的中拱贯通路面，02 可见双柱、檐条和挑出的柱头。04、05 显示台阶形门额和反向拱口。

**原稿取舍**　原稿在中拱内画了通长台阶，背面也多出高门槛，会截断通道。只参考柱头、石材分块和压顶层次。

**模型校核**　模型中拱可通行，两面柱列接近镜像。后续应按 02 分清柱头、拱脚和薄檐线的前后距离，保留车道净空。

## 05　思明校区图书馆总馆

[即梦原稿](library.png) · [Blender 正投影](../../../source-code/frontend-web-ux/public/assets/projection-library.webp) · 实拍 [01](../../../real-world/web_images/思明校区图书馆总馆/01.jpg) · [02](../../../real-world/web_images/思明校区图书馆总馆/02.jpg) · [03](../../../real-world/web_images/思明校区图书馆总馆/03.webp)

模型分组 `OSM 409154036`　投影校验 `6195414ef1d2`

**实拍依据**　03 给出双塔夹低门厅的整体关系，主拱两侧各有三道小拱。01、02 可见灰色塔基、竖向窗组、深檐及其下支挑件。

**原稿取舍**　原稿把小拱推到两塔外侧，又把塔身上下两组窗合并为通高拱窗。不能据此扩大入口体量。

**模型校核**　模型保留中部小拱，但塔窗偏横向，塔顶与门厅高度差偏弱。先核对塔窗长宽比和深檐，左侧附楼及后翼缺直接照片。

## 06　芙蓉隧道西口

[即梦原稿](furong.png) · [Blender 正投影](../../../source-code/frontend-web-ux/public/assets/projection-furong.webp) · 实拍 [01](../../../real-world/web_images/芙蓉隧道西口/01.jpg) · [02](../../../real-world/web_images/芙蓉隧道西口/02.jpg) · [03](../../../real-world/web_images/芙蓉隧道西口/03.webp) · [04](../../../real-world/web_images/芙蓉隧道西口/04.webp)

模型分组 `芙蓉隧道`　投影校验 `efc52b5fdecb`

**实拍依据**　01、03 可见拱脚和通道延伸，02 显示高灰色挡墙，04 可见中线灯具、拱顶及壁画。

**原稿取舍**　原稿把洞内画成封闭墙面，增加外凸勒脚和粗石砌块。中间一幅可见正拱，属于斜视，无法据此量进深。

**模型校核**　模型保持洞口通透，第三幅为入口后约 6 米的截面。可按 04 复核灯具位置和拱缘色差，截面不作外墙处理。

## 07　艺术学院主入口

[即梦原稿](art.png) · [Blender 正投影](../../../source-code/frontend-web-ux/public/assets/projection-art.webp) · 实拍 [01](../../../real-world/web_images/艺术学院/01.jpg) · [02](../../../real-world/web_images/艺术学院/02.jpg) · [03](../../../real-world/web_images/艺术学院/03.jpg) · [04](../../../real-world/web_images/艺术学院/04.jpg)

模型分组 `艺术学院 · 1486350758`　投影校验 `59ab190cd117`

**实拍依据**　01 曲墙旁有窄竖窗，深色横窗延至挑廊。02、04 可见台阶、挡墙与转折。03 只用于上层连廊的衔接。

**原稿取舍**　原稿缩短横窗并把曲墙分成几段圆筒，后两幅还添加了通高玻璃楼梯厅。现有照片无法支持这种分段。

**模型校核**　模型右侧和背面投影大面积素白。可先补 02、04 能定位的台阶回折、挡墙收边和窄窗，曲率及后墙继续待核。

## 08　法学院旧楼

[即梦原稿](law.png) · [Blender 正投影](../../../source-code/frontend-web-ux/public/assets/projection-law.webp) · 实拍 [01](../../../real-world/web_images/法学院/01.jpg) · [02](../../../real-world/web_images/法学院/02.jpg)

模型分组 `法学院 · 1486350759`　投影校验 `0b7df91ede72`

**实拍依据**　01 可见通高绿玻璃、宽台阶和左端墙。02 可辨深挑檐下的方格天花及入口一侧连续窗组。

**原稿取舍**　原稿把入口居中并以两片完整实墙夹住，遗漏了 02 可见的窗列。只保留深檐和高玻璃门厅的关系。

**模型校核**　模型已有挑檐和正面窗排，背墙为素面。可根据 02 校核板底格栅与洞口深度。扩建楼照片 03 至 05 不用于补旧楼背墙。

## 09　海韵园一期教学楼题字楼翼

[即梦原稿](haiyun-teaching.png) · [Blender 正投影](../../../source-code/frontend-web-ux/public/assets/projection-haiyun-teaching.webp) · 实拍 [01](../../../real-world/web_images/海韵园一期教学与实验楼群/01.jpg) · [02](../../../real-world/web_images/海韵园一期教学与实验楼群/02.jpg) · [03](../../../real-world/web_images/海韵园一期教学与实验楼群/03.jpg) · [04](../../../real-world/web_images/海韵园一期教学与实验楼群/04.jpg)

模型分组 `海韵教学实验楼 · 2`　投影校验 `006525ca25d3`

**实拍依据**　02 题字端墙可定位窄楼翼，03、04 显示单坡高窗、横窗带与红砖竖墙。01 航拍用于区分楼翼。

**原稿取舍**　原稿改成对称双坡和连续高脊，墙面题字区下移，第二幅带透视。照搬会改变屋顶方向。

**模型校核**　模型保留高低端相反的单坡剖面。后续以 02 为准调整砖墙顶端的小突出件。对应模型第 2 组，不能套用第 1 组的 OSM 编号。

## 10　海韵学生公寓方格阳台楼

[即梦原稿](haiyun-student.png) · [Blender 正投影](../../../source-code/frontend-web-ux/public/assets/projection-haiyun-student.webp) · 实拍 [01](../../../real-world/web_images/海韵学生住宿楼群/01.jpg) · [02](../../../real-world/web_images/海韵学生住宿楼群/02.jpg) · [03](../../../real-world/web_images/海韵学生住宿楼群/03.jpg) · [04](../../../real-world/web_images/海韵学生住宿楼群/04.jpg)

模型分组 `海韵学生住宿 · 1`　投影校验 `f97ab93067ec`

**实拍依据**　01 长边有白色方格、窄深色通风带和成对阳台，02 近楼可见浅绿栏板。03 为深色基座及入口，04 显示外廊栏杆和吊管。

**原稿取舍**　原稿把开间改成均匀阳台，背面画成连续挑廊。其层数和侧窗数量没有单栋证据。

**模型校核**　模型保留宽窄间隔，但从正投影看各开间深浅差别很小。可按 01、02 增强栏板与百叶的对比。03、04 所在楼号待核。

## 11　海韵北区教工住宅代表楼

[即梦原稿](haiyun-staff.png) · [Blender 正投影](../../../source-code/frontend-web-ux/public/assets/projection-haiyun-staff.webp) · 实拍 [01](../../../real-world/web_images/海韵北区教工住宅/01.jpg) · [02](../../../real-world/web_images/海韵北区教工住宅/02.jpg) · [03](../../../real-world/web_images/海韵北区教工住宅/03.jpg)

模型分组 `海韵北区教工住宿 · 4`　投影校验 `28ee1ee94aa6`

**实拍依据**　01 端墙有深色基座、竖纹饰面和百叶，02 有横向长窗、错开的阳台，03 可辨浅色上部与凸出楼翼。

**原稿取舍**　原稿的上浅下深分区有参考价值，连续大挑阳台和收进的楼顶缺少同栋正面照片支持。

**模型校核**　模型第 4 组为代表楼，正背面窗格接近重复，端墙无明显分色。沙盘在底部两层补深色带、竖肋与百叶。基座高度为推定，未按原稿改楼顶或层数。

## 12　科学艺术中心

[即梦原稿](science.png) · [Blender 正投影](../../../source-code/frontend-web-ux/public/assets/projection-science.webp) · 实拍 [01](../../../real-world/web_images/科学艺术中心/01.jpg) · [02](../../../real-world/web_images/科学艺术中心/02.jpg) · [03](../../../real-world/web_images/科学艺术中心/03.jpg) · [04](../../../real-world/web_images/科学艺术中心/04.jpg)

模型分组 `OSM 154987231`　投影校验 `3d8bbbf6d033`

**实拍依据**　01、04 可见宽挑檐、柱列和两侧扶栏，02、04 的浅色扶栏由连续弧段收顶。03 显示沿湖侧屋面从一端向另一端降低。

**原稿取舍**　原稿两端屋脊近似等高，侧面变成高实墙加窄窗。相较 03 缺少单向降坡和大面积玻璃。

**模型校核**　模型保留纵向降坡和侧窗，台阶两侧为逐级升高的方块。沙盘沿原 19 级台阶两侧加弧形石压顶。弧段数及曲率按照片估计。

## 13　自钦楼

[即梦原稿](ziqin.png) · [Blender 正投影](../../../source-code/frontend-web-ux/public/assets/projection-ziqin.webp) · 实拍 [01](../../../real-world/web_images/自钦楼/01.jpg) · [02](../../../real-world/web_images/自钦楼/02.jpg) · [03](../../../real-world/web_images/自钦楼/03.jpg)

模型分组 `OSM 154987228`　投影校验 `cb92ed51405c`

**实拍依据**　01 显示独立高柱、薄顶板与玻璃圆厅之间的空隙，02 显示长侧窗墙，03 显示另一处弧形红砖面下部的横排题字。

**原稿取舍**　原稿把顶板贴在圆厅上并加一排短柱，侧墙换为整排通廊。会丢失 01 的高柱净空。

**模型校核**　模型高柱和顶板分离关系正确，圆厅两侧布局偏对称。先定位 03 的次入口再补砖拱和题字，不能把 03 的题字直接移到 01 门厅。

## 14　明培体育馆

[即梦原稿](mingpei.png) · [Blender 正投影](../../../source-code/frontend-web-ux/public/assets/projection-mingpei.webp) · 实拍 [01](../../../real-world/web_images/明培体育馆/01.jpg) · [02](../../../real-world/web_images/明培体育馆/02.jpg) · [03](../../../real-world/web_images/明培体育馆/03.jpg) · [04](../../../real-world/web_images/明培体育馆/04.jpg)

模型分组 `明培体育馆`　投影校验 `75a0ba2844c0`

**实拍依据**　03 两侧红色台阶通往二层平台，01、04 的悬挑板底有成排纵肋及细长灯槽。02 显示一面无字长檐。

**原稿取舍**　原稿将台阶增加为四组，中央改成窄雨棚，背面另画外露桁架。现有照片未显示该桁架。

**模型校核**　模型已保留两道台阶及整条高窗，板底肋和灯槽的层次较弱。可按 04 增强板底细部。02 是否为背面仍待确认。

## 15　王清明游泳馆

[即梦原稿](pool.png) · [Blender 正投影](../../../source-code/frontend-web-ux/public/assets/projection-pool.webp) · 实拍 [01](../../../real-world/web_images/王清明游泳馆/01.jpg) · [02](../../../real-world/web_images/王清明游泳馆/02.webp) · [03](../../../real-world/web_images/王清明游泳馆/03.jpg) · [04](../../../real-world/web_images/王清明游泳馆/04.jpg)

模型分组 `王清明游泳馆`　投影校验 `b0a84ac6922e`

**实拍依据**　01 显示浅色门框及凹入玻璃，02 可见长坡阶和实墙竖肋。03 显示露天池与跨池钢架，04 可辨圆筒、桅杆和弧形桁架。

**原稿取舍**　原稿把圆筒并列到正面两端，第三幅把膜棚放到看台上方。该关系与 03 的池区位置冲突。

**模型校核**　模型保留跨池构架，背投影仍是一整面红墙。可按 04 补圆筒旁外廊和桁架节点。池边索锚位置须另核，避免把看台搬到池内。
