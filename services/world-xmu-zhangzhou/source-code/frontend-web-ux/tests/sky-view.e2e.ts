import { expect, test, type Page } from "@playwright/test";
import { saveKey } from "../src/journey";

const action = (page: Page, name: string) => page.locator('[data-action="' + name + '"]');
const model = (page: Page) => page.locator("#scene");
const view = async (page: Page) =>
  (await model(page).getAttribute("data-view"))!.split(",").map(Number);

async function reachable(page: Page, selector: string) {
  await expect
    .poll(() =>
      page.locator(selector).evaluateAll((controls) =>
        controls
          .filter((button) => {
            const { left, top, right, bottom, width, height } = button.getBoundingClientRect();
            return (
              !width ||
              !height ||
              left < 0 ||
              top < 0 ||
              right > innerWidth + 1 ||
              bottom > innerHeight + 1 ||
              !button.contains(document.elementFromPoint(left + width / 2, top + height / 2))
            );
          })
          .map((button) => button.id || button.getAttribute("data-action") || button.textContent),
      ),
    )
    .toEqual([]);
}

test("the three public sky URLs, refresh and campus bookmarks preserve the actual model", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/save") errors.push(r.method() + " save");
  });
  const cases = [
    ["/sky-view", "whitebox"],
    ["/sky-view?mode=whitebox", "whitebox"],
    ["/sky-view?mode=sandbox", "sandbox"],
    ["/campus", "whitebox"],
    ["/campus?mode=sandbox&place=library&angle=2", "sandbox"],
    ["/campus.html?mode=whitebox&place=library&angle=2", "whitebox"],
  ] as const;
  for (const [path, mode] of cases) {
    const response = await page.goto(path);
    expect(response?.ok()).toBe(true);
    for (const again of [false, true]) {
      if (again) await page.reload();
      await expect(model(page)).toHaveAttribute("data-model", mode);
      await expect(page.locator("#white")).toHaveAttribute(
        "aria-pressed",
        String(mode === "whitebox"),
      );
      await expect(page.locator("#color")).toHaveAttribute(
        "aria-pressed",
        String(mode === "sandbox"),
      );
      const url = new URL(page.url());
      expect(url.pathname).toBe("/sky-view");
      if (path.startsWith("/sky-view")) expect(url.pathname + url.search).toBe(path);
      if (path.includes("library")) {
        await expect(page.locator("#angles")).toHaveValue("2");
        await expect(page.locator("#selected h2")).toHaveText("图书馆");
      }
      expect(await page.evaluate((key) => localStorage.getItem(key), saveKey)).toBeNull();
    }
  }
  expect(errors).toEqual([]);
});

test("the desktop corners open the map, pause the walk, center the view and change transport", async ({
  page,
}) => {
  await page.goto("/?inspect&prefetch=0");
  await expect(page.locator("#game")).toBeVisible();
  await reachable(page, "#game button:visible");
  const north = await page
    .locator("#mapButton")
    .evaluate((b) => b.style.getPropertyValue("--bearing"));
  const radar = page.locator("#radar");
  const image = () => radar.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const first = await image();
  await page.mouse.move(610, 360);
  await page.mouse.down();
  await page.mouse.move(730, 490, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(() => page.locator("#mapButton").evaluate((b) => b.style.getPropertyValue("--bearing")))
    .not.toBe(north);
  expect(await image()).toBe(first);
  await page.locator("#shortcuts [data-action=straight]").click();
  await expect
    .poll(async () => JSON.parse((await model(page).getAttribute("data-pose"))!)[4])
    .toBeCloseTo(0.045);
  await action(page, "audio").click();
  await expect(action(page, "audio")).toHaveAttribute("aria-pressed", "true");
  await action(page, "help").click();
  await expect(page.locator("#mapLinks a")).toHaveCount(2);
  await expect(page.locator("#frame-rate")).toHaveValue("30");
  await page.keyboard.press("Escape");
  await action(page, "ride").click();
  await expect(model(page)).toHaveAttribute("data-bicycle", "true");
  await expect.poll(image).not.toBe(first);
  await action(page, "ride").click();
  await action(page, "nearby").click();
  await expect(page.locator("#selected h2")).toHaveText("镜池");
  await action(page, "back").click();
  await page.locator("#collection").click();
  await expect(page.locator("#directory")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("m");
  await page.locator("#shortcuts [data-action=map]").click();
  await expect(model(page)).toHaveAttribute("data-model", "sandbox");
});

test.describe("sky controls on a phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  for (const mode of ["whitebox", "sandbox"]) {
    test(
      mode + " corners support single-finger pan, orbit, zoom, help and aerial photos",
      async ({ page }) => {
        await page.goto("/sky-view?mode=" + mode + "&inspect&prefetch=0");
        await expect(model(page)).toHaveAttribute("data-model", mode);
        await reachable(page, "#atlas button:visible, #atlas select:visible");
        await page.locator("#plan").tap();
        await expect.poll(async () => (await view(page))[4]).toBeCloseTo(Math.PI / 2);
        const initial = await view(page);
        await action(page, "zoomIn").tap();
        await expect.poll(async () => (await view(page))[5]).toBeGreaterThan(initial[5]!);
        await action(page, "pan").tap();
        await expect(action(page, "pan")).toHaveAttribute("aria-pressed", "true");
        const dev = await page.context().newCDPSession(page);
        async function drag() {
          for (const [type, x] of [
            ["touchStart", 130],
            ["touchMove", 160],
            ["touchMove", 190],
            ["touchEnd", 0],
          ] as const)
            await dev.send("Input.dispatchTouchEvent", {
              type,
              touchPoints: x ? [{ id: 1, x, y: 434 }] : [],
            });
        }
        const zoomed = await view(page);
        await drag();
        await expect
          .poll(async () => (await view(page)).slice(0, 3))
          .not.toEqual(zoomed.slice(0, 3));
        const panned = await view(page);
        expect(panned.slice(3)).toEqual(zoomed.slice(3));
        await expect(page.locator("#selected")).toBeHidden();
        await action(page, "orbit").tap();
        await drag();
        await expect.poll(async () => (await view(page))[3]).not.toBe(panned[3]);
        await action(page, "skyHelp").tap();
        await expect(page.locator("#sky-help")).toBeVisible();
        await page.locator("#sky-help button").tap();
        await action(page, "skyPhoto").tap();
        const image = page.locator("#postcard img");
        await expect(image).toBeVisible();
        const colors = await image.evaluate(async (img: HTMLImageElement) => {
          await img.decode();
          const c = document.createElement("canvas");
          const ctx = c.getContext("2d")!;
          ctx.drawImage(img, 0, 0, c.width, c.height);
          const pixels = ctx.getImageData(0, 0, c.width, c.height).data;
          return new Set(new Uint32Array(pixels.buffer)).size;
        });
        expect(colors).toBeGreaterThan(80);
        await page.locator("#postcard button").tap();
        await page.locator("#topics").selectOption("axis");
        for (const [width, height] of [
          [852, 324],
          [740, 298],
          [568, 320],
          [320, 568],
          [390, 844],
        ] as const) {
          await page.setViewportSize({ width, height });
          await reachable(
            page,
            "#sky-tools button, #drag-mode button, #angles, .visit-actions button:visible, #topic-steps button, #zoom button",
          );
        }
        await page.locator("#angles").selectOption("2");
        await action(page, "next").tap();
        await expect(page.locator("#selected h2")).toHaveText("镜池");
        expect(await page.evaluate((key) => localStorage.getItem(key), saveKey)).toBeNull();
      },
    );
  }
});
