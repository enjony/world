import { test, expect } from "bun:test";
import { qualityTier } from "../src/pages/home/quality";
test("high-end desktop rendering and mobile protection", () => {
  expect(
    qualityTier("Chrome/150", 0, "ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)", null),
  ).toBe("high");
  expect(qualityTier("Chrome/150 Edg/150", 0, "NVIDIA GeForce RTX 5070", null)).toBe("high");
  expect(qualityTier("Chrome/150", 0, "AMD Radeon RX 7900", null)).toBe("high");
  expect(qualityTier("Chrome/150", 0, "Intel UHD Graphics", null)).toBe("balanced");
  expect(qualityTier("Chrome/150", 0, "Apple M4 Pro", "balanced")).toBe("balanced");
  expect(qualityTier("Mozilla/5.0 (Macintosh) Version/26.0", 5, "Apple GPU", "high")).toBe(
    "mobile",
  );
  expect(qualityTier("Chrome/150 Android", 1, "Adreno", "high")).toBe("mobile");
});
