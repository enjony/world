import { expect, test, type Page } from "@playwright/test";
import { saveKey } from "../src/journey";
import { wings } from "../src/survey";

const scene = (page: Page) => page.locator("#scene");
const view = async (page: Page) =>
  (await scene(page).getAttribute("data-view"))!.split(",").map(Number);
const button = (page: Page, action: string) => page.locator('[data-action="' + action + '"]');
const mark = async (page: Page) =>
  page.evaluate(() => performance.getEntriesByName("campus-interactive")[0]?.startTime);
const inspect = (page: Page) => new URL(page.url()).searchParams;
const saved = (page: Page) => page.evaluate((key) => localStorage.getItem(key), saveKey);
const pose = (page: Page) => scene(page).evaluate((c) => JSON.parse(c.dataset.pose!) as number[]);

async function enter(page: Page, params = "") {
  await page.goto("/sky-view?inspect&prefetch=0" + params);
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
  await expect(page.locator("#atlas")).toBeVisible();
  expect(await mark(page)).toBeGreaterThan(0);
}
async function drag(
  page: Page,
  x: number,
  y: number,
  dx: number,
  dy: number,
  button: "left" | "right" = "left",
) {
  await page.mouse.move(x, y);
  await page.mouse.down({ button });
  await page.mouse.move(x + dx, y + dy, { steps: 10 });
  await page.mouse.up({ button });
  await page.waitForTimeout(200);
}

test("direct views share the camera, selection, layers and links without touching a saved walk", async ({
  page,
  context,
}) => {
  const api: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/save")) api.push(r.url());
  });
  await page.goto("/?inspect&prefetch=0&place=lotus");
  await expect(page.locator("#game")).toBeVisible();
  const at = await pose(page);
  await enter(page, "&place=library&angle=2");
  const before = await saved(page);
  expect(JSON.parse(before!).x).toBeCloseTo(at[0]!);
  await expect(page.locator("#white")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#wing-id")).toHaveText("library");
  await expect(page.locator("#estimate")).toContainText("约 50.7 米");
  await expect(page.locator("#angles")).toHaveValue("2");
  const initial = await view(page);
  await drag(page, 745, 380, 127, 31);
  const rotated = await view(page);
  expect(rotated[3]).not.toBe(initial[3]);
  expect(rotated[4]).not.toBe(initial[4]);
  await drag(page, 735, 380, 46, -50, "right");
  const panned = await view(page);
  expect(panned.slice(0, 3)).not.toEqual(rotated.slice(0, 3));
  expect(panned.slice(3)).toEqual(rotated.slice(3));
  await page.keyboard.down("Shift");
  await drag(page, 745, 380, -25, -11);
  await page.keyboard.up("Shift");
  const shifted = await view(page);
  expect(shifted.slice(0, 3)).not.toEqual(panned.slice(0, 3));
  expect(shifted.slice(3)).toEqual(panned.slice(3));
  await page.mouse.wheel(0, -135);
  await expect.poll(async () => (await view(page))[5]).toBeGreaterThan(shifted[5]!);
  await page.waitForTimeout(180);
  const lens = await view(page);
  await page.locator("#color").click();
  await expect(scene(page)).toHaveAttribute("data-model", "sandbox");
  expect(await view(page)).toEqual(lens);
  await page.locator("#trees").click();
  await page.locator("#labels").click();
  await page.locator("#cutaway").click();
  await expect(page.locator("#marks button:visible")).toHaveCount(0);
  await page.locator("#white").click();
  await expect(scene(page)).toHaveAttribute("data-model", "whitebox");
  expect(await view(page)).toEqual(lens);
  expect(inspect(page).get("mode")).toBe("whitebox");
  await page.locator("#color").click();
  await context.grantPermissions(["clipboard-write", "clipboard-read"]);
  await button(page, "copy").click();
  await expect(page.locator("#toast")).toContainText("已复制");
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(page.url());
  const copy = new URL(link);
  expect(copy.searchParams.get("mode")).toBe("sandbox");
  expect(copy.searchParams.get("place")).toBe("library");
  expect(copy.searchParams.get("angle")).toBe("2");
  expect(copy.searchParams.get("trees")).toBe("0");
  expect(copy.searchParams.get("labels")).toBe("0");
  expect(copy.searchParams.get("cut")).toBe("1");
  await page.reload();
  await expect(scene(page)).toHaveAttribute("data-model", "sandbox");
  expect(await view(page)).toEqual(lens);
  await expect(page.locator("#selected h2")).toHaveText("图书馆");
  await expect(page.locator("#trees")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#cutaway")).toHaveAttribute("aria-pressed", "true");
  expect(await saved(page)).toBe(before);
  await button(page, "back").click();
  await expect(page.locator("#game")).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/");
  expect([...inspect(page).keys()]).toEqual(["inspect", "prefetch"]);
  expect((await pose(page)).slice(0, 3)).toEqual(at.slice(0, 3));
  expect(await saved(page)).toBe(before);
  expect(api).toEqual([]);
});

