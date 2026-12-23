# 星城漫游 · 长沙

[在线漫游](https://world-changsha.leikunx.com/) · [游览图](https://world-changsha.leikunx.com/map) · [建筑白模](https://world-changsha.leikunx.com/sky-view) · [全景沙盘](https://world-changsha.leikunx.com/sky-view?mode=sandbox) · [发布与回退](../../../deployment/docs/cities.md)

从杜甫江阁前的石板广场出发，走折梯登上临江露台，沿北侧楼梯回到长廊。顺湘江风光带向北走，可到坡子街和太平老街。从太平街北口沿五一大道向西上橘子洲大桥，沿匝道下到橘子洲，或继续过江到岳麓区。

这是长沙湘江两岸的一段步行场景，覆盖部分河岸、街区和橘子洲园路。桥上与桥下可以分别行走、存档和恢复。仅室外、开放亭廊与江阁露台可游览。周边街区、室内、交通和人群没有完整复建，不能用于现场导航。可查证的轮廓、推定细节和坐标误差见[地理依据](geography.md)。

## 城市鸟瞰

打开 `/sky-view` 或 `/sky-view?mode=whitebox` 查看建筑白模，打开 `/sky-view?mode=sandbox` 查看全景沙盘。顶部切换模式时保留镜头、缩放和地点，旧链接 `/white.html` 仍可用。江阁、桥面和橘子洲岸线在两个模式下共用定位。彩色沙盘才会加载园路、橘园与店铺细节。

拖动旋转，右键或按住 Shift 拖动平移，滚轮缩放。手机上用双指捏合缩放、移动平移。点击指北针使正北朝上，点击「全景鸟瞰」复位。地名栏可横向滑动。点地图标注或地名后选「进入漫游」，即可从该处出发。「返回游戏」恢复原来的步行进度。单独浏览鸟瞰不会写入步行存档。

## 四角操作

- 左上角小地图显示当前位置和朝向，点击或按 M 打开游览图。探索进度按实际抵达的地点在本机记录。
- 右上角有玩法说明、音效、视角回正（C）、暂停（Esc）和城市鸟瞰入口。在暂停菜单中切换日间和黄昏，也可以按 N。音效默认关闭。
- 左下角显示键盘提示，触屏使用摇杆。右下角可骑摩托（B）、腾云（F）、上车（点按 E），再按一次返回步行。驾驶时用 A/D 转向，腾云时拖动调整高度。空中不覆盖地面存档，请在可步行的位置降落。右下角的距离为直线距离。
- 车辆、飞行角色和音效按操作加载。白模与彩色沙盘共用定位和镜头，分别加载几何数据。

## 本机游览

在仓库根目录使用 Bun 1.4.2。

```sh
bun install --cwd services/world-changsha --frozen-lockfile
bun run --cwd services/world-changsha dev
```

[继续上次行走](http://127.0.0.1:5306/)会读取当前浏览器有效存档。[游览图](http://127.0.0.1:5306/map)可独立打开，拖动查看两岸、缩放并选择目的地。[正交白模](http://127.0.0.1:5306/sky-view)可以拖动或按方向键旋转，用滚轮、双指或加减键缩放。从玩法说明打开时，优先对准当前地标，桥下步道对应大桥，其他位置选用最近的地标。切换地标后，点「进入漫游」从选中的位置开始。白模加载失败时可在原页重试，已验证的测绘分片会保留。白模保留地理轮廓与主要高度，用简化几何显示亭廊、阁楼和桥梁。

| 湘江东岸                                                     | 老街与橘子洲                                      |
| ------------------------------------------------------------ | ------------------------------------------------- |
| [杜甫江阁](http://127.0.0.1:5306/?place=jiangge)             | [坡子街](http://127.0.0.1:5306/?place=pozi)       |
| [临江长廊](http://127.0.0.1:5306/?place=gallery)             | [太平老街](http://127.0.0.1:5306/?place=taiping)  |
| [六角亭](http://127.0.0.1:5306/?place=pavilion)              | [橘子洲大桥](http://127.0.0.1:5306/?place=bridge) |
| [江阁俯瞰](http://127.0.0.1:5306/?place=jiangge&view=aerial) | [橘子洲](http://127.0.0.1:5306/?place=island)     |

- 用 WASD 或方向键行走，按住 Shift 快走。鼠标拖动看四周，按住 Q 或 E 转向，M 开图，V 切换俯瞰。俯瞰时拖动旋转，滚轮缩放，Esc 回到地面。
- 手机用左下摇杆移动，滑动画面环顾，点「冲刺」切换快走。在俯瞰和地图里可以双指缩放。俯瞰时人物停在原位。
- 停下后，车辆滑行和升降会完成，随后水波和树叶动画暂停。再次移动、转动视角或载入新模型时更新画面。打开地图、玩法说明、暂停菜单或切到后台时，街景暂停绘制，返回后不会补算离开的时间。
- 位置与朝向保存在当前站点的 `localStorage`，键为 `world-changsha:walk:v1`。有移动才写入，每 6 秒及页面隐藏、离开时检查。直接链接优先，单纯查看链接会保留原档。遇到损坏、未知格式、非法落点或其他标签页写入，会保护原记录并提示。常规游览不请求 `/api/save`。
- 断网时可以在已加载的街区继续走。冷启动、未下载的街区或未打开过的地图需要联网。刷新后能否离线打开取决于浏览器缓存。

## 建模和来源

可编辑的 [Sculta 工程](../models/riverside.sculta)含九个构件。Sculta 0.4.7 在工作站本地检查实体封闭性、绕序、边界、退化面和尺寸，将 Z 向上工程导出为 Y 向上、以米为单位的 GLB。Three.js 把斗拱、柱础、脊饰、檐铃等构件装配到程序生成的建筑中。杜甫江阁、南厢、老街牌坊、湘江拱桥和洲上的海关公廨均按本地几何、地理数据与照片建模。江水使用实时投影反射，近处树木分枝随风摆动，远处以简化树冠和建筑轮廓显示。

四栋普通建筑直接使用 Kenney 的 [City Kit Commercial 2.1](https://kenney.nl/assets/city-kit-commercial)，原 GLB、配色纹理与 [CC0 许可](../models/kenney/License.txt)保存在 `models/kenney/`。构建时把纹理嵌入模型，保留原网格和 UV。套件仅用于填充相应地块，不代表当地楼房的真实外观。街景不依赖在线模型服务。

地图及衍生平面数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。岳麓山远景网格由 [Copernicus DEM](https://doi.org/10.5270/ESA-c5d3d65) 单独派生，许可及复算方法见[地理依据](geography.md)。

produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

## 加载与部署边界

进入游戏时只请求当前落点所需的街区、地标和渲染器。地图页在选择地点前不加载 Three.js。各街区的步行数据独立加载和重试。取消地图选点时，会停止只供本次跳转使用的测绘数据请求，步行或其他选点仍在使用的文件会继续下载。可操作后按需补入近景雕件，再以低优先级预取附近街区和模型，后台并发最多 2 个。切到后台、离线、弱网或开启省流量时暂停预取。可用 [关闭预取的入口](http://127.0.0.1:5306/?prefetch=0) 检验按需加载。

构建时按地域划分建筑数据。大文件再拆为至多 96,000 字节的带哈希文件，逐个检查所有产物和压缩副本均小于 100,000 字节，校验重组后的数据及每个预压缩副本。运行时校验长度，支持 Web Crypto 的安全上下文还会核对内容摘要。模型或测绘分片连续 30 秒没有新数据才超时，超时或损坏的分片重试时绕开缓存。详细模型尚未就绪时保留原地块外形与碰撞。

本地开发端口为 5306 和 3030。独立服务的只读接口为 [健康检查](http://127.0.0.1:5306/api/health) 和 [版本](http://127.0.0.1:5306/api/version)。仓库登记了 `world-changsha.leikunx.com`，Nginx 负责预压缩静态文件，Bun 只处理 `/api/`。工作站完成构建、压缩、模型转换与测试，发布另按仓库部署流程执行。

## 在本机验收

以下命令在本服务目录执行。先生成构建，然后启动浏览器测试。Chrome 验收会独占回环端口 5336。iOS 验收需要 macOS、Xcode 与可用的 iOS 26 或更新的模拟器运行时。脚本仅创建和删除本次测试的一次性 iPhone 17，日志列出包含 `Safari.xcresult` 的临时目录。

```sh
export WORLD_XMU_DATA_DIRECTORY="$(mktemp -d)"
export WORLD_CHANGSHA_DATA_DIRECTORY="$(mktemp -d)"
bun run models
bun run test:mcp
bun run build:dev
bun run test:e2e
bun run test:ios
```

冷启动测试和浏览器回归分开执行。在服务目录启动生产预览。

```sh
HOST=127.0.0.1 PORT=5336 bun run start
```

在另一个终端的同一目录测量 4 Mbps、100 毫秒延迟下的桌面与触控启动。每个样本使用新 Chrome 进程，逐站核对落点，分别记录首绘、加载遮罩消失、首次移动、资源传输和失败请求。步行 4 秒，按主画布颜色缓冲区的清除时间统计绘制间隔，排除水面反射等离屏渲染。触控模拟使用本机 GPU。

```sh
node source-code/frontend-web-ux/tests/cold-load.mjs http://127.0.0.1:5336/ 3
node source-code/frontend-web-ux/tests/cold-load.mjs 'http://127.0.0.1:5336/?place=bridge&prefetch=0' 1
```
