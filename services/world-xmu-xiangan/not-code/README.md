# 厦门大学翔安校区 · 校园漫游与三维地图

使用 Bun 1.4.2，在 services/world-xmu-xiangan 运行：

~~~sh
bun install --frozen-lockfile
bun run build:dev
bun run dev
~~~

打开 [本地漫游](http://127.0.0.1:3023/)、[建筑白模](http://127.0.0.1:3023/sky_view) 或 [全景沙盘](http://127.0.0.1:3023/sky_view?mode=sandsandbox)。在地图上拖动旋转、滚轮或双指缩放。底栏切换地点，路线漫游按预设轨迹运行 42 秒。健康检查位于 `/api/health`。用 `bun run start` 预览构建结果。

## 生产路由

[线上漫游](https://world-xmu-xiangan.leikunx.com/) 从南门或上次保存的位置开始。[建筑白模](https://world-xmu-xiangan.leikunx.com/sky_view) 和 [全景沙盘](https://world-xmu-xiangan.leikunx.com/sky_view?mode=sandsandbox) 共用同一个页面，旧的 `/sky-view` 和 `/campus?mode=sandbox` 链接继续可用。本地预览请保持 `NODE_ENV` 未设置。生产环境下，Nginx 从 `/srv/world/services/world-xmu-xiangan/dist/client` 读取页面和资源，只有 `/api/` 转给 127.0.0.1:3023 的 Bun 服务。`/api/health` 应返回校区编号 377508，`/api/version` 包含已发布的完整 Git 提交号。详情见[部署手册](../../../deployment/docs/xiangan.md)。

工作站构建保留原模型和贴图，按内容哈希输出小于 100,000 字节的分块。浏览器拼接并解压校区 GLB，先用低分辨率贴图显示全景，靠近地面后加载精细贴图。触屏和小屏设备省略法线贴图和实时阴影。使用 `?prefetch=0` 可关闭空闲预取。运行 `bun run test:e2e` 验证沙盘、漫游和本地存档。在安装了 Xcode 和 iOS 26 或更新运行时的 Mac 上，运行 `bun run test:ios` 可在临时 iPhone 模拟器中验证 Safari。默认访问本机预览，设置 `XIANGAN_IOS_PUBLIC=1` 可对翔安线上站点执行同一套只读验证。

## 全校扩建

地点目录按中文名和楼号排列。点“查地点”可以检索 136 个目录地点和 5 个额外地标。选中后可换机位、指路、飞到附近或在此步行。新增区域与来源限制见[全校测绘记录](campus-survey.md)。地图的“图层”可打开等高距 5 米的地形着色。地图和漫游均显示估算地面海拔。

新构件默认使用 Sculta 0.4.7。将 models/bench.jsonl 复制到工作站临时目录，在该目录执行以下命令后检查四个部件及 GLB，再将确认过的文件放回 models。无需安装建模工具即可运行服务。

~~~powershell
Get-Content bench.jsonl | npx.cmd -y -p sculta-3d@0.4.7 sculta-mcp
~~~

## 旧版核心区模型

当前版本 0.1。参见[取证记录](survey.md)和[初始交接](handoff.md)。在服务根目录执行以下 PowerShell 命令。第一条会重新生成工程，手动修改前请另存。

~~~powershell
& $env:BLENDER -b --factory-startup --python-exit-code 1 -P source-code/blender/campus.py
& $env:BLENDER -b models/campus.blend --python-exit-code 1 -P source-code/blender/export.py
bun run build:dev
~~~

2026-12-21 使用 Blender 4.5.18 完成合成庭院测试与校园工程重开导出。构建验证检查 GLB 中的九组场景。Edge 桌面和触控模拟窗口检查全景、地点切换及漫游启动和停止。未做实地测量、移动真机或自由驾驶碰撞验收。

## 自由探索

默认使用第三人称，按 V 可在移动中切换第一人称。W/S 前进后退，A/D 转向，拖动环顾。按 B 骑车，E 驾驶，F 飞行或降落，M 打开地图。触屏使用左侧摇杆、右侧滑动和动作按钮。位置沿用当前浏览器的 `xmu-xiangan:route:v1`。详见[操作与玩法](play.md)。

路线单测使用模型向下投射，逐段检查地面高度、南门、湖岸和桥面。该检查不能替代现场通行核验。Edge 已试用驾驶、飞行、刷新恢复和返回沙盘。

## 全景取景回归测试

轻点空地可选落点，旋转屏幕时全景仍会自动取景。选建筑、拖动或缩放后保留手动视角。点击“全景”恢复自动取景。

在服务目录执行 `bun run test:e2e` 会启动临时服务。要复测完整游玩路线，先启动预览，再另开终端运行 `bun run test:play`。两者均可设置 `XIANGAN_BASE_URL` 指向已有站点，并用 `XIANGAN_TEST_OUTPUT` 指定仓库外的截图目录。以下两个独立脚本可在仓库根目录运行，默认使用本机 Edge，可设置 `BROWSER_CHANNEL=chrome`。

~~~powershell
$env:XIANGAN_BASE_URL='http://127.0.0.1:3023'
node services/world-xmu-xiangan/source-code/frontend-web-ux/tests/overview.browser.cjs
node services/world-xmu-xiangan/source-code/frontend-web-ux/tests/sites.browser.cjs
~~~


## 德旺图书馆入口

入口石材 xa_granite_diff_1k.jpg 来自即梦生成的浅暖灰花岗岩图，经边缘混合处理，按 1.6 米重复铺设。材质、雨棚轮廓和柱脚尺寸为视觉估计，未做现场测量。步行检测忽略架空雨棚，保留柱体和台阶碰撞。使用 tests/library.browser.cjs 检查四面、入口及门前平台。

## Blender 可编辑检查版

在服务目录使用 Bun 1.4.2、Edge 和 Blender 4.5 运行。Playwright 复用网页绘制代码生成牌匾和立面贴图。选择尚不存在的输出文件，避免覆盖人工修改的工程。

~~~powershell
$env:NODE_PATH=(Resolve-Path ../world-xmu/node_modules).Path
bun source-code/development-automation/blender-review.ts "$env:TEMP/xiang-an-review.json"
blender -b --factory-startup --python-exit-code 1 -P source-code/development-automation/blender-review.py -- "$env:TEMP/xiang-an-review.json" "$env:TEMP/xiang-an-review.blend"
~~~

检查版按米制转换为 Blender 东、北、上坐标，保留独立集合、图书馆窗组实例和七个检查相机。它从校园 GLB 与运行时几何生成，原始 campus.blend 保持独立。工程内嵌南门牌匾、砖墙和浅色立面三张贴图，包含南门灯柱及核心区简化树冠。水面、树叶和地面材质尚未完全同步。楼高、植被与部分岸线均为估计。浏览器与 Blender 修改不会自动双向同步。

[八处建筑研究模型与正交三视图](landmark-studies.md)独立于漫游场景，包含建模依据、精度说明和重建命令。
