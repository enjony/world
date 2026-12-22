import { expect, test } from "@playwright/test";
import { places } from "../src/geography";
import { components } from "../src/museum-shell";
import { saveKey } from "../src/persistence";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("a garden path opens the nearest white model view and returns to that hall", async ({
  page,
}) => {
  // This point on path 485084780 is 42 m from Yuanxiang Hall, outside all named stops.
  await page.addInitScript((key) => {
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ x: -486.3, z: -1223.5, yaw: 0, pitch: 0 }));
  }, saveKey);
  await page.goto("/?prefetch=0");
  await expect(page.locator("#location")).toHaveText("拙政园");
  await page.locator("#help").tap();
  const preview = page.locator("#guide a#white");
  await expect(preview).toHaveAttribute("href", "/sky-view?place=hall&prefetch=0");
  await preview.tap();
  await expect(page.getByRole("button", { name: "远香堂", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("link", { name: "进入漫游" }).tap();
  await expect(page.locator("#location")).toHaveText("远香堂");
});

test("every map destination opens its own white model view", async ({ page }) => {
  await page.goto("/?prefetch=0");
  await expect(page.locator("#city")).toHaveAttribute("data-ready", "true");
  for (const place of places) {
    await page.locator("#map").tap();
    await page.locator("#atlas").getByRole("button", { name: place.name, exact: true }).tap();
    await expect(page.locator("#location")).toHaveText(place.name);
    await page.locator("#help").tap();
    await expect(page.locator("#guide a#white")).toHaveAttribute(
      "href",
      `/sky-view?place=${place.id}&prefetch=0`,
    );
    await page.getByRole("button", { name: "关闭说明", exact: true }).tap();
  }
});

test("the museum fits the portrait preview and the walk keeps the selected landmark", async ({
  page,
}) => {
  await page.goto("/white.html?place=museum&prefetch=0");
  const canvas = page.locator("canvas");
  const width = async () => Number(await canvas.getAttribute("data-view-width"));
  const museum = page.getByRole("button", { name: "苏州博物馆", exact: true });
  await expect(museum).toHaveAttribute("aria-pressed", "true");
  await expect(canvas).toHaveAttribute("data-ready", "true");
  const initial = await width();
  const edges = components.flatMap(([, ring]) =>
    ring.map(([x, z]) => Math.abs((x + 611.2) * Math.cos(-0.24) - (z + 1130.4) * Math.sin(-0.24))),
  );
  expect(initial / 2).toBeGreaterThan(Math.max(...edges));

  const touch = await page.context().newCDPSession(page);
  const fingers = (gap: number) => [-1, 1].map((sign) => ({ x: 195 + sign * gap, y: 420 }));
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: fingers(40) });
  try {
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: fingers(84) });
    await expect.poll(width).toBeLessThan(initial);
  } finally {
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await touch.detach();
  }
  const zoomed = await width();
  await page.getByRole("button", { name: "缩小白模", exact: true }).tap();
  await expect.poll(width).toBeGreaterThan(zoomed);
  const walk = page.getByRole("link", { name: "进入漫游" });
  await page.getByRole("button", { name: "小飞虹", exact: true }).tap();
  await expect(walk).toHaveAttribute("href", "/?place=garden&prefetch=0");
  await museum.tap();
  await expect(walk).toHaveAttribute("href", "/?place=museum&prefetch=0");
  await walk.tap();
  await expect(page.locator("#city")).toHaveAttribute("data-ready", "true", { timeout: 15000 });
  await expect(page.locator("#location")).toHaveText("苏州博物馆");
  await page.locator("#help").tap();
  await expect(page.locator("#guide a#white")).toHaveAttribute(
    "href",
    "/sky-view?place=museum&prefetch=0",
  );
});
