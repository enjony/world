# 玩家反馈

游戏右上角的对话气泡打开[反馈窗口](https://world-xmu.leikunx.com/?feedback=1)。填写内容时游戏暂停，关闭后可以继续。文字会公开，勿填写个人信息。可以取消附上游戏地点。手机横屏输入时，空间不足会折叠选项。点「收起键盘」可核对分类、正文和游戏地点。关闭窗口后未提交的文字保留在当前页面，刷新时清空。

[玩家反馈页](https://world-issues.leikunx.com/)按新到旧列出本服务的所有公开反馈。可按类型和处理状态筛选，用关键词、游戏地点或 `#编号` 搜索。提交后点击编号，可以复制单条链接。此页显示游戏内的提交记录，与 GitHub Issues 分开。

## 本地验证

在本服务目录运行 `bun run dev`，访问[游戏内反馈](http://127.0.0.1:5298/?feedback=1)和[本地列表](http://127.0.0.1:5298/issues.html)。开发和预览把同源 API 转发给 Bun。生产环境由 Nginx 提供静态页面，列表域名仅允许读取反馈。首次加载游戏不请求列表或表单。没有轮询，点击刷新可查看新反馈。

```sh
bun test source-code/backend-service/tests/issues.test.ts
bun run test:e2e feedback.e2e.ts issue-board.e2e.ts
```

浏览器测试仅在隔离的本地服务执行。覆盖桌面与触屏的按钮位置、输入时暂停、提交流程、详情链接、文字转义、筛选以及回执丢失后安全重试。覆盖横屏输入时的可见区域变化和键盘收起后的草稿。另在隔离数据库写入 21 条带独立标识的反馈，模拟翻页中断并重试，检查每个编号只出现一次。在横竖屏阅读 600 字长文时，正文可独立滚动，关闭和底部操作按钮始终可见。公网验收只读页面和接口，用无效的空请求确认写入路径拒绝空内容。

## API

| 方法和路径               | 行为                                                                                                                                                            |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/submit_issue` | 在游戏域名提交 JSON，首次成功返回 201 和 `{issue}`，相同提交重试返回 200 和原编号。                                                                             |
| `GET /api/issues`        | 返回 `items`、`counts`、`nextCursor`。按编号降序，支持 `category`、`status`、`q`、`limit` 和 `cursor`。每页默认 20 条，最多 50 条。把返回的非空游标传给下一页。 |
| `GET /api/issues/{id}`   | 返回 `{issue}`。不存在或已隐藏时返回 404。                                                                                                                      |

提交内容为 `category`、`message`、`scene`、`receipt`。前端为每次新提交生成 UUID v4，网络中断时沿用同一个编号。相同编号提交不同内容会返回 409。短时间重复提交可能返回 429。分类和长度校验见[共享定义](../source-code/backend-service/issue-types.ts)。时间戳使用 Unix 秒，页面以北京时间显示。状态数量基于当前关键词和类型，切换状态标签保留其他筛选。

公开字段只有序号、分类、描述、可选游戏地名、处理状态、创建与更新时间。只按纯文本显示。请求不包含存档、游戏坐标、设备资料、网页参数或联系方式字段。服务端不保存用户 IP 到反馈数据库。Nginx 使用客户端地址做短期限流。内容校验不保证识别所有个人信息。

## 数据和维护

反馈位于服务数据目录的 `issues.sqlite`，与 `game.sqlite` 分开。发布和回退都不替换它。线上数据目录是 `/var/lib/world-xmu`，备份时使用 SQLite 备份接口。

只有获授权的维护人员才能通过本地数据库更新状态或隐藏含有个人信息的反馈。没有开放编辑或删除 API。在维护环境中先核对编号、数据库路径和当前状态，在事务中只更新目标行。以下参数化语句分别用于改变状态和可见性。绑定 `status` 为 `open`、`progress` 或 `resolved`。绑定 `hidden` 为 1 隐藏，0 恢复。检查恰好更新一行后提交。

```sql
UPDATE issues SET status = :status, updated_at = unixepoch()
WHERE id = :id AND status = :previous_status AND hidden = 0;

UPDATE issues SET hidden = :hidden, updated_at = unixepoch()
WHERE id = :id AND hidden = :previous_hidden;
```
