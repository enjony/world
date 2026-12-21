# 先复现玩家看到的延迟

### 在仓库根目录测量

用 Bun 1.4.2、Node.js 22+、已安装的 Chrome 和服务自身的 Playwright。先完成工作站构建，等压缩结束。保留上一个压缩包。同机按相同路由、网络和浏览器版本串行复跑两版，避开并发构建和模拟器抢占。下例针对思明。

```sh
bun run build --service world-xmu
bun .agents/skills/create-new-world-service/scripts/bench.ts world-xmu all 3
```

[脚本](../scripts/bench.ts)的 `all` 模式在随机回环端口提供预压缩资源，退出即停。无需登录或访问线上 API。把 `all` 换成 `desktop`、`cold` 或 `streaming` 可单测，最后一项每版只跑一次。Windows 未启用 Git 符号链接时把 `.agents/` 换成 `services/world-xmu/.agents/`。新服务先适配自己 `source-code/frontend-web-ux/tests/` 下的测试、标记、资源和操作。

怀疑回退时，在命令末尾加上同服务上一版的静态目录，如 `../previous/dist/client`。两版用相同测试，逐轮交换先后顺序。表中保留失败数据，任一版失败都返回非零。设 `WORLD_BENCH_VERBOSE=1` 可看原始数据。两版同时变慢时，先查本机 GPU 占用，再按网络瀑布和最慢帧时间分清入口、校区切换和新模型首次绘制。

| 现有测试 | 怎样判定，阈值以当前测试为准 |
| --- | --- |
| `desktop-load.mjs` | 新 Chrome 进程、禁缓存、4 Mbps 下行、100 ms 延迟。桌面高画质能上车加速，材质在操作后到齐。 |
| `cold-load.mjs` | 同网络的移动触控模拟。真实按油门过门，首段传输小于 610000 字节，行驶采样小于 1900000 字节，无自动存档请求。 |
| 两端共同检查 | 导航开始到 `xmu-playable` 小于 2000 ms，进入操作小于 2400 ms，行驶帧间隔 P95 小于 40 ms。检查每次和最慢值，保留异常样本。 |
| `streaming.mjs` | 故意卡住或中断校区下载，逐项验证取消、传送与重开、失败重试、飞行、导览、屋顶。 |

`swapFrameMs` 是从首次观察到完整校区就绪起，连续三个动画帧里最长的间隔。未观察到切换显示横线。它可以揭示 P95 掩盖的一次长帧。对照 `maxMs` 与 P95，区分切换卡顿和持续掉帧。

### 公网慢，先定位时间花在哪

明确检查已发布的服务时，运行 `bun .agents/skills/create-new-world-service/scripts/bench.ts world-xmu live 3`。仅 `live` 访问生产清单里的站点。[`live-load.mjs`](../../../../source-code/frontend-web-ux/tests/live-load.mjs) 在默认网络下用 1–5 对全新 Chrome 进程实测键盘和触摸上车，禁用缓存和统计，前后核对提交。可操作或上车超时、页面异常、意外存档或统计请求均报失败。版本变化要重测。

读表时 `connect` 包含 `tls`，`ttfb` 从请求发出起算。`assets` 从 HTML 收完到可操作前最后一个已完成的站内资源结束，`afterAssets` 是到可操作的余下时间，单位毫秒。下载与执行可能重叠，未完成的请求另查瀑布。勿把连接波动归因于模型。

另测直达地点、读档和进入鸟瞰。Mac 上用专用 iOS 模拟器的 Safari 验证旋转、触控、移动、加载较久后的贴图与恢复。记录浏览器是否为模拟，勿承诺任意网络均达标。

### 根据最慢的一段选文件

以下路径相对 `source-code/`。`home/` 指 `frontend-web-ux/src/pages/home/`。

- **连接慢、下载多。** 分开读 Navigation Timing 的连接、首字节和下载。按请求起点与 `transferSize` 同时查已完成和未完成请求。核对返回的 `Content-Encoding`、缓存和资源版本。没有变化的 TLS 或服务器排队时间，不能归因于模型大小。
- **下载完仍不能玩。** 录制主线程的解码、几何创建、编译、首帧上传。按 `development-automation/{split-campus,starting-ground}.ts` 把真实入口、主角、首段地面与碰撞一起切出。`home/{main,stream-campus,daylight}.ts` 在首帧与输入就绪后加载远区、高清材质、地标、图鉴和按需地图。提前准备读档或直达目标，过界前保证碰撞可用。逐字节验证还原，版本化二进制。不要通过提前打点、空画布或隐藏控制掩盖延迟。
- **从入口切到完整场景时卡一下。** 先录制加载前后的帧。若 `getProgramInfoLog` 集中在首次绘制，参考 `home/district-shaders.ts`，按视野筛选，按材质去重，使用正式灯光和同一渲染目标提前编译。保持入口可玩，完整场景与碰撞一起替换，复查 `district-shaders.test.ts`、切换长帧与场景就绪时间。
- **开车或切鸟瞰卡顿。** 锁定机位、焦距和实际绘制尺寸。多遍渲染时临时将 Three.js 的 `renderer.info.autoReset` 设为 `false`，每帧开始手动重置，合成后读 `render.calls` 和 `triangles`。诊断结束恢复设置。只在本地单独关闭阴影对照，分清主画面与投影成本。静止帧和高速行驶分别测，三角形降幅不能直接换算为帧率提升。
- **绘制调用少、三角形仍多。** 按视锥内的几何类型和距离统计面数乘实例数。参照 `home/distance-detail.ts` 按最近边界、分辨率和焦距简化窗框、栏杆与草丛。拉开切换距离防闪烁，保留原碰撞和屋顶索引。参照 `home/actors.ts` 保持远处人群的姿态与颜色，省去小物件的多次投影。`home/desktop.ts` 保留实时近影，远影错帧更新，转向、传送、光源或场景变化时刷新。对照近景、长焦、鸟瞰、行驶 P95 和 `distance-detail.test.ts`。
- **移动和跟随镜头占用主线程。** 若 CPU 采样指向 `Game.collides`，参考 `home/obstacle-grid.ts` 按区域筛选静态物体，再保留原有的高度、轮廓与水面判定。整区替换、追加站台和行驶车辆分别处理。用相同坐标与半径对照全表扫描，核对结果和耗时，跑 `obstacle-grid.test.ts`。
- **手机过热或卡死。** `frontend-web-ux/src/shared/quality.ts` 区分手机、伪装桌面的 iPad 和触控电脑，控制像素、阴影和材质。`home/aerial-forest.ts` 可参考低成本树冠。iOS 卡在贴图时单独计时 `texSubImage2D`，比较直接上传画布与像素数组，检查上下文丢失与恢复。两档保留相同地面、碰撞和可达性。
- **请求多或 VM 忙。** 对齐网络发起者、访问日志和 CPU 时间窗。静态入口由 Nginx 发送，Bun 只处理 API。`home/persistence.ts` 用服务专属版本键、本地校验、变化检测与多标签冲突保护。禁止常规启动、移动和退出自动访问 `/api/save`。旧档按玩家选择导入，校验失败、配额不足时提示并保护旧值。运行 `persistence.e2e.ts` 检查重开、离线和冲突，勿上传存档到统计系统。
