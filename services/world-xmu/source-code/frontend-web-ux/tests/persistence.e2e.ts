import { expect, test, type Page } from "@playwright/test";
import { saveKey } from "../src/pages/home/persistence";
import { stored } from "./local-progress";

async function start(page: Page) {
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible({ timeout: 15000 });
  await expect(page.locator("#save")).toBeEnabled();
}

function requests(page: Page) {
  const calls: string[] = [];
  page.on("request", (req) => {
    if (new URL(req.url()).pathname === "/api/save") calls.push(req.method());
  });
  return calls;
}

test("fresh, offline, manual, periodic and returning play never request /api/save", async ({
  page,
  context,
}) => {
  const calls = requests(page);
  await start(page);
  expect(await stored(page)).toBeNull();
  await context.setOffline(true);
  try {
    await page.waitForFunction(() => !navigator.onLine);
    await page.keyboard.press("e");
    await expect.poll(async () => (await stored(page))?.state?.driving).toBe(true);
    await page.keyboard.down("w");
    await page.waitForFunction(() => window.game.visited.has(0));
    await page.keyboard.up("w");
    await expect.poll(async () => (await stored(page))?.state?.visited).toContain(0);
    const before = (await stored(page))!.revision;
    await expect
      .poll(async () => (await stored(page))!.revision, { timeout: 6000 })
      .toBeGreaterThan(before);
    await page.locator("#pause").click();
    await page.locator("#save").click();
    await expect(page.locator("#saveStatus")).toContainText("已保存到本机");
  } finally {
    await context.setOffline(false);
  }
  const record = await stored(page);
  await page.reload();
  await expect(page.locator("#saveStatus")).toContainText("已读取本机");
  await expect(page.locator("#vehicle")).toBeVisible();
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(record!.state);
  expect(calls).toEqual([]);
});

test("pagehide saves the final camera change once and skips unchanged frames", async ({ page }) => {
  await start(page);
  const snapshot = await page.evaluate(() => {
    window.game.view += 0.3;
    window.dispatchEvent(new Event("pagehide"));
    window.dispatchEvent(new Event("pagehide"));
    return window.game.snapshot();
  });
  expect(await stored(page)).toEqual({ revision: 1, state: snapshot });
});

test("another tab keeps its newer local progress even after the old tab closes", async ({
  page,
  context,
}) => {
  await start(page);
  const other = await context.newPage();
  await start(other);
  await other.keyboard.press("e");
  await expect(page.locator("#saveStatus")).toContainText("未覆盖");
  await expect(page.locator("#save")).toBeDisabled();
  await page.evaluate(() => {
    window.game.visited.add(5);
    window.dispatchEvent(new Event("pagehide"));
  });
  await page.close();
  const record = await stored(other);
  expect(record?.state?.driving).toBe(true);
  expect(record?.state?.visited).toEqual([]);
});

test("invalid or newer data is preserved and does not block play", async ({ page }) => {
  await page.addInitScript(
    (key) => localStorage.setItem(key, '{"revision":2,"state":{}}'),
    saveKey,
  );
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible({ timeout: 15000 });
  await page.keyboard.press("e");
  await expect(page.locator("#vehicle")).toBeVisible();
  await expect(page.locator("#saveStatus")).toContainText("原存档保持不变");
  await expect(page.locator("#save")).toBeDisabled();
  expect(await stored(page)).toEqual({ revision: 2, state: {} });
});

test("storage access denied still permits play without a server fallback", async ({ page }) => {
  const calls = requests(page);
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    }),
  );
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible({ timeout: 15000 });
  await expect(page.locator("#saveStatus")).toContainText("存储不可用");
  await expect(page.locator("#save")).toBeDisabled();
  await page.keyboard.press("e");
  await expect(page.locator("#vehicle")).toBeVisible();
  expect(calls).toEqual([]);
});

test("quota errors leave the previous local save intact and allow another attempt", async ({
  page,
}) => {
  const calls = requests(page);
  await start(page);
  await page.locator("#pause").click();
  await page.locator("#save").click();
  const first = await stored(page);
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function () {
      Storage.prototype.setItem = write;
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("未保存");
  expect(await stored(page)).toEqual(first);
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("已保存");
  expect((await stored(page))?.revision).toBe(2);
  expect(calls).toEqual([]);
});

test("explicit import reads the legacy profile only on demand and requires confirmation", async ({
  page,
}) => {
  const calls = requests(page);
  await start(page);
  const state = await page.evaluate(() => ({ ...window.game.snapshot(), visited: [5, 19] }));
  const previous = await (await page.request.get("/api/save")).json();
  expect(
    (await page.request.put("/api/save", { data: { revision: previous.revision, state } })).ok(),
  ).toBe(true);
  await page.keyboard.press("e");
  await expect.poll(async () => (await stored(page))?.state?.driving).toBe(true);
  await page.locator("#pause").click();
  const current = await stored(page);
  expect(calls).toEqual([]);
  await page.locator("#importSave").click();
  await page.locator("#guest").click();
  expect(await stored(page)).toEqual(current);
  await page.locator("#importSave").click();
  await page.locator("#restore").click();
  await expect(page.locator("#menu")).toBeHidden();
  await expect(page.locator("#count")).toHaveText("2 / 20");
  expect((await stored(page))?.state).toEqual(state);
  await page.reload();
  await expect(page.locator("#saveStatus")).toContainText("已读取本机");
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#vehicle")).toBeHidden();
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(state);
  expect(calls).toEqual(["GET", "GET"]);
  expect(await (await page.request.get("/api/save")).json()).toEqual({
    revision: previous.revision + 1,
    state,
  });
});
