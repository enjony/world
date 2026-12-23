# 新建 World 场景的建模流程

默认使用 [Sculta](https://github.com/wrong-nebula/sculta/tree/v0.4.7) 离线建模，浏览器用 Three.js。现有服务按原工程维护，保留源模型。由各服务锁定开发依赖 `sculta-3d`，不修改根包或用户全局配置。漳州项目可参考 `services/world-xmu-zhangzhou/` 下的 `models/campus.sculta`、`source-code/sculta/compile.ts` 和 `source-code/sculta/tests/mcp.ts`。

## 重建与复核

若项目已有漳州服务，可在仓库根目录执行以下命令，使用 Bun 1.4.2 和 Node 22+。

```sh
cd services/world-xmu-zhangzhou
bun install --frozen-lockfile
bun run models
bun run test:mcp
bun test source-code/sculta
```

在新服务里用 `bun add -d --exact sculta-3d@0.4.7`。按自己的地面控制点、楼层数和入口净空编辑 `models/*.sculta`。脚本和测试分别放 `source-code/sculta/` 和其 `tests/`。保持源码、测量数据、浏览器用的 GLB 分开。下例在服务目录中运行，按实际文件名替换路径。

```sh
OUT="$(mktemp -d)"
bun run sculta eval --strict --scene --json --out "$OUT/preview.glb" --draw "$OUT/views.svg" models/campus.sculta
bun run sculta lint --strict --scene --json models/campus.sculta
```

`--draw` 可选，输出正、右、顶和轴测线图，适合核对装配尺寸。用浏览器或 GLB 读取器重开模型。纯 `inst` 装配的 JSON 可能显示 `parts: {}`，应逐个核对 GLB 网格节点的名称与世界变换。0.4.7 的 WASM 命令行用 `lint` 查接触，核对 `clean`、`findings` 和 `contacts`，有问题时也可能返回退出码 0。`inspect` 用于下方 MCP 会话。

- 使用米制和稳定零件名。Sculta 中 Z 向上，GLB 已转换为 Y 向上，坐标为 `[x,z,-y]`。导入后核对尺寸和轴向，避免二次旋转。
- CLI 默认只导出最后一个零件。多部件用 `--scene`，MCP 用 `scene: true`，WASM 会话用 `exportSceneBytes("glb")`。零件库里的原点可重合，在实例布局完成后再验实际接触。
- 保留严格模式。核对水密性、法线方向、退化面、开边、尺寸、建筑 ID 和导出节点。布尔失败时修切刀或轮廓。走动、飞行、地形、材质和加载继续在浏览器验证。只在离线工具中使用 MCP。

## 用同一份模型验证 Cycles 和网页画面

1. 导出完整场景的 GLB，另存可编辑的 Sculta 源文件。Blender 中用「文件 → 导入 → glTF 2.0」导入 GLB，保留法线。清除默认立方体，检查根节点的世界变换、实例数、总三角形数、底面标高和三轴跨度。在「渲染属性」选 Cycles，布置相机、地面和灯光，按 F12 出图。复杂的节点材质、灯光和程序化构件历史需要单独保存。
2. 颜色先看文件里的线性 `baseColorFactor`。Sculta 0.4.7 的 `mat(color=…)` 接受归一化的 sRGB，而直接给 Blender 节点的 Base Color 赋值时要用线性 RGB。选一块有颜色的墙面核对两个导出值，再比较光照。统一相机、曝光、材质响应、采样、阴影和色彩管理。用单面材质看屋檐底部、拱脚和背面。
3. 想知道哪套工具更适合创作时，给两位作者相同的原图、地图、尺寸和时间，分别从头做。匿名比较轮廓、可辨认的细节、美感、侧背和连接，评分后再揭晓工具和面数。共用造型脚本只适合验证交换格式与导出成本。
4. 分开记录离线导出进程的峰值内存、GLB 传输量、解码后的顶点与索引字节、浏览器绘制次数和帧间隔。Cycles 用于离线复核。最终游戏用 Three.js 验收，按[本地绘制检查](rendering.md)复测冷开、移动、停止和唤醒。

## 通过 MCP 建模

支持 stdio 的客户端可使用以下配置，将路径替换成安装依赖后本机服务目录的绝对路径。无需配置个人客户端也能用上面的测试跑完协议。

```json
{
  "mcpServers": {
    "sculta": {
      "command": "node",
      "args": ["/absolute/path/to/service/node_modules/sculta-3d/bin/sculta-mcp.mjs"]
    }
  }
}
```

也可使用校验过的原生发行包里的 `sculta-mcp`，此时直接把可执行文件的绝对路径作为 `command`，清空 `args`。工作目录选专用临时目录。客户端初始化后按 `tools/list` 给出的 schema 调用 `tools/call`。

1. 调 `eval`，参数为 `{"code":"pier = box(0.68,0.68,4,z0=0) | bevel(vertical,0.05)\ncap = box(0.9,0.9,0.24,z0=4)","strict":true,"scene":true,"out":["pier.glb"]}`。
2. 调 `tx`，用 `{"action":"checkpoint","tag":"gate"}` 保存现场。再用 `eval` 尝试调整，`inspect` 配 `{"lint":true}` 检查接触，用 `{"part":"pier"}` 查单件。
3. 调 `tx`，用 `{"action":"rollback","tag":"gate"}` 回退。调用 `export` 并传 `{"scene":true,"path":"restored.glb"}` 重新导出，比较文件与零件。回退会话不会自动还原已写出的文件。把确认过的命令存回可重建源码。

## Rattle 和 sculta-rattle

- [Rattle](https://github.com/anthropics/rattle/tree/main/rattle) 是带契约和证明的语言及编译器。上游研究预览面向 x86-64 Linux、AVX2 和 Bazelisk，首次自举建议 32 GiB 内存。按[上游说明](https://github.com/anthropics/rattle/blob/main/rattle/README.md)在对应环境准备 gcc、rustup 与 Cargo。在 `rattle/` 下执行 `(cd ../antt && rustup target add x86_64-unknown-linux-musl)`、`./bootstrap.sh`，用 `echo hello | bazel run //tests/programs/cat` 和 `bazel test //tests/runner/stack:stack_test` 验证。`--unproved` 跳过证明，避免对不受信任的代码使用预览编译器。
- [sculta-rattle](https://github.com/ShuaixinHuang/sculta-rattle) 是独立工具。Mac ARM64 可核对 [desktop-7](https://github.com/ShuaixinHuang/sculta-rattle/releases/tag/desktop-7) 校验和后执行 `./sculta-rattle frustum 15 10 10 1 3 > roof.obj`。参数为底宽、底深、顶宽、顶深和高。源码路径可运行 `make test`、`build/sculta-rattle box 40 24 12 > box.obj`。这两条路径使用 Rust 兼容构建。原生 Rattle 另在符合要求的 Linux 上先 `make compiler-doctor`，再 `make native-check`。
- sculta-rattle 的 MCP 另需在其仓库用 Python 3.10+ 创建 `.venv`，安装 `tools/requirements-mcp.txt`，运行 `make` 和 `.venv/bin/python tests/mcp_stdio.py`。服务命令为 `.venv/bin/python tools/sculta_mcp.py --output-dir /absolute/dedicated/models`，参数按工具区分，例如 `sculta_pipe` 用 `{"outer_radius":12,"inner_radius":9,"height":30,"segments":96,"format":"stl"}`。这套协议与原版的四个工具不通用。
- 新 World 项目优先原版的原因是能直接批量导出带名称的 GLB、离线重建并验证多部件回滚。在工具链、坐标转换或导出语义变化时，重新执行上述检查，再决定是否升级。
