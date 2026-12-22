import { expect, test, type Page } from "@playwright/test";
import { stored } from "./local-progress";

const world = (p: Page) => p.locator("#world");
const step = async (p: Page, id: string, mobile: boolean) =>
  mobile ? p.locator(id).tap() : p.locator(id).click();
async function ride(p: Page, route = "coast") {
  await p.goto("/?ride=" + route);
  await expect(p.locator("#rideStart")).toBeVisible({ timeout: 24000 });
}
const mismatches = (p: Page) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" && m.text().includes("WebGL")) errors.push(m.text());
  });
  p.on("request", (r) => {
    if (/\/api\/(save|submit_issue)/.test(r.url())) errors.push(r.url());
  });
  return errors;
};

for (const mobile of [false, true]) {
  test.describe(mobile ? "公交乘车触屏" : "公交乘车键鼠", () => {
    if (mobile) test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    test("从胡里山上车，换座、临时按铃、走到站牌换乘，重载后在站台继续步行", async ({ page }) => {
      test.setTimeout(56000);
      const errors = mismatches(page);
      const tap = (id: string) => step(page, id, mobile);
      await ride(page);
      await expect(page.locator("#rideRoute option:checked")).toContainText("2　往第一码头");
      await expect(page.locator("#rideItinerary")).toContainText("厦大白城");
      const car = await page.evaluate(() => window.game.snapshot().car);
      await tap("#rideStart");
      await expect(world(page)).toHaveAttribute("data-travel", "bus");
      for (const id of ["#actions", "#stick", "#enter", "#flight", "#target", "#hail"])
        await expect(page.locator(id)).toBeHidden();
      for (const id of ["#rideLook", "#rideBell", "#rideSeat", "#rideBoard", "#pause"])
        await expect(page.locator(id)).toBeVisible();
      for (const seat of ["右窗", "左窗", "跟车", "前排"]) {
        if (mobile) await tap("#rideSeat");
        else await page.keyboard.press("v");
        await expect(page.locator("#rideSeat")).toHaveText(seat);
      }
      await tap("#rideBell");
      await expect(page.locator("#rideBell")).toHaveText("取消下车");
      if (mobile) await tap("#rideBell");
      else await page.keyboard.press("e");
      await expect(page.locator("#rideBell")).toHaveText("下站下车");
      await expect(page.locator("#rideHint")).not.toContainText("到站自动下车");
      if (mobile) await page.setViewportSize({ width: 844, height: 390 });
      await tap("#rideBoard");
      await expect(page.locator("#rideSkip")).toContainText("厦大白城");
      await tap("#rideSkip");
      await expect(page.locator("#rideBell")).toHaveText("下车", { timeout: 16000 });
      await expect(page.locator("#rideStay")).toBeVisible();
      if (mobile) await page.waitForTimeout(6600);
      expect(await page.evaluate(() => window.game.speed)).toBe(0);
      await tap("#rideBell");
      await expect(page.locator("#hail")).toHaveText("厦大白城 · 乘车");
      const dest = await page.evaluate(() => window.game.snapshot());
      expect(dest.car).toEqual(car);
      expect(dest.driving).toBe(false);
      expect(dest.player.x).toBeCloseTo(-132, -1);
      await tap("#hail");
      await expect(page.locator("#rideTicket h2")).toHaveText("厦大白城");
      await tap("#rideBack");
      await expect(page.locator("#rideTicket")).toHaveCount(0);
      await expect.poll(async () => (await stored(page))?.state?.player).toEqual(dest.player);
      await page.goto("/");
      await expect(page.locator("#hud")).toBeVisible({ timeout: 12000 });
      await expect(world(page)).toHaveAttribute("data-travel", "walk");
      expect(await page.evaluate(() => window.game.snapshot().player)).toEqual(dest.player);
      expect(errors).toEqual([]);
    });
    test("上车就按铃，立即确认并在厦大白城自动下车", async ({ page }) => {
      test.setTimeout(48000);
      const errors = mismatches(page);
      const tap = (id: string) => step(page, id, mobile);
      await ride(page);
      await tap("#rideStart");
      await tap("#rideBell");
      await expect(page.locator("#rideHint")).toHaveText("已按铃 · 到站自动下车", {
        timeout: 1200,
      });
      await expect(page.locator("#rideBell")).toHaveAttribute("aria-pressed", "true");
      await tap("#rideBoard");
      await expect(page.locator("#rideSkip")).toHaveText("快进至厦大白城并下车");
      await tap("#rideSkip");
      await expect(page.locator("#hail")).toHaveText("厦大白城 · 乘车", { timeout: 16000 });
      await expect(world(page)).toHaveAttribute("data-travel", "walk");
      await expect(page.locator("#passenger")).toBeHidden();
      expect(errors).toEqual([]);
    });
    test("从驾驶状态打开线路，换乘途中暂停或返回都保留原进度", async ({ page }) => {
      test.setTimeout(60000);
      const tap = (id: string) => step(page, id, mobile),
        errors = mismatches(page);
      await page.goto("/");
      await expect(page.locator("#enter")).toBeVisible({ timeout: 14000 });
      await tap("#enter");
      await tap("#pause");
      await tap("#save");
      const state = (await stored(page))!.state;
      expect(state?.driving).toBe(true);
      await tap("#busOpen");
      await page.locator("#busPlatform").selectOption("huliBack", { timeout: 15000 });
      await page.locator("#busLine").selectOption({ label: "29" });
      await tap("#busRide");
      await expect(page.locator("#rideRoute option:checked")).toContainText("29　往第一码头");
      await tap("#rideBack");
      await expect(page.locator("#busMap")).toBeVisible();
      await page.locator("#busLine").selectOption({ label: "2" });
      await tap("#busRide");
      await tap("#rideStart");
      await expect(page.locator("#menu")).toBeHidden();
      await expect(page.locator("#busMap")).toHaveCount(0);
      await tap("#pause");
      const pos = await page.evaluate(() => ({ ...window.game.player }));
      await page.waitForTimeout(200);
      expect(await page.evaluate(() => window.game.player)).toEqual(pos);
      await page.locator("#rideDestination").selectOption({ index: 2 });
      await expect(page.locator("#rideSkip")).toContainText("厦大医院");
      await tap("#rideSkip");
      await expect(page.locator("#rideResume")).toHaveText("结束快进");
      await tap("#rideResume");
      await expect(world(page)).toHaveAttribute("data-travel", "bus");
      if (mobile) await tap("#pause");
      else await page.keyboard.press("Escape");
      await expect(page.locator("#rideDestination option:checked")).toContainText("厦大医院");
      expect((await stored(page))!.state).toEqual(state);
      // Reopen before the previous dialog's queued close event is delivered.
      const panels = await page.evaluate(() => {
        document.getElementById("rideResume")!.click();
        document.getElementById("pause")!.click();
        return document.querySelectorAll("#ridePause").length;
      });
      expect(panels).toBe(1);
      await expect(page.locator("#ridePause")).toBeVisible();
      await tap("#rideReturn");
      await expect(world(page)).toHaveAttribute("data-travel", "car");
      expect(await page.evaluate(() => window.game.snapshot())).toEqual(state);
      expect(errors).toEqual([]);
    });
  });
}

