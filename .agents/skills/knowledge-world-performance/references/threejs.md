# Let the scene rest when movement stops

Identify the service, entry point, action, device, and effects that must keep running. Read `AGENTS.md` and the service tests. Test locally by default with a separate browser and save directory. Test the public site only when the user asks. Performance testing does not authorize deployment.

## Find which work can stop

From the same camera position, test idle time, continuous forward motion, coasting after key release, opening the map, leaving help open, resuming input, and returning from the background. For each phase record elapsed seconds, page visibility, canvas pixel dimensions, browser CPU, animation callbacks, draw calls, rendered frames per second, and the 95th percentile (P95) of frame intervals. Verify that the first frame is visible and the player actually moves after input.

Use the [bundled sampling guide](sampling.md) to count WebGL draws on an isolated test page. Group shadows, reflections, and the main view by animation timestamp. Count draws outside animation callbacks separately. Divide the change in CPU time for the same browser process group by wall time. At 100%, the group uses one full logical core.

| Observation | Check first |
| --- | --- |
| Camera and player are still, but drawing continues at the display refresh rate | Look for a loop that always requests another frame or updates triggered by water, flags, sky, or tiny easing changes. |
| Drawing has stopped, but callbacks are frequent | Check for duplicate loops, input polling on every frame, timers, or repeated HUD writes to the DOM. |
| Few draws and callbacks, but high CPU | Inspect main thread and worker traces for polling, decoding, audio, saves, or activity in other processes. |
| Dropped frames only during motion | Time simulation, collisions, scene traversal, shadows, and extra render passes separately. Adjust one pixel or detail setting at a time. |
| Slow first entry or first map opening | Use the [loading checks](#when-the-first-action-is-sometimes-slow) to separate downloads, decoding, first upload, and a return with cached resources. |

## When the first action is sometimes slow

Measure browser launch, navigation to first frame, first effective input, and CPU after settling separately. Use the same build, viewport, network limits, and cache settings for cold starts. Start a fresh browser each time. Test dragging, first zoom, and walking from separate cold pages. Verify input by checking a change in heading, scale, or position.

Keep timed-out samples. Use Navigation Timing for document completion and Resource Timing for the first scripts and last required resource. Align these events with long tasks on the main thread, the first WebGL draw, and the ready marker. Network and CPU work can overlap. Equal byte counts can still hide time spent waiting in a queue or decoding.

Record concurrent work such as builds and simulator startup. When load drops, repeat the same actions one at a time with the original thresholds. Report the range and number of misses for both sets. One faster run cannot explain an earlier delay. If long pauses persist under stable conditions, use the timeline to identify and retest the slow stage.

## When high-resolution assets arrive

Repeat the same cold walk with default prefetch and with prefetch disabled. Find the longest frame and align it with the resource timeline. Check texture upload, decoding, and first draw. A good P95 can hide a single long frame.

Time texture decode, the first use of each texture and the longest frame separately. WebGL call duration may include driver waits. It cannot measure GPU time directly. Keep a usable texture until a higher resolution one is ready. Ignore stale results after a scene change. Retest color, transparency and shadows.

If uploading the whole sky is costly, try applying the sharper version on the frame when motion stops. Verify both frame rate modes, photos, and recovery from the background. Repeat the same actions after an on-demand model swap. Compare building wings, positions, draw counts, and caching.

## Decide when each action wakes and stops the loop

1. **Give one scheduler control of the next frame.** Register input listeners outside the loop. Mark the scene for redraw when it changes. Request `requestAnimationFrame` only while visible and with no callback pending. Clear the handle on entry. Avoid running independent rAF and `renderer.setAnimationLoop` loops together.
2. **Separate simulation from presentation.** Use timestamps to pace drawing on high refresh rate screens. Use fixed steps for movement, collision, and animation. Limit accumulated time per update and clear the remainder on pause. Zhangzhou keeps physics at 60 steps per second, targets 30 fps in power-saving mode, and offers 60 fps for smoother motion. Choose settings using gameplay and measurements. Compare travel over equal times and input response.
3. **Decide separately whether to update and draw.** After key release, finish coasting, automatic takeoff and landing, camera easing, daylight transitions, and map zoom. Snap to the target once the remaining difference is invisible. Let pathfinding and timers advance as needed. Submit 3D draws only when the picture changes. Once the scene settles, stop requesting frames and avoid an idle timer loop.
4. **Keep necessary motion.** Pause decorative animation when idle if gameplay allows. Keep live matches, moving obstacles, and video running as needed. Request a refresh when a model, texture, or guide arrives asynchronously.

| Event | Expected behavior |
| --- | --- |
| Keyboard, mouse, joystick, touch steering, wheel, or map zoom | Wake on the first input. Combine events into one pending callback. |
| Key release, end of zoom, or quality change | Finish the motion, draw one sharp frame, then stop repeated drawing. |
| Resize, rotation, teleport, closing a dialog, or load completion | Update the viewport and camera and redraw the new state. Allow a retry after a load failure. |
| Blur, hidden page, or leaving the page | Clear input on blur. When hidden or on `pagehide`, cancel pending frames, reset the clock, and save essential progress according to service rules. |
| Visible again or `pageshow` | Check size and state. Wake using the current time. Skip simulation time spent in the background and check for stuck keys. |

## Limit the pixel count during motion

Keep the camera and action fixed. Compare frame time before and after changing the render size. If cost rises with pixel count, try a smaller drawing buffer while moving in power-saving mode. With positive CSS dimensions, calculate a pixel ratio up to the device limit.

```js
const ratio = Math.min(dprLimit, Math.sqrt(pixelBudget / (cssWidth * cssHeight)));
```

Update the drawing buffer and related render targets only when dimensions or mode change. Keep CSS layout, camera aspect, and touch coordinates aligned. Use the still-image budget for a stopped scene, the map, and photos. Compare fine lines, distant views, text, reflections, and photos. Avoid rapid switching near the speed threshold.

If a smaller buffer barely helps, inspect collision queries, matrix updates, and repeated shadows or reflections. Before caching static results, list which camera, lighting, model, and material changes require a refresh. Test one major change at a time and keep a way to restore the original quality.

## Test the campus overview and walk separately

Follow the [overview measurements](sampling.md). Open `/sky-view` and `/sky-view?mode=sandbox` directly in fresh pages. Use `/sky-view?mode=whitebox` to check the default model, selected button, and viewpoint. In each view, drag, release, wait, and drag again. Verify a real heading change, restored sharpness, and no further idle draws or empty callbacks after the camera settles. The browser refresh rate can hide 30 fps presentation or duplicate draws.

Mark the map for redraw only when the camera, layer, selection, viewport, or asynchronous resources change. After a gesture, draw the final frame, update the link, and stop. Copying a link, changing modes, looking at the map, or taking a photo must preserve progress in another tab. Check the corner buttons, heading, scale, first touch, and ability to walk after returning to the same spot. Repeat on a cold page and on a return visit. Compare the first visible frame, first effective gesture and cached asset reuse.

In a static overview, one `OrbitControls` gesture can emit several `change` events per frame. Update the camera on every input, schedule a single draw, and limit submissions by timestamp. Siming rotates at about 30 fps, restores full still resolution 150 ms after the last input, and uses full resolution immediately for a photo. Stop drawing at zoom limits and update the scale only when zoom changes. Test a pinch starting on a label, a frozen tab, and the second input after returning.

### Check for work that accumulates

Toggle models ten times in the same tab without changing the camera. Let each settle. After both are warm, compare event listener counts, requests for the same assets, CPU and idle draw counts. Allow genuinely new detail to load. Verify that swapping models releases superseded textures, geometry and subscriptions. Compare the second and tenth switch at the same viewpoint. Retest the first gesture after the last swap.

Switch between first and third person without moving the player. Check camera easing, collision against a nearby wall, character animation and a return to full quality. Preserve the final pose and stop updating it once motion and transitions end. Async costume and camera changes should each wake a sleeping scene. Check walking saves separately from a map or photo session.

## Verify and hand off

- In `services/world-xmu-zhangzhou/source-code/frontend-web-ux/`, see scheduling in `src/frame-loop.ts`, `tick` and pause in `main.ts`, `inMotion` in `journey.ts`, input clearing in `input.ts`, and `resolution` in `world.ts`. Reuse the three cases in `tests/power.e2e.ts`. Check each other service's own ready state, loop, and controls.
- Confirm a successful draw before measuring the increase at rest. Check wake-up by key and touch, timer progress, reopening saves, and separate settings per service. Compare canvas sizes during motion and after stopping, 30 and 60 fps modes, and collision results on the same route. Revert and retest the affected change if the game freezes, loses input, stays blurry, or travels a different distance.
- Use simulated events for handler logic. Also verify `document.visibilityState` during a real hide event. Record draw counts and positions when frozen and restored. A headless tab switch may only cause blur. State whether mobile results came from hardware, a simulator, or desktop touch emulation.
- Report scene, version, device, sample duration, before and after readings, failures, and untested cases. CPU measurements cannot tell you the fan speed. Keep raw logs in a private test folder.
