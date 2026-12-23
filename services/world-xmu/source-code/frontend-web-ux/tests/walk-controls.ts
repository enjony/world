import { expect, type Page } from "@playwright/test";
import type { Front } from "../src/pages/home/public-places";

export async function walkControls(page: Page, frame: Front, touch: boolean) {
  const session = touch ? await page.context().newCDPSession(page) : undefined;
  // Read progress in the local entrance frame. Use only ordinary keyboard
  // or touch input. Never set the position, clock, facing, or floor in-page.
  return async function move(key: "w" | "a" | "s" | "d", to: number, perspective = false) {
    const lateral = key === "a" || key === "d";
    const sign = key === "d" || key === "s" ? 1 : -1;
    if (session) {
      const b = await page.locator("#stick").boundingBox();
      const x = b!.x + b!.width / 2,
        y = b!.y + b!.height / 2;
      // Use a half tilt on the short crossing, as a player lining up
      // with the return flight would. A full throw can overrun the turn
      // while the next touch event is being dispatched on slow GPUs.
      const delta = sign * b!.width * (lateral ? 0.17 : 0.38);
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y, id: 1 }],
      });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x + (lateral ? delta : 0), y: y + (lateral ? 0 : delta), id: 1 }],
      });
      if (perspective) {
        const box = (await page.locator("#perspective").boundingBox())!;
        const button = { id: 2, x: box.x + box.width / 2, y: box.y + box.height / 2 };
        const held = { x: x + (lateral ? delta : 0), y: y + (lateral ? 0 : delta), id: 1 };
        await session.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [held, button],
        });
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [button] });
      }
    } else await page.keyboard.down(key);
    try {
      if (perspective) {
        if (!session) await page.keyboard.press("v");
        await page.waitForFunction(() => window.game.roomView && window.game.speed > 0, null, {
          timeout: 3500,
        });
      }
      await page.waitForFunction(
        ({ frame: f, to, sign, lateral }) => {
          const p = window.game.player,
            dx = p.x - f.x,
            dz = p.z - f.z;
          const c = Math.cos(f.yaw),
            s = Math.sin(f.yaw);
          return ((lateral ? dx * c - dz * s : dx * s + dz * c) - to) * sign >= -0.24;
        },
        { frame, to, sign, lateral },
        { timeout: 25000 },
      );
    } finally {
      if (session)
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      else await page.keyboard.up(key);
    }
    await page.waitForFunction(() => window.game.speed === 0);
    const end = await page.evaluate(
      ({ f, lateral }) => {
        const p = window.game.player,
          dx = p.x - f.x,
          dz = p.z - f.z;
        return lateral
          ? dx * Math.cos(f.yaw) - dz * Math.sin(f.yaw)
          : dx * Math.sin(f.yaw) + dz * Math.cos(f.yaw);
      },
      { f: frame, lateral },
    );
    expect(Math.abs(end - to)).toBeLessThan(1);
  };
}
