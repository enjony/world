import { test, expect } from "@playwright/test";

for (const touch of [false, true]) {
  test.describe(touch ? "touch" : "desktop", () => {
    test.use({
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    });
    test("feedback pauses play and submits in place, then opens its board only on request", async ({
      page,
      context,
    }) => {
      const early: string[] = [],
        saves: string[] = [];
      page.on("request", (r) => {
        if (/feedback|\/api\/issues|github\.com/.test(r.url())) early.push(r.url());
        if (r.url().includes("/api/save") || r.url().includes("github.com")) saves.push(r.url());
      });
      await page.goto("/");
      const link = page.getByRole("button", { name: "反馈问题" });
      await expect(link).toHaveAttribute("aria-haspopup", "dialog");
      await expect(link).toBeVisible();
      expect(await link.evaluate((a) => getComputedStyle(a).backgroundColor)).toEqual(
        await page.locator("#audio").evaluate((b) => getComputedStyle(b).backgroundColor),
      );
      await expect(page.locator("#save")).toBeEnabled();
      const sizes = touch
        ? [
            [844, 390],
            [440, 790],
            [390, 844],
            [375, 667],
            [360, 800],
            [320, 568],
          ]
        : [[1280, 800]];
      for (const [width, height] of sizes as [number, number][]) {
        await page.setViewportSize({ width, height });
        const boxes = await page.evaluate(() =>
          ["reportIssue", "audio", "center", "pause"].map((id) => {
            const node = document.getElementById(id)!;
            const b = node.getBoundingClientRect();
            const x = b.left + b.width / 2,
              y = b.top + b.height / 2;
            return {
              x,
              y,
              left: b.left,
              right: b.right,
              hit: node.contains(document.elementFromPoint(x, y)),
              width: b.width,
            };
          }),
        );
        let right = await page.locator("#place").evaluate((p) => p.getBoundingClientRect().right);
        for (const box of boxes) {
          expect(box.hit).toBe(true);
          expect(box.width).toBeGreaterThanOrEqual(36);
          expect(box.left).toBeGreaterThan(right);
          expect(box.y).toBeCloseTo(boxes[0]!.y);
          right = box.right;
        }
        expect(boxes[0]!.y).toBeLessThan(80);
        expect(right).toBeGreaterThan(width - 48);
        expect(right).toBeLessThanOrEqual(width);
      }
      const before = await page.evaluate(() => window.game.snapshot());
      const click = (target: string) =>
        touch ? page.locator(target).tap() : page.locator(target).click();
      expect(early).toEqual([]);
      await click("#reportIssue");
      const dialog = page.getByRole("dialog", { name: "反馈问题" });
      await expect(dialog).toBeVisible();
      await expect(page.locator("#issueMessage")).toBeVisible();
      expect(context.pages()).toHaveLength(1);
      await expect(page.locator("#issueScene")).toHaveText("大南校门");
      const area = page.locator("#issueMessage");
      await click("#issueSubmit");
      await expect(page.locator("#issueError")).toBeVisible();
      await area.focus();
      await page.keyboard.type("wasdmbtf ");
      await expect(area).toHaveValue("wasdmbtf ");
      expect(await page.evaluate(() => window.game.snapshot())).toEqual(before);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(page.locator("#menu")).toBeHidden();
      await click("#reportIssue");
      await expect(area).toHaveValue("wasdmbtf ");
      await click("#issueTypes label:nth-child(2) span");
      if (touch) await click("#issueAttach");
      const message = "移动时出现 <b>测试文字</b> " + Date.now();
      await area.fill(message);
      const ack = page.waitForResponse(
        (r) => r.request().method() === "POST" && new URL(r.url()).pathname === "/api/issues",
      );
      await click("#issueSubmit");
      const res = await ack;
      expect(res.status()).toBe(201);
      expect(Object.keys(res.request().postDataJSON()).sort()).toEqual([
        "category",
        "message",
        "receipt",
        "scene",
      ]);
      const body = await res.json();
      expect(body.issue).toMatchObject({
        category: "controls",
        message,
        scene: touch ? "" : "大南校门",
      });
      await expect(page.locator("#issueView")).toHaveText("查看反馈 #" + body.issue.id + " ↗");
      expect(context.pages()).toHaveLength(1);
      expect(await page.evaluate(() => window.game.snapshot())).toEqual(before);
      const board = context.waitForEvent("page");
      await click("#issueView");
      const tab = await board;
      await expect(tab.locator("#single .message")).toHaveText(message);
      expect(await tab.locator("#single .message b").count()).toBe(0);
      await tab.reload();
      await expect(tab.locator("#single .message")).toHaveText(message);
      await tab.locator("#all").click();
      await tab.locator("#search").fill("#" + body.issue.id);
      await expect(tab.locator("#list article")).toHaveCount(1);
      await expect(tab.locator("#list .message")).toHaveText(message);
      await tab.locator("#category").selectOption("idea");
      await expect(tab.locator("#reset")).toBeVisible();
      await tab.locator("#reset").click();
      await tab.locator("#filters [data-status=resolved]").click();
      await expect(tab.locator("#reset")).toBeVisible();
      await tab.close();
      await page.bringToFront();
      await click("#issueReturn");
      await expect(dialog).toBeHidden();
      await click("#reportIssue");
      await expect(area).toHaveValue("");
      await click("#issueClose");
      expect(saves).toEqual([]);
      await click("#pause");
      await expect(page.locator("#menu")).toBeVisible();
      await click("#resume");
      await expect(page.locator("#menu")).toBeHidden();
      expect(await page.pageErrors()).toEqual([]);
    });
  });
}

test("a lost acknowledgement keeps the draft and a retry returns the original number", async ({
  page,
}) => {
  const receipts: string[] = [];
  const codes: number[] = [];
  await page.route("**/api/issues", async (route) => {
    const data = route.request().postDataJSON();
    receipts.push(data.receipt);
    const res = await route.fetch();
    codes.push(res.status());
    if (receipts.length === 1) return route.abort();
    await route.fulfill({ response: res });
  });
  await page.goto("/?feedback=1");
  await page.locator("#issueMessage").fill("操作问题，网络中断");
  await page.locator("#issueSubmit").click();
  await expect(page.locator("#issueError")).toContainText("内容已保留");
  await expect(page.locator("#issueMessage")).toHaveValue("操作问题，网络中断");
  await page.locator("#issueSubmit").click();
  await expect(page.locator("#issueView")).toBeVisible();
  expect(receipts).toHaveLength(2);
  expect(receipts[1]).toBe(receipts[0]);
  expect(codes).toEqual([201, 200]);
});
