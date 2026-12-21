# 让翔安成为独立可玩的服务

## 接入仓库

先看根目录 `AGENTS.md`、`package.json`、`deployment/scripts/inventory.ts` 和 `deployment/scripts/tests/inventory.test.ts`。下列翔安名称是实现时的约定，端口和域名需要检查现有分配。创建代码目录与登记配置可在同一变更内完成，登记配置本身不会开通域名。

| 位置 | 要做的工作 |
| --- | --- |
| `services/world-xmu-xiangan/` | 建立同名 Bun 包、独立 `bun.lock` 和 `tsconfig.json`。按需迁移思明的工具和可复用逻辑。保留 `source-code/{frontend-web-ux,backend-service,development-automation,blender,osm}`、`models/`、`data/`、`not-code/`。勿整包复制思明资产、历史照片、运行目录或密钥 |
| `services-libraries/` | 确认两服务确实共用的逻辑再抽为 `@libraries/*`。从各使用方安装依赖。共用逻辑不能依赖具体学校的地名、坐标或浏览器全局 |
| `nginx-routing/production.json` | 在 `services` 登记唯一的 hostname、端口、unit、`mode: api`、staticRoot、health、data、originVariable。建议变量 `WORLD_XMU_XIANGAN_ORIGIN`、`WORLD_XMU_XIANGAN_DATA_DIRECTORY`。用独立的存档 cookie、数据库、浏览器存储键和版本标识 |
| `nginx-routing/` 与根 `README.md` | 增加对应 `nginx/sites-available`、`sites-enabled` 相对链接和 `systemd` 单元。API 绑定回环，配置独立服务路径和数据目录。更新命令、站点清单及验证测试。保留思明默认命令、证书和验证文件 |
| 新服务 `source-code/` | 分配独立 Vite、API 和 Playwright 端口组，避开思明开发端口 5298/3022 和测试端口 5328/3138。配置代理、`/api/health`、`/api/version` 和 `/api/save`。测试放在所属区域的 `tests/` |

首次在新包内用 `bun install` 创建锁文件，之后使用 `bun install --frozen-lockfile`。保留 Bun 1.4.2、Vite、Three.js r187 和 WebGL 2 的兼容性。思明的 `source-code/development-automation/build.ts` 会读取 `siming.glb`，后端校验也依赖本地地标。替换对应输入和测试，搜索残留的思明资产、地图 ID、服务名、路径、端口、域名和环境变量。不要让翔安依赖另一服务的 `dist/` 或服务进程。

## 从模型到操作手感

参考思明 [游戏入口](../../../../source-code/frontend-web-ux/src/pages/home/main.ts)、[地理查询](../../../../source-code/frontend-web-ux/src/pages/home/geography.ts)、[屋顶](../../../../source-code/frontend-web-ux/src/pages/home/roof-surfaces.ts)和[沙盘](../../../../source-code/frontend-web-ux/src/campus/main.ts)。用翔安自己的地形、路网、入口、可站立表面、碰撞、场景和相机表替换思明内容。玩家视角与沙盘共用位置和来源 ID。

- 保留“厦大漫游”名称，在校区选择、分享标题和地图显示“翔安校区”。核对校徽图标使用许可和各尺寸效果。支持 `/`、`/?place=…&angle=…`、`/campus?mode=sandbox&topic=…` 与旧式 `/campus.html` 跳转，检查参数保留和无效地点回退。
- 桌面点击画布后锁定指针，移动鼠标转动视角，第一次 Esc 释放指针，再按 Esc 才打开地图。按钮、弹窗、触控拖动与摇杆独立处理。初始校门可驾驶跑车，绿底新能源牌“闽D·168888”。验证 WASD、E 上下车、F 起飞或降落、B 切换动力飞行模式。
- 起降略带前倾和水平速度，近地平滑减速。跳伞降落先脱离动力载具，只有人和伞，接地收伞转步行。伞不可选作载具。逐栋测试真实屋顶的高度、边缘、桅杆、复飞和读档。按翔安实景检查廊下与下穿路段的净空、双向骑行和上层碰撞，不照搬芙蓉隧道。
- 学习[存档同步](../../../../source-code/frontend-web-ux/src/pages/home/persistence.ts)。初始读取慢时仍能看场景，避免默认状态覆盖旧档。验证重试、冲突、写入成功但响应丢失、离线恢复。检查跨校区不会误读坐标或覆盖存档。
- 按[画质判定](../../../../source-code/frontend-web-ux/src/shared/quality.ts)由 JS 自动为桌面选高画质，为手机和平板降低像素预算、阴影和远景细节。保留相同道路、碰撞和可达性。测试 iPad 桌面标识与触屏笔记本。用实例化、分区加载、远近层级和资源去重减小开销，优先出生点或直达目的地，避免阻塞首次操作。

