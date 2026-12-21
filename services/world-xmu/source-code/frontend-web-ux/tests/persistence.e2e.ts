import { expect, test, type Page } from "@playwright/test";
import type { SaveRecord } from "../../backend-service/save";

async function start(page: Page) {
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#save")).toBeEnabled();
}

async function stored(page: Page): Promise<SaveRecord> {
  return (await page.request.get("/api/save")).json();
}

test("a slow read and write leave the game interactive and keep the newest movement", async ({
  page,
}) => {
  test.setTimeout(45_000);
  let reads = 0,
    writes = 0;
  await page.route("**/api/save", async (route) => {
    // Exercise delays beyond the old 4.5 and 7 second cutoffs.
    const read = route.request().method() === "GET";
    if (read ? ++reads === 1 : ++writes === 1)
      await new Promise((resolve) => setTimeout(resolve, read ? 5300 : 7800));
    await route.continue();
  });
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible();
  await page.keyboard.press("e");
  await expect(page.locator("#vehicle")).toBeVisible();
  await expect.poll(() => writes, { timeout: 12000 }).toBe(1);
  await page.keyboard.press("e");
  await expect(page.locator("#vehicle")).toBeHidden();
  await expect.poll(async () => (await stored(page)).revision, { timeout: 15000 }).toBe(2);
  expect((await stored(page)).state?.driving).toBe(false);
  expect([reads, writes]).toEqual([1, 2]);
  await expect(page.locator("#save")).toBeEnabled();
});

test("a failed initial read retries, then asks about late progress without writing", async ({
  page,
}) => {
  await start(page);
  const old = await page.evaluate(() => window.game.snapshot());
  let reads = 0,
    writes = 0;
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route("**/api/save", async (route) => {
    if (route.request().method() !== "GET") {
      writes++;
      return route.abort();
    }
    if (++reads === 1) return route.abort();
    await gate;
    await route.fulfill({ json: { revision: 2, state: { ...old, visited: [5, 6] } } });
  });
  await page.reload();
  await expect(page.locator("#hud")).toBeVisible();
  await page.keyboard.press("e");
  await expect(page.locator("#vehicle")).toBeVisible();
  await expect.poll(() => reads).toBe(2);
  resume();
  await expect(page.locator("#returning")).toBeVisible();
  await page.locator("#guest").click();
  await expect(page.locator("#save")).toBeDisabled();
  await expect(page.locator("#saveStatus")).toContainText("上次存档保持不变");
  await expect(page.locator("#vehicle")).toBeVisible();
  expect(writes).toBe(0);
});

test("a committed PUT with a lost reply is recognized, including a failed first verification", async ({
  page,
}) => {
  await start(page);
  let checks = 0;
  const revisions: number[] = [];
  await page.route("**/api/save", async (route) => {
    if (route.request().method() === "GET") {
      if (++checks === 1) return route.abort();
    } else {
      revisions.push(route.request().postDataJSON().revision);
      if (revisions.length === 1) {
        expect((await route.fetch()).ok()).toBe(true);
        return route.abort();
      }
    }
    await route.continue();
  });
  await page.keyboard.press("e");
  await expect.poll(() => checks).toBeGreaterThan(0);
  expect((await stored(page)).state?.driving).toBe(true);
  await page.keyboard.press("e");
  await expect.poll(async () => (await stored(page)).revision, { timeout: 8500 }).toBe(2);
  expect(revisions).toEqual([0, 1]);
  expect((await stored(page)).state?.driving).toBe(false);
  await expect(page.locator("#saveStatus")).toContainText("已保存");
  await expect(page.locator("#save")).toBeEnabled();
});

test("a newer save in another page stays intact after a revision conflict", async ({ page }) => {
  await start(page);
  const state = await page.evaluate(() => ({ ...window.game.snapshot(), visited: [4] }));
  expect((await page.request.put("/api/save", { data: { revision: 0, state } })).ok()).toBe(true);
  await page.keyboard.press("e");
  await expect(page.locator("#saveStatus")).toContainText("未覆盖");
  await expect(page.locator("#save")).toBeDisabled();
  await page.keyboard.press("e");
  await page.reload();
  await expect(page.locator("#saveStatus")).toContainText("已读取");
  expect(await page.evaluate(() => window.game.snapshot().visited)).toEqual([4]);
  expect(await stored(page)).toEqual({ revision: 1, state });
});

test("offline driving is saved on reconnect without reloading", async ({ page, context }) => {
  await start(page);
  await context.setOffline(true);
  try {
    await page.waitForFunction(() => !navigator.onLine);
    await page.keyboard.press("e");
    await expect(page.locator("#vehicle")).toBeVisible();
    await expect(page.locator("#saveStatus")).toContainText("联网后");
  } finally {
    await context.setOffline(false);
  }
  await expect(page.locator("#saveStatus")).toContainText("已保存");
  expect((await stored(page)).state?.driving).toBe(true);
  expect((await stored(page)).revision).toBe(1);
});

test("offline manual save also works when the player has not moved", async ({ page, context }) => {
  await start(page);
  await page.locator("#pause").click();
  await context.setOffline(true);
  try {
    await page.waitForFunction(() => !navigator.onLine);
    await page.locator("#save").click();
    await expect(page.locator("#saveStatus")).toContainText("联网后");
  } finally {
    await context.setOffline(false);
  }
  await expect(page.locator("#saveStatus")).toContainText("已保存");
  expect((await stored(page)).revision).toBe(1);
});

test("a lost reply cannot acknowledge a different save at the same next revision", async ({
  page,
}) => {
  await start(page);
  const state = await page.evaluate(() => ({ ...window.game.snapshot(), visited: [7] }));
  let writes = 0;
  await page.route("**/api/save", async (route) => {
    if (route.request().method() === "GET") return route.continue();
    writes++;
    expect((await page.request.put("/api/save", { data: { revision: 0, state } })).ok()).toBe(true);
    return route.abort();
  });
  await page.keyboard.press("e");
  await expect(page.locator("#saveStatus")).toContainText("未覆盖");
  await expect(page.locator("#save")).toBeDisabled();
  expect(writes).toBe(1);
  expect(await stored(page)).toEqual({ revision: 1, state });
});