test("keyboard navigation, alias and district filters, topics and gate viewpoints", async ({
  page,
}) => {
  await enter(page, "&mode=sandbox");
  await page.keyboard.press("/");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const search = page.locator("#search");
  await search.fill("操场");
  await expect(page.locator("#places button")).toHaveCount(2);
  await page.locator("#area").selectOption("北区");
  await page.locator("#category").selectOption("运动");
  await expect(page.locator("#places button")).toHaveCount(1);
  await search.press("m");
  await expect(search).toHaveValue("操场m");
  await expect(page.locator("#results")).toContainText("未找到");
  await button(page, "resetSearch").click();
  await expect(page.locator("#area")).toHaveValue("");
  await search.fill("理工楼");
  await search.press("Enter");
  await expect(page.locator("#selected h2")).toHaveText("理工大楼");
  await expect(dialog).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.locator("#selected")).toBeHidden();
  await page.locator("#topics").selectOption("axis");
  await button(page, "next").click();
  await expect(page.locator("#selected h2")).toHaveText("镜池");
  expect(inspect(page).get("topic")).toBe("axis");
  await page.reload();
  await expect(page.locator("#topics")).toHaveValue("axis");
  await expect(page.locator("#selected h2")).toHaveText("镜池");
  await button(page, "previous").click();
  await expect(page.locator("#selected h2")).toHaveText("正大门");
  await page.locator("#gateBrowse").click();
  await expect(page.locator("#places button")).toHaveCount(1);
  await search.fill("主校门");
  await page.getByRole("button", { name: "查看正大门" }).click();
  await page.locator("#angles").selectOption("2");
  await expect(page.locator("#angles")).toHaveValue("2");
  expect(inspect(page).get("angle")).toBe("2");
  const old = await view(page);
  await page.locator("#north").click();
  await expect.poll(async () => (await view(page))[3]).toBeCloseTo(Math.PI / 2, 4);
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await view(page))[2]).not.toBe(old[2]);
  await page.keyboard.press("=");
  await expect.poll(async () => (await view(page))[5]).toBeGreaterThan(old[5]!);
  await page.keyboard.press("-");
  await expect.poll(async () => (await view(page))[5]).toBeCloseTo(old[5]!, 4);
  await button(page, "visit").click();
  await expect(page.locator("#game")).toBeVisible();
  const at = await pose(page);
  expect(at[2]).toBeCloseTo(133);
  expect(at[3]).toBeCloseTo(Math.PI);
  await page.keyboard.down("w");
  await expect.poll(async () => (await pose(page))[2]).toBeGreaterThan(133.55);
  await page.keyboard.up("w");
});

