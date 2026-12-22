import { expect, test, type Page } from "@playwright/test";

function modelRequests(page: Page) {
  const models: string[] = [];
  page.on("request", (request) => {
    const name = new URL(request.url()).pathname;
    if (name.startsWith("/assets/") && /\.(glb|bin)$/.test(name)) models.push(name.slice(8));
  });
  return models;
}

test("首个可操作画面只下载一次校区和角色，不抢先下载远处模型", async ({ page }) => {
  const models = modelRequests(page);
  await page.goto("/");
  await page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length === 1);
  await page.locator("#enter").click();
  await expect(page.locator("#vehicle")).toBeVisible();
  expect(models.sort()).toEqual(["egret.glb", "siming.glb"]);
});

test("基地直达在校区传输结束前请求浮桥，损坏的角色模型会重试", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const models = modelRequests(page);
  const campus = Promise.withResolvers<void>();
  await page.route("**/assets/siming.glb", async (route) => {
    await campus.promise;
    await route.continue();
  });
  await page.route("**/assets/egret.glb", (route) => route.fulfill({ body: "incomplete" }), {
    times: 1,
  });
  try {
    await page.goto("/?place=情人谷水上训练基地", { waitUntil: "commit" });
    await expect.poll(() => models).toContain("watersports.glb");
  } finally {
    campus.resolve();
  }
  await page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length === 1);
  await expect(page.locator("#world")).toHaveAttribute("data-watersports", "ready");
  await expect(page.locator("#world")).toHaveAttribute("data-hero", "Lanyu");
  await page.getByRole("button", { name: "从浮桥出发" }).click();
  await expect(page.locator("#hud")).toBeVisible();
  expect(models.sort()).toEqual(["egret.glb", "egret.glb", "siming.glb", "watersports.glb"]);
  expect(errors).toEqual([]);
});
