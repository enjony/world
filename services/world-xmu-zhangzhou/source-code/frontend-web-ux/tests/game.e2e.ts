import { expect, test, type Page } from "@playwright/test";

type Pose = [number, number, number, number, number];
const pose = (page: Page): Promise<Pose> =>
  page.locator("#scene").evaluate((node) => JSON.parse(node.getAttribute("data-pose")!));
const button = (page: Page, name: string) => page.locator('[data-action="' + name + '"]').first();
async function enter(page: Page, path = "/?inspect&prefetch=0") {
  await page.goto(path);
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 20000 });
  await expect(page.locator("#loading")).toBeHidden();
}
const issues = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  issues.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" || /INVALID_OPERATION|INVALID_VALUE/.test(msg.text()))
      errors.push(msg.text().slice(0, 250));
  });
  page.on("response", (res) => {
    if (res.status() >= 400) errors.push(res.status() + " " + res.url());
  });
  page.on("requestfailed", (req) => {
    if (!req.failure()?.errorText.includes("ERR_ABORTED")) errors.push("failed " + req.url());
  });
});
test.afterEach(async ({ page }) => {
  expect(issues.get(page)).toEqual([]);
});
async function capture(page: Page, name: string) {
  await test.info().attach(name, {
    body: await page.screenshot({ type: "jpeg", quality: 85 }),
    contentType: "image/jpeg",
  });
}
async function leg(page: Page, keys: string[], axis: number, limit: number, direction: number) {
  for (const key of keys) await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ({ axis, limit, direction }) => {
        const values = JSON.parse(
          document.querySelector<HTMLCanvasElement>("#scene")!.dataset.pose!,
        );
        return values[axis] * direction >= limit * direction;
      },
      { axis, limit, direction },
      { timeout: 15000 },
    );
  } catch (e) {
    throw new Error(
      "Stopped at " +
        JSON.stringify(await pose(page)) +
        " targeting " +
        keys +
        " " +
        limit +
        " " +
        String(e),
    );
  } finally {
    for (const key of keys) await page.keyboard.up(key);
  }
}

