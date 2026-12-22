import { expect, test, type Page } from "@playwright/test";
import sites from "../../../data/survey/landmarks.json";

const action = (page: Page, key: string) => page.locator('[data-action="' + key + '"]');
const binaries = (page: Page) =>
  page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((e) => new URL(e.name).pathname)
      .filter((p) => /^\/assets\/landmark-.*\.bin$/.test(p)),
  );

test("a sandbox selection loads just its own wings and the whitebox keeps the same lens", async ({
  page,
}) => {
  test.setTimeout(90000);
  const canvas = page.locator("#scene");
  await page.goto("/sky-view?mode=sandbox&inspect&prefetch=0");
  await expect(canvas).toHaveAttribute("data-model", "sandbox");
  expect(await binaries(page)).toHaveLength(0);
  const featured = page.locator("#featured");
  await expect(featured.locator("optgroup").first().locator("option")).toHaveCount(15);
  for (const site of sites) {
    const before = await binaries(page);
    await featured.selectOption("wing-" + site.anchor);
    await expect(canvas).toHaveAttribute("data-detail", site.id);
    await expect(page.locator("#selected h2")).toHaveText(site.name);
    await expect(page.locator("#wing-id")).toHaveText(site.anchor);
    expect(new URL(page.url()).searchParams.get("building")).toBe(site.anchor);
    const now = await binaries(page);
    const assets = now.slice(before.length);
    expect(assets.length).toBeGreaterThan(0);
    expect(assets.every((x) => x.startsWith("/assets/landmark-" + site.id + "-"))).toBe(true);
    const view = await canvas.getAttribute("data-view"),
      pose = await canvas.getAttribute("data-pose");
    await action(page, "white").click();
    await expect(canvas).toHaveAttribute("data-detail", "massing");
    expect(await canvas.getAttribute("data-view")).toBe(view);
    await action(page, "color").click();
    await expect(canvas).toHaveAttribute("data-detail", site.id);
    expect(await canvas.getAttribute("data-view")).toBe(view);
    expect(await canvas.getAttribute("data-pose")).toBe(pose);
    expect(await binaries(page)).toEqual(now);
  }
});
test("a shared whitebox link can be visited on foot and keeps the same building in both perspectives", async ({
  page,
}) => {
  await page.goto("/sky-view?building=music&inspect&prefetch=0");
  const c = page.locator("#scene");
  await expect(c).toHaveAttribute("data-detail", "massing");
  expect(await binaries(page)).toHaveLength(0);
  await action(page, "color").click();
  await expect(c).toHaveAttribute("data-detail", "music");
  const files = await binaries(page);
  await action(page, "visit").click();
  await expect(c).toHaveAttribute("data-player", "Idle");
  await expect(c).toHaveAttribute("data-detail", "music");
  const pose = await c.getAttribute("data-pose"),
    arm = await c.getAttribute("data-camera");
  await page.keyboard.press("v");
  await expect(c).toHaveAttribute("data-player", "");
  await expect(c).toHaveAttribute("data-detail", "music");
  expect(await c.getAttribute("data-pose")).toBe(pose);
  expect(await c.getAttribute("data-camera")).not.toBe(arm);
  await page.locator("#perspective").click();
  await expect(c).toHaveAttribute("data-player", "Idle");
  await expect(c).toHaveAttribute("data-detail", "music");
  expect(await c.getAttribute("data-pose")).toBe(pose);
  expect(await c.getAttribute("data-camera")).toBe(arm);
  expect(await binaries(page)).toEqual(files);
});

for (const quality of ["high", "mobile"]) {
  test(
    quality + " retains compressed chunks when decoded buildings are evicted",
    async ({ page }) => {
      test.setTimeout(60000);
      const canvas = page.locator("#scene");
      const decoders = new Set<string>();
      let started = 0;
      page.on("worker", (worker) => {
        if (!worker.url().includes("/landmark-worker-")) return;
        const id = String(++started);
        decoders.add(id);
        worker.on("close", () => decoders.delete(id));
      });
      await page.goto("/sky-view?mode=sandbox&inspect&prefetch=0&quality=" + quality);
      await expect(canvas).toHaveAttribute("data-model", "sandbox");
      const select = async (id: string) => {
        const entry = sites.find((site) => site.id === id)!;
        await page.locator("#featured").selectOption("wing-" + entry.anchor);
        await expect(canvas).toHaveAttribute("data-detail", id);
      };
      await select("library");
      await select("music");
      const firstPair = await binaries(page);
      await select("library");
      expect(await binaries(page)).toEqual(firstPair);
      // Only desktop retains the first mesh on this return.
      expect(started).toBe(quality === "mobile" ? 3 : 2);
      await select("activity");
      const three = await binaries(page);
      expect(three.length).toBeGreaterThan(firstPair.length);
      await select("music");
      await select("library");
      expect(await binaries(page)).toEqual(three);
      expect(started).toBe(quality === "mobile" ? 6 : 5);
      await expect.poll(() => decoders.size).toBe(0);
      const frame = await canvas.getAttribute("data-frames");
      await page.waitForTimeout(600);
      expect(await canvas.getAttribute("data-frames")).toEqual(frame);
    },
  );
}
