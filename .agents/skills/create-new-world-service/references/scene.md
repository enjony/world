# 真实感从连续路线验收

### 用证据决定做什么

1. 在服务的 `not-code/` 和 `data/survey/` 找现成来源。按玩家路线列出能辨认地点、影响视线或挡路的物体，再补缺失证据。官方地图用于地名与轮廓，近期地面照用于入口、房间、阶梯朝向，俯视图用于岸线和道路，GIS 用于高差。记录 URL、采集日期与拍摄日期、朝向、许可和具体支持的判断。公开可看不等于可以打包发布。冲突保留证据，区分已确认、估算和尚不明确。
2. 统一坐标系、局部原点、米制比例、轴向、垂直基准。照片左右先标观察方向。核对至少几个分散的控制点。二维轮廓和楼层不能提供道路标高。30 米 DEM 可能包含树冠和屋面，足以约束坡向，台阶数量需照片或测量。思明案例见 [地图](../../../../services/world-xmu/not-code/siming-map.md)、[地形](../../../../services/world-xmu/not-code/terrain.md)、[短坡](../../../../services/world-xmu/not-code/small-slopes.md)。
3. 先沿路取纵剖面，再横切路缘、坡脚、平台和楼基。湖边连查水面 → 岸坡 → 步道 → 路肩 → 车道。校门到海滩要核实上下两条路的落差发生在哪里。固定出入口平台，坡地分段缓接，检查整圈楼基与地面三角面交点。保留下穿、架空层与门洞。路灯、树、栏杆也要净空检查。
4. 离线 [Blender 白模与导出](../../../../services/world-xmu/.agents/skills/handoff-world-xmu-xiangan/references/modeling.md)可复用 `city-sandbox-astra` 的合成试件。保留可编辑源文件或可重建脚本、稳定 ID 与单位。重开工程检查，加工 GLB 后在 Three.js 核对同一组入口、轮廓、朝向、材质和脚下高度。分区调入可见细节，避免把整座沙盘塞入首屏。

### 把玩家操作变成回归用例

| 易复发的体验问题 | 验证动作 | 思明 `frontend-web-ux/tests/` 范例 |
| --- | --- | --- |
| 画面漂亮却走不上去 | 地面步行与允许的车辆双向通过，逐帧检查碰撞、高差及支撑。桥面和桥下分层，核对上下入口、读档和离开。 | `foundations.test.ts`、`slopes.e2e.ts`、`reservoir-loop.e2e.ts` |
| 车辆穿桥、卡住或浮空 | 对照[上下行和临时绕行](../../../../services/world-xmu/not-code/transit.md)。沿渲染网格抽查车轮支撑、车身两侧和梁底净空。加上出生点的人和车，长时间模拟，检查每辆车能完成行程、每站有停靠、排队能消散。 | `transit.test.ts`、`transit.e2e.ts` |
| 飞行形态或降落穿模 | 略带水平速度起降。降落时脱离动力载具，只显示人和自动展开的伞，触地收伞并步行。核对屋顶边缘、复飞、读档。 | `flight.e2e.ts`、`rooftops.e2e.ts` |
| 键鼠和触控打架 | 点击场景锁定鼠标，第一次 Esc 释放，再按打开地图。控件不抢视角。手机检查拖动、按钮和横竖屏。 | `pointer-lock.e2e.ts`、`quality.e2e.ts` |
| 菜单能搜到，但到达后空无一物 | 从地图原始分类逐一核对[地点、别名和例外](../../../../services/world-xmu/not-code/siming-map.md#地点核对)，含非建筑、服务点、历史活动和重复编号。独立原表与游戏目录双向比对。删除实体但保留菜单和步行点，测试应失败。双档完整载入后核对模型、碰撞、落点、地名和[反馈](../../../../services/world-xmu/not-code/feedback.md)，在手机上复走。 | [提取与检查](../../../../services/world-xmu/source-code/terrain/siming-places.py)、`siming-coverage.test.ts`、`bird-view.e2e.ts`、`feedback.e2e.ts` |
| 鸟瞰、地面与地图对不上 | 同一地点从分享链接、搜索、传送、沙盘和读档到达。近景和鸟瞰用固定姿态复拍对比，验证低画质没有丢失路和碰撞。 | `bird-view.e2e.ts`、`teleport.e2e.ts`、`views.e2e.ts` |

新服务只继承适用的交互和验收方法。思明专属的地点、跑车号牌和航线由当地证据及本次需求决定。