for (const mode of ["whitebox", "sandbox"]) {
  test(mode + " picks a rendered roof and leaves the courtyard open", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await enter(
      page,
      "&labels=0&view=0,0,-8,0,1.570796,6" + (mode === "sandbox" ? "&mode=sandbox" : ""),
    );
    const box = await page.evaluate(() => {
      const box = (id: string) => document.querySelector(id)!.getBoundingClientRect();
      const right = box("#layers").left - 8;
      const left = Math.max(10, innerWidth - right - 49);
      const head = box("#campus-head");
      const top = head.bottom + (box("#pickers").bottom - head.bottom) * 0.32;
      const floor = box("#credit").top - 10;
      const bottom = floor - Math.min(box("#summary").height + 10, (floor - top) * 0.18);
      return { x: (left + right) / 2, y: (top + bottom) / 2 };
    });
    await page.mouse.click(box.x, box.y);
    await expect(page.locator("#wing-id")).toHaveText("library");
    expect(inspect(page).get("building")).toBe("library");
    await button(page, "clear").click();
    await expect(page.locator("#selected")).toBeHidden();
    await page.waitForTimeout(90);
    await page.mouse.click(box.x, box.y - 22 * 6);
    await expect(page.locator("#selected h2")).toHaveText("地图选点");
    expect(inspect(page).get("building")).toBeNull();
    const link = page.url();
    await page.goto(link + "&reload=1");
    await expect(page.locator("#selected h2")).toHaveText("地图选点");
    await button(page, "visit").click();
    await expect(page.locator("#game")).toBeVisible();
    const at = await pose(page);
    expect(at[0]).toBeCloseTo(0, 0);
    expect(at[2]).toBeCloseTo(-30, 0);
  });

  test(
    mode + " cold and repeat visits only use shared assets, sleep after first gesture and recover",
    async ({ page }) => {
      const paths: string[] = [];
      page.on("request", (r) => {
        const path = new URL(r.url()).pathname;
        if (
          /\.webp$|\/(cover|finishes|chart|walk|lotus|bicycle|exhibits|recreation|relief|routes)-|\/api\/save/.test(
            path,
          )
        )
          paths.push(path);
      });
      await page.addInitScript(() => {
        const proto = WebGL2RenderingContext.prototype;
        const original = proto.drawElementsInstanced;
        let submissions = 0;
        proto.drawElementsInstanced = function (...args) {
          if (this.canvas instanceof HTMLCanvasElement && this.canvas.id === "scene") submissions++;
          return original.apply(this, args);
        };
        Object.defineProperty(window, "submissions", { get: () => submissions });
      });
      const draws = () => page.evaluate(() => Reflect.get(window, "submissions") as number);
      await page.goto("/sky-view?inspect" + (mode === "sandbox" ? "&mode=sandbox" : ""));
      await expect(scene(page)).toHaveAttribute("data-model", mode);
      const first = await draws();
      expect(first).toBeGreaterThan(0);
      await page.waitForTimeout(580);
      expect(await draws()).toBe(first);
      await drag(page, 620, 340, 90, -37);
      const after = await draws();
      expect(after).toBeGreaterThan(first);
      await page.waitForTimeout(560);
      expect(await draws()).toBe(after);
      await expect(page.locator("#selected")).toBeHidden();
      await page.goto("/sky-view?inspect&repeat" + (mode === "sandbox" ? "&mode=sandbox" : ""));
      await expect(scene(page)).toHaveAttribute("data-model", mode);
      const reuse = await page.evaluate(() => {
        const assets = (
          performance.getEntriesByType("resource") as PerformanceResourceTiming[]
        ).filter((r) => r.name.includes("/assets/"));
        return { all: assets.length, cached: assets.filter((r) => r.transferSize === 0).length };
      });
      expect(reuse.all).toBeGreaterThan(10);
      expect(reuse.cached).toBe(reuse.all);
      expect(paths).toEqual([]);
      expect(await saved(page)).toBeNull();
    },
  );
}

test("bad query parameters cannot teleport the player or break the orbit", async ({ page }) => {
  await enter(
    page,
    "&mode=bogus&topic=bad&building=unknown&gate=invalid&place=bogus&angle=NaN&view=1,0,NaN,0,0,1&point=9999,1234",
  );
  await expect(scene(page)).toHaveAttribute("data-model", "whitebox");
  await expect(page.locator("#selected")).toBeHidden();
  expect((await view(page)).every(Number.isFinite)).toBe(true);
  expect([...inspect(page).keys()]).toEqual(["inspect", "prefetch"]);
  await page.locator("#plan").click();
  await expect.poll(async () => (await view(page))[4]).toBeCloseTo(Math.PI / 2, 4);
  await page.locator("#lake").click();
  await expect(page.locator("#selected h2")).toHaveText("湖畔荷塘");
  await page
    .locator("#featured")
    .selectOption("wing-" + wings.find((w) => w.id === "biochem-1")!.id);
  await expect(page.locator("#wing-id")).toHaveText("biochem-1");
  await button(page, "visit").click();
  await expect(page.locator("#game")).toBeVisible();
  const original = await pose(page);
  await page.keyboard.down("w");
  await expect
    .poll(async () => {
      const next = await pose(page);
      return Math.hypot(next[0]! - original[0]!, next[2]! - original[2]!);
    })
    .toBeGreaterThan(0.4);
  await page.keyboard.up("w");
});