test.describe("站台触屏", () => {
  test.use({ hasTouch: true, isMobile: true });
  test("到站提示、乘车和操作区互不遮挡", async ({ page }) => {
    test.setTimeout(45000);
    await page.goto("/");
    await expect(page.locator("#hud")).toBeVisible({ timeout: 15000 });
    for (const [width, height] of [
      [320, 480],
      [320, 330],
      [390, 360],
      [402, 714],
      [420, 280],
      [448, 255],
      [480, 255],
      [519, 255],
      [667, 275],
      [844, 390],
      [1024, 768],
    ] as const) {
      await page.setViewportSize({ width, height });
      const stick = await page.locator("#stick").boundingBox();
      await page.locator("#pause").tap();
      await page.locator("#busOpen").tap();
      await page.locator("#busPlatform").selectOption("poly");
      await page.locator("#busGo").tap();
      const hail = page.locator("#hail");
      await expect(hail).toHaveText("理工学院思明校区 · 乘车");
      await expect(page.locator("#notice")).toBeVisible();
      expect(await page.locator("#stick").boundingBox()).toEqual(stick);
      const collisions = await page.evaluate(() => {
        const boxes = [
          "#hail",
          "#notice",
          "#target",
          "#actions",
          "#stick",
          "#place",
          "#mapButton",
          ".tools",
          "#attribution",
        ].map((id) => ({
          id,
          box: document.querySelector(id)!.getBoundingClientRect(),
        }));
        const errors: string[] = [];
        for (const [i, { id, box }] of boxes.slice(0, 3).entries()) {
          if (
            box.left < 0 ||
            box.right > innerWidth ||
            box.top < 0 ||
            box.bottom > innerHeight ||
            !box.height
          )
            errors.push(id + " off screen");
          if (id === "#hail" && box.height < 44) errors.push("small touch target");
          for (const other of boxes.slice(i + 1)) {
            const b = other.box;
            if (
              b.left < box.right &&
              b.right > box.left &&
              b.top < box.bottom &&
              b.bottom > box.top
            )
              errors.push(id + " overlaps " + other.id);
          }
        }
        return errors;
      });
      expect(collisions, width + " × " + height).toEqual([]);
      await hail.tap();
      await expect(page.locator("#rideTicket h2")).toHaveText("理工学院思明校区");
      await page.locator("#rideCancel").tap();
    }
  });
});

