# 厦门大学翔安校区 · 全校沙盘

使用 Bun 1.4.2，在 services/world-xmu-xiangan 运行：

~~~sh
bun install --frozen-lockfile
bun run build:dev
bun run dev
~~~

打开 http://127.0.0.1:3023/campus?mode=sandbox 。拖动旋转、滚轮或双指缩放。底栏切换地点，路线漫游按预设轨迹运行 42 秒。健康检查位于 /api/health。部署预览可用 bun run start。

## 生产路由

[线上沙盘](https://world-xmu-xiangan.leikunx.com/campus?mode=sandbox)与首页共用同一入口。本地预览时请保持 `NODE_ENV` 未设置。生产环境下，Nginx 从 `/srv/world/services/world-xmu-xiangan/dist/client` 读取页面和资源，只有 `/api/` 转给 127.0.0.1:3023 的 Bun 服务。`/api/health` 应返回校区编号 377508，`/api/version` 包含已发布的完整 Git 提交号。详情见[部署手册](../../../deployment/docs/xiangan.md)。

工作站构建保留原模型和贴图，按内容哈希输出小于 100,000 字节的分块。浏览器拼接并解压校区 GLB，先用低分辨率贴图显示全景，靠近地面后加载精细贴图。触屏和小屏设备省略法线贴图和实时阴影。使用 `?prefetch=0` 可关闭空闲预取。运行 `bun run test:e2e` 验证沙盘、漫游和本地存档。在安装了 Xcode 和 iOS 26 或更新运行时的 Mac 上，运行 `bun run test:ios` 可在临时 iPhone 模拟器中验证 Safari。

## 全校扩建

地点目录按中文名和楼号排列。选中地点可定位，点击“到此漫游”可飞到附近。新增区域与来源限制见[全校测绘记录](campus-survey.md)。Shift 可加速步行。沙盘点击“等高线”查看 5 米等高距的地形着色，地点定位和第一人称界面均显示估算地面海拔。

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

点击“从南门出发”。W/S 前进后退，A/D 转向，拖动环顾。E 切换步行与驾驶速度，F 切换随地面起伏的飞行和降落，Esc 返回沙盘。移动端可长按方向按钮。驾驶为第一人称简化操控，未模拟车身。移动后松键或退出时保存在当前浏览器的 xmu-xiangan:route:v1，回到首页点击“继续上次”。

路线单测使用模型向下投射，逐段检查地面高度、南门、湖岸和桥面。该检查不能替代现场通行核验。Edge 已试用驾驶、飞行、刷新恢复和返回沙盘。

## 全景取景回归测试

轻点地图后旋转屏幕，全景仍会自动取景。拖动或缩放后保留手动视角。点击“全景”恢复自动取景。

启动本地 3023 端口的校园预览后，在仓库根目录另开 PowerShell。以下示例复用已安装的 world-xmu Playwright 和本机 Edge，仅用于手动运行浏览器测试。测试隐藏控件，对比轻点、拖动、旋屏及退出漫游后的校园截图，不保存截图文件。

~~~powershell
$env:NODE_PATH=(Resolve-Path services/world-xmu/node_modules).Path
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
