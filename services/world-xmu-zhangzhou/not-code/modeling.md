# 漳州校区建模

默认使用 [Sculta 和本地 MCP](../../../.agents/skills/create-new-world-service/references/sculta.md)。在本服务运行 `bun run models` 从 [源模型](../models/campus.sculta) 输出浏览器用构件，并用 `bun test source-code/sculta` 复核。运行 `bun run test:mcp` 验证真实 stdio 会话，无需改动客户端配置。建模器只在开发机离线使用。

[十五栋建筑](landmarks.md)单独维护地图白模和精细模型。白模由 Sculta 生成，精细外观由 Blender 按楼翼参数和逐栋参考重建。两套都输出米制 GLB。网页只接收经过校验和拆分的模型数据，无需运行建模器。

## 参照与尺度

[官方地图](https://map.xmu.edu.cn/#/home?campus=377509) 是斜视插画。校区选择器从思明 377507 切至漳州 377509。2026 年 12 月 22 日复核，放大两次从 17 到 19 级，再放大三次没有更高层级。地名辅以公开校区边界数据和[校区风光](https://zzxq.xmu.edu.cn/xqgk/xyfg.htm)。[照片索引](../data/survey/photographs.json) 按相册顺序编号，原图版权归原作者，拍摄时间未统一标明。公开页面用于本地观察，未随游戏打包原图。

- 图书馆正立面中点作局部原点，面向主楼时右为 +X，校门为 +Z。按正交等轴观察，最大级别图上每米约四像素。以游泳池、跑道、层高和门前台阶核对量级。插画有局部形变，尺寸与地形均为估算，不能导航。
- 照片 1、2、3、23、27 用于主轴的八根门柱、金属顶架、花坛、铜像、镜池、扇形台阶、深窗带与多重红瓦脊。4、7、19、28、40 支持湖面一侧的低翼、廊道和荷花。照片 11、20、22、24 至 26、30 至 35 支持宿舍、体育馆及院楼的形制。对不可见的墙面、房间、楼间距和树种做合理推断。
- 近景依据地面实拍。固定朝向的精细鸟瞰对照官网斜视图。白模与全景沙盘另验楼位、点选和可达性。

## 旋转模型与固定鸟瞰

[白模与沙盘](../source-code/frontend-web-ux/src/campus/model.ts)共用正交相机。两种模式沿用漫游地形、岸线、桥位、植栽和 Sculta 构件，从原有实例中保留主要结构，按几何合并批次。点选按可见屋面、立面与地面的先后求交，选中的楼翼单独着色和描边。移动端省去大范围动态投影贴图。局部 +X 指向北区，指南针用它近似北向。比例尺表示与屏幕横向平行的水平距离。剖山只压低展示用地形，不改变漫游的地面支撑和碰撞。

[地点目录](../source-code/frontend-web-ux/src/campus/catalog.ts)列出 15 个地标和 139 个楼翼。部分地标与楼翼相对应，不能将两类相加作为建筑栋数。楼高按楼层与屋面估算，落点按模型试走。现有资料只支持正大门。墙后细节、楼翼称呼及朝向含推断。精细鸟瞰保留原等轴投影与表面类别数据，按需加载，单独做固定机位的网格比对。

## 模型和材质

- [Sculta 源文件](../models/campus.sculta)由 `sculta-3d` 0.4.7 严格求值。25 件实体包括柱身、窗洞、拱券、拱顶、山墙、卷草与四瓣花窗。编译器逐件检查水密性、绕序、边界、退化面、体积及坐标轴，再导出整套命名 GLB。浏览器在局部米制坐标下拼装这些构件。柱面、廊灯、花坛和门扇保留近、中、远不同细节。
- [馆舍布局](../source-code/frontend-web-ux/src/survey.ts)和[各区楼翼](../source-code/frontend-web-ux/src/districts.ts)共同描述 139 个楼翼。它们是建模单元，一幢建筑可能有多个楼翼。图书馆入口、廊道、体育馆、舞台和行政教学楼使用专门构件。门岗、通道和建筑背面资料有限。展框内的版画、徽章纹样、室内明暗、植栽种类与设施位置含创作和推断。
- 照片 22 中体育馆屋面起伏，外柱直抵檐下，南侧有红色楼梯和白色遮阳百叶。模型的屋面、外柱和檐口使用同一条高度曲线。照片 40 的连廊有曲面天花、红色拱带、低墙和吊灯。通道保留横向出口，端头玻璃门不能穿越。
- [材料清单](../data/survey/materials.json)列出 Poly Haven 的 CC0 1.0 作者、源文件链接与校验值。日景、晚霞从 HDR 天空的上部裁切。地平线以下使用场景地形。石材、瓦面、沥青、草地、树皮和枝叶分别取样。叶片边缘扩展颜色以减少缩小时的深色边线。
- [远山](../source-code/sculta/relief.py)使用 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 的 Skadi 数据，主要来源为 USGS SRTM、GMTED2010 和 NOAA ETOPO1。两张相邻 HGT 各有 3601 × 3601 个高程点，合并时剔除共享边。按东经 118.043°、北纬 24.370° 附近的近似中心，生成 251 × 251 个间距 48 米的高程点。此网格只控制远处地平线。步行地面单独建模，楼基、运动场及主要路径保持可通行。

## 人物与自行车

两套装束使用仓库内思明校区的原创 Lanyu 骨骼、[海盐橙](../../world-xmu/source-code/blender/hero.py)和[白鹭机甲](../../world-xmu/source-code/blender/egret.py)。在服务目录用 `node source-code/development-automation/player-models.mjs` 从思明站的源 GLB 重建漳州站版本。加 `--check` 可逐字节核对。源模型保留在所属服务。漳州版本合并相近的材质，用顶点颜色区分布面、甲片和细节，分别保留高光、信号灯和透明罩的外观。保留待机、跑步、骑行、悬停和滑翔，删去乘船等未用动作。游戏在需要第三视角时只读取当前装束。

[人物控制](../source-code/frontend-web-ux/src/player.ts)按距离推进步频。[曲柄、脚踏和车把](../source-code/frontend-web-ux/src/cycle-pose.ts)共用车架局部坐标，四肢按实际骨长解算，手腕与踝关节留出掌心和鞋底厚度。转向和压弯由车与人共同使用。镜头与人物碰撞各自计算，镜头变换不会改写人物位置、赛程或地图落点。

## 湖岸、步桥和倒影

- 将 18 级斜视图反投影到地面，结合照片 4、7、19、28 和岸边道路，补齐被树冠和立面遮挡的水道。[岸线](../source-code/sculta/waterfront.py)保留水面连续性。[桥梁](../source-code/frontend-web-ux/src/crossings.ts)的桥头位置和大致跨度来自测绘，桥面标高、桥墩、栏杆及石材或木料均含推断。桥面逐段连接同一组高程点，行走和骑行共用这些斜面。四米间距的寻路网格可能越过窄桥，因此寻路器单独检查每个桥头和桥面。
- [岸边石条与水草](../source-code/frontend-web-ux/src/banks.ts)从地形用的水体分类生成。按相邻四格的水面覆盖率求等值线，共用转角端点，在靠水一侧延伸到水位以下。
- [水面](../source-code/frontend-web-ux/src/water.ts)使用固定高度平面。重力波只改变光照法线，在远处滤去小于屏幕采样精度的细浪。以空气到水的折射率计算视线折射和反射比例，按估计池深及折射方向近似光程。水下池砖、泳道线和湖底为程序化表现。没有水深实测、波峰几何位移或水下相机。
- 靠近水面时只为视野内的一处池塘或湖面绘制平面倒影。桌面贴图为 896 × 512，轻量为 416 × 256。小幅转动可短时重用前一帧的投影，改变位置、镜头或光照后刷新。远景、画面边缘和高空使用环境天空，避免递归绘制。

## 重建纹理与远景

先按[运行说明](README.md)准备独立的 Python 环境、`work` 目录和 `PYTHON`。重新获取材料时，在服务目录运行以下命令。首次使用 `--fetch` 会下载清单里尚未缓存的公开 CC0 文件。已有缓存可省略该选项。测试输出写到临时目录，可与服务内的 WebP 逐个比较。

```sh
"$PYTHON" source-code/sculta/materials.py "$work/materials" --fetch --out "$work/textures"
for image in source-code/frontend-web-ux/src/assets/*.webp; do
  cmp "$image" "$work/textures/${image##*/}" || exit 1
done
```

将 [N24E117](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N24/N24E117.hgt.gz) 与 [N24E118](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N24/N24E118.hgt.gz) 两个压缩包按原名存放在 `"$work/relief"`。以下命令核对 SHA-256，再更新客户端的 `relief.bin`。输入中的空洞或校验值变化会终止重建。

```sh
"$PYTHON" source-code/sculta/relief.py "$work/relief"
```

| 输入           | SHA-256                                                            |
| -------------- | ------------------------------------------------------------------ |
| N24E117.hgt.gz | `bc0dbe4058e485036db20879019d5e5dc1705d234dc88168858e0800345a3ae3` |
| N24E118.hgt.gz | `da8b9d3715046b5158a47075a7212cce45c4b7c788262d78a535519d8b522daa` |