test("校内环线按顺序经过科艺中心，在明培体育馆自动下车", async ({ page }) => {
  test.setTimeout(55000);
  const errors = mismatches(page);
  await ride(page, "campus");
  await page.locator("#rideStart").click();
  await expect(page.locator("#rideName")).toHaveText("科艺中心");
  await page.keyboard.press("m");
  await page.locator("#rideDestination").selectOption({ index: 2 });
  await page.locator("#rideSkip").click();
  await expect(page.locator("#hail")).toContainText("明培体育馆", { timeout: 39000 });
  await expect(world(page)).toHaveAttribute("data-travel", "walk");
  expect(errors).toEqual([]);
});
test("区间末站必须下车，不随空车去另一条线路", async ({ page }) => {
  test.setTimeout(40000);
  const errors = mismatches(page);
  await ride(page);
  await page.locator("#rideRoute").selectOption({ label: "29　往第一码头" });
  await page.locator("#rideStart").click();
  await page.locator("#rideBoard").click();
  await expect(page.locator("#rideDestination option")).toHaveCount(2);
  await page.locator("#rideSkip").click();
  await expect(page.locator("#hail")).toContainText("厦大白城", { timeout: 15000 });
  await expect(world(page)).toHaveAttribute("data-travel", "walk");
  expect(errors).toEqual([]);
});

test("快进到站后选择继续乘车，原车沿着线路继续开", async ({ page }) => {
  test.setTimeout(50000);
  await ride(page);
  await page.locator("#rideStart").click();
  await page.locator("#rideBoard").click();
  await page.locator("#rideSkip").click();
  await expect(page.locator("#rideStay")).toBeVisible({ timeout: 15000 });
  await page.locator("#rideStay").click();
  await expect(page.locator("#rideName")).toHaveText("厦大医院", { timeout: 17000 });
  await expect(page.locator("#rideBell")).toHaveText("下站下车");
  await expect(world(page)).toHaveAttribute("data-travel", "bus");
});
