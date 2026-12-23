import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { azimuth, projection, px, tilt } from "../src/survey";

// An independent set of chart landmarks. Sample the finished map, with
// the canopy hidden so we can also see any lingering leaf shadows.
const approaches = [
  [-116.1, 44.5, -110.6, 59],
  [-64.3, 32, -61.1, 46.25],
  [66, 32.8, 63.3, 47.52],
  [119.2, 45.5, 114.55, 62],
] as const;

for (const touch of [false, true]) {
  test.describe(touch ? "compact academic paths" : "desktop academic paths", () => {
    const viewport = touch ? { width: 568, height: 320 } : { width: 1280, height: 720 };
    test.use({ viewport, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch });

    for (const mode of ["whitebox", "sandbox"] as const) {
      test(
        mode + " shows two brick junctions and a single path to each stair",
        async ({ page }) => {
          const zoom = touch ? 1.27 : 2.4;
          const turn = -azimuth,
            elevation = Math.PI / 2 - tilt;
          for (const side of [-1, 1]) {
            const cx = side * 79,
              cz = 32;
            const [u, v] = projection(turn, elevation).project(cx, cz);
            await page.goto(
              `/sky-view?mode=${mode}&u=${u}&v=${v}&turn=${turn}&elevation=${elevation}&zoom=${zoom}&trees=0&clean=1&prefetch=0`,
            );
            await expect(
              page.locator("body[data-ready=yes][data-map-ready=yes] #world"),
            ).toHaveAttribute("data-model", mode, { timeout: 30000 });
            const {
              data,
              info: { width, height },
            } = await sharp(await page.screenshot())
              .removeAlpha()
              .raw()
              .toBuffer({ resolveWithObject: true });
            const scale = (px * zoom * width) / viewport.width;
            // Warm clay, near-neutral granite and cool lawn stay distinct
            // in the paper palette too. Avoid exact colours at antialiased edges.
            const surface = (x: number, z: number) => {
              const i =
                3 *
                (Math.floor(height / 2 + (z - cz) * scale) * width +
                  Math.floor(width / 2 + (x - cx) * scale));
              const red = data[i]! - data[i + 1]!;
              return red < -8 ? "grass" : red > 8 ? "brick" : "stone";
            };
            const misses: string[] = [];
            function check(x: number, z: number, expected: string) {
              if (surface(x, z) !== expected)
                misses.push(expected + " at " + x.toFixed(1) + ", " + z.toFixed(1));
            }
            for (let z = 9; z <= 18; z += 0.25) {
              for (const d of [-1, 0, 1]) check(38 * side + d, z, "brick");
              if (z <= 15) for (const d of [-4, 4]) check(38 * side + d, z, "grass");
            }
            for (let x = 78; x < 110; x += 0.5)
              for (const z of [12, 14]) check(side * x, z, "grass");
            for (const [x0, z0, x1, z1] of approaches) {
              if (side * x0 < 0) continue;
              for (let i = 3; i <= 47; i++) {
                const x = x0 + ((x1 - x0) * i) / 50,
                  z = z0 + ((z1 - z0) * i) / 50;
                check(x, z, "stone");
                if (i > 26 && i < 43) for (const d of [-2.6, 2.6]) check(x + d, z, "grass");
              }
            }
            expect
              .soft(misses.slice(0, 5), `${misses.length} unexpected surfaces on side ${side}`)
              .toEqual([]);
          }
        },
      );
    }
  });
}