test("walk through the gate, skirt the pond, climb the fan steps, run back and restart", async ({
  page,
}) => {
  test.setTimeout(105000);
  await page.setViewportSize({ width: 1024, height: 600 });
  await enter(page);
  await capture(page, "opening");
  await page.keyboard.press("m");
  await button(page, "list").click();
  await button(page, "race").click();
  await expect(page.locator("#timing")).toContainText("1/4");
  await expect(page.locator("#waypoint")).toContainText("镜池东侧");
  await page.keyboard.down("Shift");
  await leg(page, ["w"], 2, 139, -1);
  await leg(page, ["w", "d"], 0, 22, 1);
  await leg(page, ["w"], 2, 40, -1);
  await expect(page.locator("#timing")).toContainText("2/4");
  await leg(page, ["w", "a"], 0, 1, -1);
  await leg(page, ["w"], 2, 12.5, -1);
  await expect(page.locator("#timing")).toContainText("3/4");
  expect((await pose(page))[1]).toBeCloseTo(3.06, 2);
  await capture(page, "upper-landing");
  await leg(page, ["s"], 2, 31, 1);
  await leg(page, ["s", "a"], 0, -23, -1);
  await leg(page, ["s"], 2, 120, 1);
  await expect(page.locator("#timing")).toContainText("4/4");
  await leg(page, ["s", "d"], 0, -0.7, 1);
  await leg(page, ["s"], 2, 158, 1);
  await page.keyboard.up("Shift");
  await expect(page.locator("#timing")).toBeHidden();
  await expect(page.locator("#toast")).toContainText("个人最佳");
  await capture(page, "finished");
  await page.keyboard.press("m");
  await button(page, "list").click();
  await expect(button(page, "race")).toContainText("最佳");
  await button(page, "race").click();
  await expect(page.locator("#timing")).toContainText("1/4");
  await page.keyboard.press("b");
  await expect(page.locator("#timing")).toBeHidden();
  await expect(button(page, "ride")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("m");
  await page.reload();
  await expect(page.locator("#game")).toBeVisible();
  await page.keyboard.press("m");
  await button(page, "list").click();
  await expect(button(page, "race")).toContainText("最佳");
});

test("keyboard, mouse look, collision, cycling, flight, landing, postcard and local return", async ({
  page,
}) => {
  test.setTimeout(60000);
  await enter(page);
  expect((await pose(page))[2]).toBeCloseTo(175.4);
  await expect(page.locator("#collection")).toContainText("0 /");
  await page.keyboard.down("Shift");
  await leg(page, ["w"], 2, 120.65, -1);
  await page.keyboard.down("w");
  await page.waitForTimeout(380);
  await page.keyboard.up("w");
  await page.keyboard.up("Shift");
  expect((await pose(page))[2]).toBeGreaterThan(120);
  await expect(page.locator("#collection")).toContainText("2 /");
  await page.mouse.move(430, 330);
  await page.mouse.down();
  await page.mouse.move(512, 310, { steps: 6 });
  await page.mouse.up();
  expect((await pose(page))[3]).toBeGreaterThan(0.23);
  await page.keyboard.press("b");
  await expect(button(page, "ride")).toHaveAttribute("aria-pressed", "true");
  await leg(page, ["s"], 2, 131, 1);
  await page.keyboard.press("f");
  await expect(page.locator("#location")).toContainText("空中");
  await page.waitForFunction(
    () => JSON.parse(document.querySelector("canvas")!.dataset.pose!)[1] > 8,
  );
  await page.keyboard.press("f");
  await expect(button(page, "fly")).toHaveAttribute("aria-pressed", "false", { timeout: 9000 });
  await page.keyboard.press("t");
  await expect(button(page, "dusk")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("p");
  await expect(page.locator("#download")).toHaveAttribute(
    "href",
    /^data:image\/jpeg;base64,.{20000}/,
  );
  await capture(page, "postcard");
  await page.locator("#postcard button").click();
  const last = await pose(page);
  await page.reload();
  await expect(page.locator("#game")).toBeVisible();
  expect((await pose(page))[2]).toBeCloseTo(last[2], 1);
  await expect(button(page, "dusk")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#collection")).toContainText("2 /");
  await page.keyboard.press("h");
  await button(page, "home").click();
  await expect(page.locator("#location")).toHaveText("正大门");
});

test("map-only start, destination guidance, visit and walk-only stamp", async ({ page }) => {
  await enter(page, "/campus.html?mode=sandbox&inspect&prefetch=0");
  await expect(page.locator("#atlas")).toBeVisible();
  await capture(page, "map");
  await button(page, "list").click();
  await page.locator("#search").fill("荷塘");
  const match = page.locator("#places button:visible");
  await expect(match).toHaveCount(1);
  await match.click();
  await button(page, "guide").click();
  await expect(page.locator("#waypoint")).toContainText("湖畔荷塘");
  await page.keyboard.press("m");
  await expect(page.locator("#trail path").first()).toHaveAttribute("d", /^M.*L.*L/, {
    timeout: 15000,
  });
  await expect(page.locator("#atlas")).toBeVisible();
  await capture(page, "walking-route");
  await button(page, "list").click();
  await page.locator("#places button").filter({ hasText: "湖畔荷塘" }).click();
  await expect(button(page, "guide")).toContainText("停止指路");
  await button(page, "visit").click();
  await expect(page.locator("#waypoint")).toBeHidden();
  await expect(page.locator("#location")).toContainText("荷塘");
  await expect(page.locator("#collection")).toContainText("0 /");
  await capture(page, "lotus");
  await leg(page, ["s"], 2, -238, -1);
  await expect(page.locator("#collection")).toContainText("1 /");
});

test.describe("touchscreen", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    viewport: { width: 390, height: 844 },
  });
  test("start the six-bridge walk from the directory, cross, resume, and quit", async ({
    page,
  }) => {
    await enter(page, "/sky-view?inspect&prefetch=0&mode=sandbox&place=gate");
    await button(page, "list").tap();
    const activities = page.locator(".activities");
    await expect(activities).toBeInViewport({ ratio: 0.95 });
    await capture(page, "bridges-directory");
    await button(page, "trail").tap();
    await expect(page.locator("#timing")).toContainText("寻桥 0/6");
    await expect(page.locator("#waypoint")).toContainText("西汊木栈四");
    expect(new URL(page.url()).pathname).toBe("/");
    expect(new URL(page.url()).searchParams.has("mode")).toBe(false);
    expect(new URL(page.url()).searchParams.has("place")).toBe(false);
    await capture(page, "bridges-start");
    await page.keyboard.down("w");
    try {
      await expect(page.locator("#timing")).toContainText("寻桥 1/6", { timeout: 17000 });
    } finally {
      await page.keyboard.up("w");
    }
    await expect(page.locator("#waypoint")).toContainText("西汊木栈三");
    await expect.poll(async () => (await pose(page))[0]).toBeGreaterThan(-194);
    await page.reload();
    await expect(page.locator("#timing")).toContainText("寻桥 1/6");
    await expect(page.locator("#waypoint")).toContainText("西汊木栈三");
    await page.setViewportSize({ width: 844, height: 390 });
    await capture(page, "bridges-resume");
    await page.getByRole("button", { name: "结束寻桥" }).tap();
    await expect(page.locator("#timing")).toBeHidden();
    await expect(page.locator("#waypoint")).toBeHidden();
    await page.reload();
    await expect(page.locator("#game")).toBeVisible();
    await expect(page.locator("#timing")).toBeHidden();
  });
  test("map labels stay separate from the first frame through pinch, zoom and rotation", async ({
    page,
  }) => {
    // Sample the actual rectangles at placement time. Waiting until the page
    // settles would miss a label moving through its neighbour on first paint.
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        const marks = document.querySelector<HTMLElement>("#marks")!;
        let samples = 0;
        new MutationObserver(() => {
          if (!document.body.dataset.ready || marks.offsetWidth === 0 || marks.inert) return;
          const pins = [...marks.querySelectorAll<HTMLElement>("button:not([hidden]),#player")];
          const boxes = pins.map((pin) => pin.getBoundingClientRect());
          for (const [i, r] of boxes.entries()) {
            for (let j = i + 1; j < boxes.length; j++) {
              const q = boxes[j]!;
              if (r.left < q.right && r.right > q.left && r.top < q.bottom && r.bottom > q.top) {
                const label = (p: HTMLElement) => p.ariaLabel || p.id;
                marks.dataset.overlap = label(pins[i]!) + " / " + label(pins[j]!);
              }
            }
          }
          marks.dataset.samples = String(++samples);
        }).observe(marks, {
          subtree: true,
          attributes: true,
          attributeFilter: ["style", "hidden", "class"],
        });
      });
    });
    await enter(page, "/sky-view?inspect&prefetch=0");
    const player = page.locator("#player"),
      marks = page.locator("#marks");
    // The campus is framed differently after rotating the phone. Check the
    // actual pinch ratio about the midpoint, independent of the initial pose.
    const y = async () => {
      const box = (await player.boundingBox())!;
      return box.y + box.height / 2;
    };
    const start = await y();
    const device = await page.context().newCDPSession(page);
    const pinch = (type: "touchStart" | "touchMove" | "touchEnd", xs: number[]) =>
      device.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: xs.map((x, i) => ({ x, y: 445, id: i + 1 })),
      });
    await pinch("touchStart", [120, 270]);
    await pinch("touchMove", [90, 300]);
    await pinch("touchMove", [65, 325]);
    await pinch("touchEnd", []);
    await expect.poll(y).toBeCloseTo(445 + ((start - 445) * 260) / 150, 0);
    await expect(page.locator("#selected")).toBeHidden();
    for (const [width, height] of [
      [852, 393],
      [1024, 600],
      [1366, 768],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await button(page, "overview").tap();
      await button(page, "zoomIn").tap();
      await button(page, "zoomOut").tap();
      await expect(marks.locator("button:visible").first()).toBeVisible();
    }
    await expect
      .poll(async () => Number(await marks.getAttribute("data-samples")))
      .toBeGreaterThan(9);
    expect(await marks.getAttribute("data-overlap")).toBeNull();
  });
  test("move and turn with multi-touch, visit a landmark and switch orientation", async ({
    page,
  }) => {
    test.setTimeout(45000);
    await enter(page);
    await capture(page, "portrait");
    const dev = await page.context().newCDPSession(page);
    const box = (await page.locator("#stick").boundingBox())!;
    const drag = async (type: "touchStart" | "touchMove" | "touchEnd", points: number[][]) => {
      await dev.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: points.map(([x, y], id) => ({ x: x!, y: y!, id: id + 1 })),
      });
    };
    const up = [box.x + box.width / 2, box.y + box.height * 0.12];
    await drag("touchStart", [[box.x + box.width / 2, box.y + box.height / 2]]);
    await drag("touchMove", [up]);
    await drag("touchStart", [up, [264, 310]]);
    await drag("touchMove", [up, [324, 290]]);
    await expect(page.locator("#collection")).toContainText("1 /");
    await drag("touchEnd", []);
    const after = await pose(page);
    expect(after[2]).toBeLessThan(174.1);
    expect(after[3]).toBeGreaterThan(0.21);
    await page.locator("#mapButton").tap();
    await expect(page.locator("#atlas")).toBeVisible();
    await button(page, "list").tap();
    await expect(button(page, "list")).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("button", { name: "图书馆", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "查看图书馆", exact: true }).tap();
    await expect(button(page, "list")).toHaveAttribute("aria-expanded", "false");
    await button(page, "visit").tap();
    await expect(page.locator("#location")).toHaveText("图书馆");
    await page.setViewportSize({ width: 852, height: 393 });
    await capture(page, "landscape");
    await button(page, "help").tap();
    await expect(page.locator("#help")).toBeVisible();
    await button(page, "home").tap();
    await button(page, "ride").tap();
    await expect(button(page, "ride")).toHaveAttribute("aria-pressed", "true");
    await button(page, "fly").tap();
    await expect(page.locator("[data-hold=up]")).toBeVisible();
    await capture(page, "flight");
  });
});
