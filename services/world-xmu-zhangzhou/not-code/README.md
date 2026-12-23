# 厦大漫游 · 漳州校区

从正大门出发，沿镜池两侧走到图书馆，沿湖寻找荷花。用[建筑白模](http://127.0.0.1:5300/sky-view)查楼位，在[全景沙盘](http://127.0.0.1:5300/sky-view?mode=sandbox)选地点、指路、开始主轴折返跑，或从[湖畔寻桥](http://127.0.0.1:5300/?tour=bridges)体验步行和骑行。模型参考[厦门大学漳州校区地图](https://map.xmu.edu.cn/#/home?campus=377509)和[校园风光](https://zzxq.xmu.edu.cn/xqgk/xyfg.htm)。游览范围、尺寸、材料和背面形制含推断。仅用于漫游，不能用于导航。

## 近看十五栋建筑

在[图书馆](http://127.0.0.1:5300/sky-view?mode=sandbox&building=library)和[水上音乐广场](http://127.0.0.1:5300/sky-view?mode=sandbox&building=music)切换「建筑白模」和「全景沙盘」，可从同一角度核对屋顶、立面和院落。使用「精细建筑 · 15 栋」下的选项跳转，再选机位并点「前往这里」进入漫游。按 V 切换视角，M 返回沙盘。[建筑清单与重建步骤](landmarks.md)列出每一栋的入口、参考依据、Sculta 白模、Blender 精细模型与 Cycles 出图方式。

## 本机运行

进入 `services/world-xmu-zhangzhou`，使用 Bun 1.4.2 和支持 WebGL 2 的浏览器。

```sh
bun install --frozen-lockfile
bun run dev
```

- 访问[起点](http://127.0.0.1:5300/)或[傍晚荷塘](http://127.0.0.1:5300/?place=lotus&time=dusk)。Vite 将 API 请求转发至本机 3024 端口。使用 `VITE_PORT` 和 `PORT` 可分别修改两个端口。
- 方向键或 WASD 移动，拖动视角，按住 Shift 加速。默认以第三视角看人物，按 V 或点右上角的视角按钮切换至第一视角。B 骑行，F 起降，空格上升，Q 下降。M 开关地图，T 切换光照，P 拍照，H 查看指南。
- 漫游默认使用「省电 · 30 帧」。按 H 或打开「操作与设置」可切换至「流畅 · 60 帧」。停止操作后，镜头会平稳停下并保留清晰画面，水波、旗帜等动画暂停。移动或拖动时继续播放。拍照使用静止分辨率。沙盘拖动时按设备限制像素，松手后恢复清晰度。可在同一面板选择「白鹭机甲」或「海盐橙」。帧率、人物装束和视角选项保存在当前浏览器。
- 漫游时，左上角的小地图和探索进度可分别打开沙盘和地标目录。右上角可拍照、开关音效、回正或暂停。左下角显示键位或移动摇杆，右下角可骑行、飞行和切换时间。点击最近地标可查看路线和落点。
- `/sky-view` 与 [`/sky-view?mode=whitebox`](http://127.0.0.1:5300/sky-view?mode=whitebox) 均为建筑白模。`/sky-view?mode=sandbox` 直接打开彩色沙盘。已有的 `/campus` 和 `/campus.html` 链接仍可打开，分享时改用新地址。
- 手机上拖动左侧摇杆移动，滑动右侧环顾。地图左下角可切换单指旋转与平移，双指平移和缩放。点楼、点标注或从实景索引选地点，在路面点选自定义落点。
- 位置、方向、纪念章与计时纪录在浏览器本地保存，键名为 `world-xmu-zhangzhou:walk:v1`。在白模和沙盘之间切换会保留机位。浏览地图不会改写漫游存档。更多玩法见[路线说明](play.md)。

## 构建和检查

在服务目录执行以下命令。浏览器测试使用已安装的 Google Chrome 和本机 5330 端口。构建输出在 `dist/client/`，`bun run start` 可在 3024 端口提供构建后的页面与 API，先关闭同端口的开发服务。

```sh
bun run build:dev
bun run test:mcp
bun run test:e2e
# 安装有 Xcode 与 iOS 26 模拟器时
bun run test:ios
```

构建会按内容散列拆分资源，复核每个客户端文件小于 100,000 字节，重组并比对源文件，验证 Brotli、gzip 和着色器使用的测绘数据。浏览器检查覆盖双入口、选楼与机位分享、冷启动、重复访问、按需加载、键盘计时路线、手机触控和回访恢复。冷启动与绘制检查使用[验收说明](validation.md)中的命令。加上 `?prefetch=0` 可关闭预取。仓库根目录的 `bun run build:dev` 另会检查所有登记的服务。

## 复核模型和地图

[建模说明](modeling.md)记录 Sculta 源文件和照片机位。[验收说明](validation.md)解释 398 个固定样本、计算方法和局限。游戏运行无需联网读取校方图像。

1. 可选的测绘工具使用 Node 22+ 和 Python 3.13。推荐在仓库外创建专用虚拟环境，避免把原图、生成的检查图或缓存加入提交。
2. 在服务目录执行下列命令，先把公开的 18、19 级瓦片存入同一份本机缓存。若已有对应文件，将校验并复用。需在有权使用这些资料的环境中操作。来源变化会导致检查失败，应人工复核差异。
3. 网格测试直接从浏览器渲染沙盘。重建构件或修改布局后先重建相应测绘数据，单纯检验现有版本可跳过重建步骤。

```sh
work=$(mktemp -d)
python3.13 -m venv "$work/.venv"
export PYTHON="$work/.venv/bin/python"
"$PYTHON" -m pip install -r source-code/sculta/requirements.txt
"$PYTHON" source-code/frontend-web-ux/tests/reference.py "$work/cache" --level 18
"$PYTHON" source-code/frontend-web-ux/tests/reference.py "$work/cache" --level 19
bun run test:grid --compiled --wing-threshold 0.90 --cache "$work/cache" --out "$work/check"
bun run test:review "$work/check"
```

仅重建时运行以下命令，再按顺序重跑上面的 `test:grid` 和 `test:review`。材料、远山、浏览器机位和性能复查的命令见[建模说明](modeling.md)和[验收说明](validation.md)。

```sh
bun run models
"$PYTHON" source-code/sculta/ground.py "$work/cache"
bun run survey:panels "$work/cache"
bun run build:dev
```
