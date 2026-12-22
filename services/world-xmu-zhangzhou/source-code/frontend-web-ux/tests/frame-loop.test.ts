import { expect, test } from "bun:test";
import { nextFrame } from "../src/frame-loop";

test("slightly early display refreshes keep a steady 30 fps instead of alternating 50 and 17 ms", () => {
  for (const hz of [60, 90, 120]) {
    const times: number[] = [];
    let due = 0;
    for (let i = 0; i < hz * 10; i++) {
      const t = 2300 + (1000 * i) / hz + [0, 0.7, -1.8, 0.8, -0.6, -1.45, 0.12][i % 7]!;
      const next = nextFrame(t, due, 30);
      if (next === undefined) continue;
      due = next;
      times.push(t);
    }
    expect(times.length).toBe(300);
    const intervals = times.slice(1).map((t, i) => t - times[i]!);
    expect(Math.min(...intervals)).toBeGreaterThan(30);
    expect(Math.max(...intervals)).toBeLessThan(37);
    expect(due).toBeCloseTo(12300, 5);
  }
});
test("late frames rebase cleanly and 60 fps remains available on high refresh screens", () => {
  const afterSkip = nextFrame(150, 100 + 1000 / 30, 30)!;
  expect(afterSkip).toBeCloseTo(150 + 1000 / 30, 6);
  expect(nextFrame(166.66, afterSkip, 30)).toBeUndefined();
  expect(nextFrame(3000, afterSkip, 30)).toBeCloseTo(3000 + 1000 / 30, 6);
  for (const refresh of [60, 90, 120, 144]) {
    let due = 0,
      submitted = 0;
    for (let i = 0; i < refresh * 10; i++) {
      const next = nextFrame(100 + (i * 1000) / refresh, due, 60);
      if (next !== undefined) {
        due = next;
        submitted++;
      }
    }
    expect(submitted, refresh + " Hz").toBe(600);
  }
});
