import { expect, test } from "@playwright/test";

const projector = /\/headlamps(?:\.ts|-[\w-]+\.js)(?:\?.*)?$/;

for (const mobile of [false, true]) {
  test.describe(mobile ? "phone lights" : "desktop lights", () => {
    test.use({
      hasTouch: mobile,
      isMobile: mobile,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    });
    test("light the road only while using a ground vehicle in the dark", async ({ page }) => {
      test.setTimeout(65000);
      const world = page.locator("#world");
      const press = (id: string, key: string) =>
        mobile ? page.locator("#" + id).tap() : page.keyboard.press(key);
      async function hour() {
        if (mobile) await page.locator("#pause").tap();
        await press("hour", "n");
      }
      const lamps = (state: string) =>
        expect(world).toHaveAttribute("data-headlights", state, { timeout: 15000 });
      let loads = 0;
      page.on("request", (r) => {
        if (projector.test(r.url())) loads++;
      });
      await page.goto("/");
      await expect(world).toHaveAttribute("data-travel", "walk");
      await press("enter", "e");
      await expect(world).toHaveAttribute("data-travel", "car");
      await lamps("off");
      await press("enter", "e");
      await hour();
      await hour();
      await expect(page.locator("#hour")).toContainText("夜景");
      await lamps("off");
      expect(loads).toBe(0);
      await press("enter", "e");
      await lamps("low");
      await hour();
      await lamps("off");
      await hour();
      await lamps("off");
      await hour();
      await lamps("low");
      await press("enter", "e");
      await lamps("off");
      await press("bike", "b");
      await lamps("low");
      await press("flight", "f");
      await expect(world).toHaveAttribute("data-travel", "wing");
      await lamps("off");
      expect(loads).toBe(1);
      expect(await page.pageErrors()).toEqual([]);
    });
  });
}

test("the rider can dismount or fly before a delayed light arrives", async ({ page }) => {
  const world = page.locator("#world");
  let resume!: () => void;
  const wait = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route(projector, async (route) => {
    await wait;
    await route.continue();
  });
  await page.goto("/");
  await expect(world).toHaveAttribute("data-travel", "walk");
  await page.keyboard.press("n");
  const request = page.waitForRequest(projector);
  await page.keyboard.press("b");
  try {
    await request;
    await expect(world).toHaveAttribute("data-headlights", "loading");
    await page.keyboard.press("f");
    await expect(world).toHaveAttribute("data-travel", "wing");
  } finally {
    resume();
  }
  await page.waitForFunction(() => window.game.height > 12);
  await expect(world).toHaveAttribute("data-headlights", "off");
  await page.keyboard.press("Escape");
  await page.locator("#reset").click();
  await expect(world).toHaveAttribute("data-travel", "walk");
  await expect(world).toHaveAttribute("data-headlights", "off");
  expect(await page.pageErrors()).toEqual([]);
});

for (const mobile of [false, true]) {
  test.describe(mobile ? "phone beam" : "desktop beam", () => {
    const width = mobile ? 390 : 1280,
      height = mobile ? 844 : 800;
    test.use({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    test("the dipped beam actually reaches the lane in front of the gate", async ({ page }) => {
      test.setTimeout(65000);
      const world = page.locator("#world");
      let release!: () => void;
      const hold = new Promise<void>((r) => (release = r));
      await page.route(projector, async (route) => {
        await hold;
        await route.continue();
      });
      // A successful shader link alone cannot catch a shadow texture which
      // reports every patch of tarmac as occluded. Compare the same viewpoint.
      async function road() {
        const clip = {
          x: Math.floor(0.47 * width),
          y: Math.floor(0.485 * height),
          width: Math.ceil(0.06 * width),
          height: Math.ceil(0.035 * height),
        };
        const png = await page.screenshot({ clip });
        return page.evaluate(async (data) => {
          const file = await fetch("data:image/png;base64," + data);
          const image = await createImageBitmap(await file.blob());
          const canvas = document.createElement("canvas");
          const w = (canvas.width = image.width),
            h = (canvas.height = image.height);
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(image, 0, 0);
          image.close();
          const px = ctx.getImageData(0, 0, w, h).data;
          const luma = [];
          for (let i = 0; i < px.length; i += 4)
            luma.push(px[i]! * 0.2126 + px[i + 1]! * 0.7152 + px[i + 2]! * 0.0722);
          return luma.sort((a, b) => a - b)[Math.floor(luma.length / 2)]!;
        }, png.toString("base64"));
      }
      await page.goto("/");
      await expect(world).toHaveAttribute("data-travel", "walk", { timeout: 20000 });
      await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 30000 });
      await page.keyboard.press("n");
      await page.keyboard.press("n");
      await expect(page.locator("#notice")).toBeHidden();
      await page.keyboard.press("e");
      let before: number;
      try {
        await expect(world).toHaveAttribute("data-headlights", "loading");
        before = await road();
      } finally {
        release();
      }
      await expect(world).toHaveAttribute("data-headlights", "low", { timeout: 15000 });
      await expect.poll(road).toBeGreaterThan(before + 17);
      await expect(page.locator("#speed")).toHaveText("0");
      expect(await page.pageErrors()).toEqual([]);
    });
  });
}

test("when the optional headlights cannot load, steering and dismount still work", async ({
  page,
}) => {
  const world = page.locator("#world");
  await page.route(projector, (route) => route.abort("failed"));
  await page.goto("/");
  await expect(world).toHaveAttribute("data-travel", "walk");
  await page.keyboard.press("n");
  await page.keyboard.press("e");
  await expect(world).toHaveAttribute("data-headlights", "error");
  await page.keyboard.down("w");
  await page.keyboard.down("d");
  await page.waitForFunction(
    () => window.game.driving && window.game.speed > 1 && window.game.steer > 0.1,
  );
  await page.keyboard.up("d");
  await page.keyboard.up("w");
  await page.keyboard.down("Space");
  await page.waitForFunction(() => window.game.speed === 0);
  await page.keyboard.up("Space");
  await page.keyboard.press("e");
  await expect(world).toHaveAttribute("data-travel", "walk");
  await expect(world).toHaveAttribute("data-headlights", "off");
  expect(await page.pageErrors()).toEqual([]);
});