## 验证与交付

以下命令用于**新服务已实现并登记后**，从仓库根目录运行。确保新服务的 `build:dev` 包含类型、格式、构建、单测和产物检查。根目录的 `dev`、`test`、`start` 可能仍默认指向思明。

```sh
export WORLD_XMU_DATA_DIRECTORY="$(mktemp -d)"
export WORLD_XMU_XIANGAN_DATA_DIRECTORY="$(mktemp -d)"
bun run build:plan
bun run build --service world-xmu-xiangan
bun run build:dev
bun run --cwd services/world-xmu-xiangan test:e2e
bun run --cwd services/world-xmu test:e2e quality.e2e.ts flight.e2e.ts persistence.e2e.ts
```

确认计划中两个服务各出现一次。用 `bun run --cwd services/world-xmu-xiangan dev` 检查新端口和 API 身份，再独立验证构建产物。Chrome 与移动触控各走一次校门到院系、湖岸、屋顶、存档恢复和沙盘选取。Mac 可用 iOS Simulator 的 Safari 复查横竖屏、安全区和触控。记录设备、网络、冷缓存的首帧和可操作时间、传输字节、帧耗时、内存、资源错误与同机位前后图。按改动补充思明回归。分别列出自动化、目视与尚未覆盖的检查。

## 有上线委托时

- Nginx 直接提供 `dist/client/` 的静态 HTML、JS、CSS 和模型，HTML 只保留启动入口与必要元数据。Bun 只处理 API，禁止 SSR。工作站生成并校验 Brotli、gzip 与资源清单，静态文件缺失应返回真实 404。页面缓存与带版本资源分开。
- 先读仓库 `nginx-routing/README.md`。当前 `deployment/scripts/package-release.ts`、`send-release.py`、`receive-release.py`、`activate-release.sh` 和 `deploy-production.sh` 含思明专用的服务名、文件清单或目标检查。先为翔安适配并测试选定服务的打包、接收、激活和失败回滚，不能直接把新提交交给思明发布脚本。用服务各自的版本目录、运行用户和数据路径。
- 只在工作站检出源码、安装项目依赖、生成模型、测试、构建、压缩和打包。发布前检查干净提交、目标仓库、正常快进及线上当前版本。Azure VM 只接收已验证产物，核验散列和当前版本，切换版本并检查健康，失败回退。保留存档与旧版。若传输或激活结果不确定，先查 `/api/version` 与实际链接再决定是否重试。
- 分别验证 HTTPS、`/api/health` 的服务名、`/api/version` 的提交、JS 与模型实际下载、两端实玩和存档。监控按主机核对 CPU、内存、磁盘与进程，已有主机无需重复注册。发布和 GitHub 推送分别留证。
- 如需访问统计，按[前端入口](../../../../source-code/frontend-web-ux/src/shared/telemetry.ts)只在正式域名的 `/`、`/campus` 每次页面访问加载一次，尊重 DNT。Nginx 单独转发 `/_telemetry/client.js`、`/_telemetry/config`、`/_telemetry/v2/track`。在获准维护的 `leikunx-website` 中检查 `services/analytics/source-code/backend-service/sites.json` 与 `nginx-routing/nginx/conf.d/leikunx-telemetry.conf` 的新站点和来源许可。不发送查询串、片段或存档。用正常页面访问依次检查采集请求、接收数及[七日看板](https://analytics.leikunx.com/?timeRange=7d)入库结果。看板列出站名时仍可能没有数据。
