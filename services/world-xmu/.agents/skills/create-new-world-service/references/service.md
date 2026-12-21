# 独立服务与按场景交付

### 只搭建一条完整路线所需的东西

1. 在仓库根目录运行 `bun run build:plan`，核对目录、主机名与端口。用 `services/world-<slug>` 和同名 Bun 包，自有 `package.json`、`bun.lock`、`tsconfig.json`。沿用 `source-code/{frontend-web-ux,backend-service,development-automation}` 分工和各自的 `tests/`。离线建模、原始数据和说明分别放 `source-code/blender/`、`models/`、`data/` 和 `not-code/`。首次在新包内 `bun install`，之后用 `bun install --frozen-lockfile`。仅将确实跨服务复用的代码提到 `services-libraries/`。
2. 用自己的地图原点、水位、模型、存档校验、入口、分包清单和地名。检查构建脚本、HTML、图标、分享链接、版权、API、测试中的旧服务标识。保留主游戏、直达地点与沙盘的一致坐标。让新服务能独立冷启动，不能读取思明的构建目录。
3. 在 `nginx-routing/production.json` 配置唯一的 hostname、port、unit、data、staticRoot、health、originVariable 及 `mode: api`。同步站点、启用链接、systemd、清单测试与根 README。开发、API 和 Playwright 用独立端口组。服务专属的环境变量、数据库、存档键、cookie 和 schema 版本防止串档。Nginx 直出 HTML、JS、模型与预压缩文件，入口和固定文件名重新验证，内容哈希文件长缓存，缺失资产返回 404。仅 `/api/` 转发本机 Bun，无 SSR。登记不等于开通域名或变更云主机。
4. 从根目录复查 `bun run build:plan`，用 `bun run --cwd services/<name> dev` 分别启动两端服务，核对 `/api/health` 和 `/api/version`，完成同一路线的键鼠与触屏验证。使用临时数据目录，思明为 `WORLD_XMU_DATA_DIRECTORY`。运行 `bun run --cwd services/<name> test:e2e` 和受影响的兄弟服务用例。根默认 `dev` 可能仍指向思明。新服务的 `build:dev` 要含类型、格式、构建、单测和产物检查。

### 新增按需模型时

在本机核对构建后的实际文件名。Vite 导入的 GLB 带哈希，`public/` 文件保留原名。对照[打包器](../../../../../../deployment/scripts/package-release.ts)和[接收器](../../../../../../deployment/scripts/receive-release.py)的允许清单，逐项验证源文件、产物和两种解压结果。参考[公交模型用例](../../../../../../deployment/scripts/tests/package-release.test.ts)，测试缺件、重复、内容不符和无关文件。用实际网址检查原文件、Brotli 和 gzip 的 `Cache-Control` 与 `Vary`，实测延迟加载、重访和失败重试。

### 只有本次授权发布时

- 按完成的场景分批。先看[发布与回退手册](../../../../../../nginx-routing/README.md)，逐一检查 `deployment/scripts/` 的服务选择、产物白名单、接收、激活和回退。思明专用脚本不能直接发布另一个服务。先在本机测试目标选择和失败回退。确认仓库、当前分支、远端和线上 SHA，保留他人工作，普通快进推送。文档或技能变更无需切换游戏版本。
- 在工作站做 `bun run build:dev`、[预压缩实测](performance.md)、打包与摘要验证。发布前检查 VM 最近负载，繁忙时推迟切换。主机只收验过的产物，限制激活任务 CPU，核对基线、散列与版本目录后原子切换，保留旧版和独立数据。超时先查询实际版本与激活结果，避免重复操作。健康失败按手册回退。复查 CPU 的时间窗，区分任务限额和整机实测。
- 确认公网 HTTPS、服务身份、`/api/version` 提交、HTML 入口资源字节、压缩、404，重新从无缓存浏览器实际进入场景并操作。GitHub、线上版本、两端实玩分别留证。监控针对主机，已有采集器无需重复安装。
- 若接入统计，核对 `src/shared/telemetry.ts`、正式域名、Nginx `/_telemetry/` 转发和统计服务允许的站点。尊重 DNT，避免发送存档或 URL 参数。用一次获准的真实访问核对发出、接收、时间范围和看板入库。仅有站名不能证明已有计数。
