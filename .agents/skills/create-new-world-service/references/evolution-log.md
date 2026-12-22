# 维护记录

仅在调整技能时查阅。保留能复现的做法，具体设备、原始日志与私有数据留在本地。

| 触发问题 | 适用做法与复核证据 | 何时撤回或重测 |
| --- | --- | --- |
| 项目大，反复从头找脚本 | 按玩家动作选一页，用已有测试重放。思明的 [首屏与行车](performance.md)在空缓存下实际按键或触屏上车。 | 入口、画质、设备档位或控制方式变化时，更新操作与判据。 |
| 主画面批次少，开车仍卡 | [细节切换测试](../../../../services/world-xmu/source-code/frontend-web-ux/tests/distance-detail.test.ts)配合同机位远近景检查。含阴影的固定视角对照中，绘制三角形数从约 1322 万降到 853 万。 | 近景、长焦、投影、屋顶或人群出现退化就恢复原细节。面数不能替代帧耗时。 |
| 移动时反复扫描全校 | [静态障碍物索引](../../../../services/world-xmu/source-code/frontend-web-ux/src/pages/home/obstacle-grid.ts)保留精确碰撞，双档与全表对照 91055 个坐标结果一致。 | 原地修改或重排障碍物时须重建索引。动态车辆另算。 |
| 新站台在开发环境正常，打包缺模型 | [打包测试](../../../../deployment/scripts/tests/package-release.test.ts)覆盖缺失、重复和错件。按[场景检查](scene.md)对照实际网格净空与三小时停站模拟。 | 改模型导出、哈希格式、车宽或路径后重新验证。 |
| 两个版本都偶尔变慢 | [对照脚本](../scripts/bench.ts)逐轮交换顺序，保留失败样本。本地限速测试与默认公网访问分开，实际记录过仅连接就超过两秒的请求。 | 更换浏览器、网络或统计口径后重设基线。不能丢弃异常样本。 |
| P95 正常仍有一次短暂停顿 | [校区切换](../../../../services/world-xmu/source-code/frontend-web-ux/src/pages/home/district-shaders.ts)预编译可见材质，用同一测试比较 `swapFrameMs`。两轮桌面和移动端对照都降低了切换长帧。 | 渲染目标、灯光或驱动变化时复测。若增加总延迟、丢失模型或影响交互，撤回预编译。 |
| 重访时带哈希的公交模型仍发请求 | [缓存测试](../../../../deployment/scripts/tests/inventory.test.ts)与本地 Nginx 均验证三种编码使用长期缓存，固定文件名仍重新验证。 | 模型哈希、压缩或打包来源改变时重测。无法保证内容变更会改名时恢复重新验证。 |
| 新服务技能在子服务内，根目录依赖链接 | 在 `world/.agents/skills/create-new-world-service/` 保存唯一一份技能。用普通文件检出验证项目入口和[测试脚本](../scripts/bench.ts)，服务内的示例按仓库相对路径引用。 | 仓库布局或技能发现规则变化时，重新核对入口、文档链接和脚本。 |
| 目录收录高尔夫练习场，现场只有树 | 旧导入只收普通球场。对所有休闲类型、院系和历史图层按来源编号记录去向。[负例](../../../../services/world-xmu/source-code/frontend-web-ux/tests/siming-coverage.test.ts)会拒绝缺分类、错站台和有目录却没有打位的场景。[两档实测](../../../../services/world-xmu/source-code/frontend-web-ux/tests/bird-view.e2e.ts)在完整场景抽样屋顶和打位。 | 校图、OSM、配准或场景变化时对照来源重新选样。未核实的区域只标示范围，避免推断实体。 |
