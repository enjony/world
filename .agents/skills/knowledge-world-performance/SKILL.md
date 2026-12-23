---
name: knowledge-world-performance
description: Diagnose sustained browser CPU use, heat, noisy fans and battery drain while a web page runs. Use for idle pages, dashboards, animation loops, Canvas, maps and Three.js games. Measure work at rest, during interaction and after returning from the background.
---

# Reduce CPU use on a running web page

Start with the page and action that make the device run hot. Identify what must stay live, such as a call, alert, playing video or moving obstacle. Preserve first input, visual quality, data freshness and saved state. This skill works independently on an existing page.

## Reproduce the load

1. Read the target project's guidance and relevant tests. Use a dedicated local tab and isolated data by default. Follow the user's browser preference. Test a public site only when requested. Performance checks grant no deployment authority.
2. Confirm visible content and a working interaction. Separate startup, model decoding and shader compilation from sustained cost. Keep the device, power mode, browser, build mode, viewport, zoom, scene and cache conditions comparable. Check a production build if hot reload contributes noise.
3. Follow the [sampling guide and measured example](references/sampling.md). Record foreground idle, repeated input, settling after release, a second input, true backgrounding and return. For each phase record the actual duration, visibility and effect. Measure CPU with the [process sampler](scripts/sample-cpu.py) or browser task manager. Use the [Playwright Extension sampler](scripts/sample-runtime.js) on a local test page to locate frame callbacks, DOM updates, drawing and long tasks.
4. Record a Performance trace of the busiest interval. Check main thread, workers, layout, paint and compositing. Sort Bottom-up by self time and inspect the call stack of the largest repeated cost. Change one major factor at a time. Alternate baseline and candidate runs and retain failed samples.

## Follow the evidence

| Observation | First experiment |
| --- | --- |
| Motion has ended but frame callbacks follow display refresh | Identify who requests the next frame. Disable one decorative loop at a time and check for competing schedulers. |
| No frame callbacks but periodic DOM changes | Align timers, network polling and component commits with each update. Skip identical values. |
| CPU rises after each view change | Open and close the same view repeatedly. Compare active subscriptions, timers, event listeners, requests and retained objects after each cycle. |
| Few draws or DOM changes but CPU stays high | Check workers, repeated parsing, media, web sockets, background tabs and browser extensions. Compare a clean profile and inspect the precise hot function. |
| The machine still heats up with modest CPU | Check GPU load, composited animations, large filters, video and other applications. Compare the same view with one optional effect paused. |
| Only scrolling, dragging or walking is expensive | Separate event processing, layout, simulation, draw submissions and pixel cost. Look for a single long frame when high-resolution assets arrive. |

## Stop work at its source

- **Timers and data.** Derive the displayed value from timestamps and update at the precision the user can see. Schedule the next poll after completion to avoid overlapping requests. Pause optional refreshes when hidden and reconcile once on return. Keep time-sensitive events working.
- **Components and layout.** Narrow state subscriptions and skip unchanged props or DOM writes. Collect the latest scroll or pointer position, batch reads before writes and avoid resize feedback loops. Virtualize long lists when offscreen elements dominate layout. Disconnect observers, subscriptions and stale requests on teardown.
- **Animation and lifecycle.** Redraw charts when data, size or viewpoint changes. Pause decorative animation outside the viewport. Check CSS animations and media separately from JavaScript. On hide or `pagehide`, suspend optional work, clear held inputs and reset elapsed time. On return or `pageshow`, sync current state once. Verify repeated navigation creates no duplicate loops.
- **WebGL and interactive worlds.** Use [the Three.js scheduling and quality guide](references/threejs.md) to separate simulation from presentation, coalesce requests, finish easing, restore full detail on the last frame and then sleep. Test walking and map gestures separately. Check asynchronous updates, settings and camera changes as wake-up sources.

## Accept the change

Compare CPU over equivalent windows with instrumentation disabled. Require a visible, responsive page before interpreting zero draws. A static scene should settle without repeated draws or empty callbacks. Document intentional ongoing work and its frequency. Recheck CPU even when drawing stops.

Repeat the first click, touch and keyboard action, scrolling, background return and critical state changes. Check for missed input, stale data, visual degradation or duplicate requests. For motion, compare distance, frame interval P95 and the longest frame. Roll back a change that freezes essential behavior or fails to restore quality.

For heat or fan complaints, repeat the original workload long enough for symptoms to appear. Report before and after readings, measurement scope, remaining activity and untested conditions. Distinguish CPU, energy, measured temperatures, fan speeds and subjective noise. Report only what was observed.

## Evolution Contract

Keep individual results in the local task record. Separate ideas from verified guidance. Update this skill after an independent repeat confirms an improvement or a stable safety or operating constraint. In the [maintenance log](references/evolution-log.md), record the trigger, exact change, evidence, scope, and when to revert. Validate new guidance before using it again. This skill grants no extra permissions.