test.describe("campus touch", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  for (const mode of ["whitebox", "sandbox"])
    test(
      mode + " supports label drags, two-finger pan and a cancelled tap without false picks",
      async ({ page }) => {
        await enter(page, mode === "sandbox" ? "&mode=sandbox" : "");
        const dev = await page.context().newCDPSession(page);
        const touch = (
          type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
          points: number[][],
        ) =>
          dev.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: points.map(([x, y], i) => ({ x: x!, y: y!, id: i + 1 })),
          });
        const original = await view(page);
        const pin = page.locator("#marks button[aria-label=图书馆]");
        const box = (await pin.boundingBox())!;
        const x = box.x + box.width * 0.5,
          y = box.y + box.height * 0.5;
        await touch("touchStart", [[x, y]]);
        await touch("touchMove", [[x + 38, y - 30]]);
        await touch("touchMove", [[x + 77, y - 42]]);
        await touch("touchEnd", []);
        await expect.poll(async () => (await view(page))[3]).not.toBe(original[3]);
        await expect(page.locator("#selected")).toBeHidden();
        const start = await view(page);
        await touch("touchStart", [
          [88, 435],
          [209, 437],
        ]);
        await touch("touchMove", [
          [113, 420],
          [234, 422],
        ]);
        await touch("touchEnd", []);
        await expect
          .poll(async () => (await view(page)).slice(0, 3))
          .not.toEqual(start.slice(0, 3));
        expect((await view(page)).slice(3)).toEqual(start.slice(3));
        await touch("touchStart", [[140, 390]]);
        await touch("touchCancel", []);
        await page.waitForTimeout(240);
        await expect(page.locator("#selected")).toBeHidden();
        await page.locator("#overview").tap();
        await pin.tap();
        await expect(page.locator("#selected h2")).toHaveText("图书馆");
        await expect.poll(async () => (await view(page))[5]).toBeGreaterThan(1);
        const camera = await view(page);
        await page.locator(mode === "whitebox" ? "#color" : "#white").tap();
        await expect(scene(page)).toHaveAttribute(
          "data-model",
          mode === "whitebox" ? "sandbox" : "whitebox",
        );
        expect(await view(page)).toEqual(camera);
        for (const [width, height] of [
          [390, 844],
          [852, 393],
          [320, 568],
        ] as const) {
          await page.setViewportSize({ width, height });
          await expect(button(page, "visit")).toBeInViewport({ ratio: 0.95 });
          await expect(button(page, "clear")).toBeInViewport({ ratio: 0.95 });
          const wrapped = await page
            .locator("#layers button:visible")
            .evaluateAll((buttons) => buttons.some((b) => b.scrollHeight > b.clientHeight + 1));
          expect(wrapped).toBe(false);
        }
        await button(page, "visit").tap();
        await expect(page.locator("#location")).toHaveText("图书馆");
        const before = await pose(page);
        await page.keyboard.down("w");
        await expect.poll(async () => (await pose(page))[2]).toBeLessThan(before[2]! - 0.5);
        await page.keyboard.up("w");
      },
    );
});

test("a delayed drawing respects a newer choice, survives a resize and restores its own share link", async ({
  page,
}) => {
  let release!: () => void;
  let requested!: () => void;
  let hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  let started = new Promise<void>((resolve) => {
    requested = resolve;
  });
  await page.route("**/assets/finishes-0-*.bin", async (route) => {
    requested();
    await hold;
    await route.continue();
  });
  await enter(page);
  await button(page, "drawing").click();
  await started;
  await page.locator("#featured").selectOption("library");
  release();
  await expect(page.locator("#transfer")).toBeHidden();
  await expect(scene(page)).toHaveAttribute("data-model", "whitebox");
  await expect(page.locator("#selected h2")).toHaveText("图书馆");
  expect(inspect(page).has("drawing")).toBe(false);

  hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  started = new Promise<void>((resolve) => {
    requested = resolve;
  });
  await enter(page, "&mode=sandbox&drawing=1");
  await started;
  await page.setViewportSize({ width: 920, height: 635 });
  await page.waitForFunction(() => innerWidth === 920);
  await page.evaluate(() => new Promise<void>((ok) => requestAnimationFrame(() => ok())));
  release();
  await expect(scene(page)).toHaveAttribute("data-model", "drawing");
  await drag(page, 523, 320, 60, 25);
  const camera = await view(page);
  expect(inspect(page).get("drawing")).toBe("1");
  await page.reload();
  await expect(scene(page)).toHaveAttribute("data-model", "drawing");
  expect(await view(page)).toEqual(camera);
  await button(page, "exitDrawing").click();
  await expect(scene(page)).toHaveAttribute("data-model", "sandbox");
  expect(inspect(page).has("drawing")).toBe(false);
  expect(await saved(page)).toBeNull();
});

test("copy from the in-game map works without clipboard access and leaves the game URL alone", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await page.goto("/?prefetch=0");
  await expect(page.locator("#game")).toBeVisible();
  await page.keyboard.press("m");
  await page.locator("#featured").selectOption("lotus");
  const address = page.url();
  let link = "";
  page.once("dialog", async (prompt) => {
    link = prompt.defaultValue();
    await prompt.dismiss();
  });
  await button(page, "copy").click();
  expect(new URL(link).pathname).toBe("/sky-view");
  expect(new URL(link).searchParams.get("place")).toBe("lotus");
  expect(new URL(link).searchParams.get("mode")).toBe("sandbox");
  expect(page.url()).toBe(address);
  await page.keyboard.press("m");
  await expect(page.locator("#location")).toHaveText("正大门");
});
