# Measure work on a running page

## Start with CPU

Let the page become usable. Wait for the first wave of downloads, compilation and rendering to finish. Measure idle and active phases separately. Record conditions such as background builds or a simulator starting up. Use short windows to locate an action and repeat longer windows of 30–60 seconds for sustained load. If the device warms up only after several minutes, repeat the original duration on the same device and power mode.

Use Chrome's Task Manager under More tools. Keep the target tab visible. Identify the renderer for the dedicated test page. Record CPU with no instrumentation first. Compare a blank page, the idle view, continuous input and the same view after release. Note which processes are shared. Attribute shared GPU or browser costs cautiously.

### Process sampling on macOS and Linux

Enable the Process ID column in the browser task manager. From the skill directory, run the [Python 3 sampler](../scripts/sample-cpu.py) with the actual renderer PID in place of `12345`. Append a dedicated worker PID only if it belongs in the measurement. Supply each PID once.

```sh
python3 -I -B scripts/sample-cpu.py --seconds 30 12345
```

The sampler reads cumulative user and system CPU time for the selected PIDs using macOS `ps` or Linux `/proc`. It does not control the browser. `wallSeconds` is measured elapsed time. `cpuSecondsByPID` holds deltas. `cpuPctOfCore` is 100 times the combined CPU seconds divided by wall seconds. A full logical core is 100% and multiple cores can exceed 100%.

Record exactly which processes were included. A renderer can host multiple pages. New processes are not added automatically. Verify the process set before and after each action. Repeat if a PID changes, a counter resets or an unrelated tab shares the measured renderer. A browser group measurement and a single renderer measurement need separate baselines.

## Find the work behind the CPU reading

On a dedicated local test page, use Playwright Extension's `browser_run_code_unsafe` with `filename` set to the absolute path of [scripts/sample-runtime.js](../scripts/sample-runtime.js) in this skill. It measures the current foreground tab for about 4.5 seconds. It performs no navigation, login or input. Use a disposable page or profile because it temporarily wraps page APIs. It reports counts only. Use the CPU method above for utilization.

To sample during an action, bind the function in that file as `sample` inside a Playwright callback. The following example assumes a visible scene using W to walk. Adapt the input, selector and settling delay to the target. For a regular page, omit the canvas selector and test the actual scroll, filter or dashboard interaction.

```js
const idle = await sample(page, { canvas: "#scene" })
let moving
try {
  await page.keyboard.down("w")
  await page.waitForTimeout(350)
  moving = await sample(page, { ms: 2000, canvas: "#scene" })
} finally {
  await page.keyboard.up("w")
}
await page.waitForTimeout(2500)
const stopped = await sample(page, { canvas: "#scene" })
```

- The tool accepts HTTP(S) previews on `localhost`, `127.0.0.1` and `[::1]`. Set `ms` between 500 and 30000. The optional selector must match one canvas. Without one, the sampler aggregates existing canvases or returns `canvas: null` for a DOM-only page.
- `rafCallbacks` counts animation callbacks scheduled through the temporary wrapper. `domMutations` counts DOM mutation records. `runningAnimations` counts active document animations at the start and end. `longTasks` counts reported long tasks, with `null` for missing support. Repeated short callbacks can consume a core without producing any long tasks.
- `webgl` and `canvas2d` count intercepted drawing calls. `framesInRAF` groups draws by animation timestamp. `outsideRAF` includes event-driven drawing and work scheduled before instrumentation. Compare `fpsInRAF`, `p95GapMs` and `maxGapMs` only when there are enough frames. Inspect `startBuffers` and `endBuffers` for quality recovery.
- The sampler uses one timer and schedules no animation loop. It restores its hooks on completion or error. Repeat if the tab becomes hidden or a canvas changes. Check background behavior separately with trusted `visibilitychange`, `pagehide` and `pageshow` events. A focus loss alone may leave the document visible.
- Cached API references, worker rendering, OffscreenCanvas, WebGPU, frames, CSS compositing and some draw methods can escape these counters. Exercise a known interaction first. If it visibly works but produces no expected signal, use the relevant renderer's counters or a Performance trace. Turn off instrumentation before comparing final CPU readings.

## A measured Zhangzhou example

One historical pair used Chrome 159 on the same Mac at 1512 × 982 and device pixel ratio 2. CPU covered the isolated Chrome process group. These short measurements illustrate how to interpret signals. Establish a fresh baseline on each device.

| Phase | Original | Optimized |
| --- | ---: | ---: |
| Rendered frames in 4.5 seconds at rest | 271 | 0 |
| Idle CPU, percent of one logical core | 25.3% | 0.3% |
| Walking CPU over 4.2 seconds | 30.1% | 19.7% |
| Walking presentation rate | 59.9 fps | 30 fps |
| Rendered frames in 3.2 seconds after coasting | 192 | 0 |
| Animation callbacks in 2 seconds of idle help | 120 | 0 |

The old help screen already made zero 3D draws, yet scheduled about 60 callbacks every second. Scheduling on changes removed the empty callbacks. The walking view used fewer pixels while moving and restored full quality when it settled. A second successful input, actual displacement and restored buffer size ruled out a frozen scene. See the [scene checks](threejs.md).
