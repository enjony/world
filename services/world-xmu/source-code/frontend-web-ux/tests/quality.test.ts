import { test, expect } from "bun:test";
import { contextOptions, qualityTier, renderRatio } from "../src/shared/quality";

test("desktop browsers start high without any GPU or browser allowlist", () => {
  for (const userAgent of [
    "Mozilla/5.0 (Macintosh) Version/26.0 Safari/605.1.15",
    "Mozilla/5.0 (X11; Linux x86_64) Firefox/148.0",
    "Mozilla/5.0 (Windows NT 10.0) Chrome/150 Edg/150",
    "",
  ]) {
    const device = { userAgent, maxTouchPoints: 0 };
    expect(qualityTier(device, null)).toBe("high");
    expect(qualityTier(device, "high")).toBe("high");
    expect(qualityTier(device, "balanced")).toBe("balanced");
  }
  expect(qualityTier({ userAgent: "Windows", maxTouchPoints: 10 }, null)).toBe("high");
});

test("mobile and tablet devices keep the lightweight tier even on desktop links", () => {
  for (const device of [
    { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)", maxTouchPoints: 5 },
    { userAgent: "Mozilla/5.0 (iPad; CPU OS 18_0)", maxTouchPoints: 5 },
    { userAgent: "Mozilla/5.0 (Macintosh) Version/26.0", maxTouchPoints: 5 },
    { userAgent: "Mozilla/5.0 (Linux; Android 16)", maxTouchPoints: 0 },
    { userAgent: "", maxTouchPoints: 1, userAgentData: { mobile: true } },
    { userAgent: "", maxTouchPoints: 5, userAgentData: { mobile: false, platform: "Android" } },
  ]) {
    for (const choice of [null, "high", "balanced"])
      expect(qualityTier(device, choice)).toBe("mobile");
  }
  expect(qualityTier({ userAgent: "Linux", maxTouchPoints: 5 }, null, true)).toBe("mobile");
  expect(qualityTier({ userAgent: "Linux", maxTouchPoints: 0 }, null, true)).toBe("high");
});

test("mobile rendering budgets have the same limits after rotation", () => {
  expect(contextOptions("mobile").antialias).toBe(false);
  expect(contextOptions("high").antialias).toBe(true);
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [1366, 1024],
    [1024, 1366],
  ] as const) {
    const ratio = renderRatio("mobile", width, height, 3);
    expect(ratio).toBeLessThanOrEqual(1.34);
    expect(ratio * ratio * width * height).toBeLessThanOrEqual(820001);
    expect(ratio).toBeLessThan(renderRatio("high", width, height, 3));
  }
});
