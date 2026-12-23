import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { Projection } from "../src/region/cartography";
import { regions, lookup, selectDestination } from "../src/region/stops";
import { decode } from "../src/region/survey";

const timeout = 25000;
const heroes = ["tiger-hill", "orient", "suzhou-north", "museum-west", "yan", "bay"] as const;
const ready = async (page: Page, zone = "suzhou") => {
  const canvas = page.locator("#city");
  await expect(canvas).toHaveAttribute("data-ready", "true", { timeout });
  await expect(canvas).toHaveAttribute("data-zone", zone, { timeout });
  await expect(canvas).toHaveAttribute("data-pose", /.+/, { timeout });
};
const pose = async (page: Page) =>
  JSON.parse((await page.locator("#city").getAttribute("data-pose"))!);
const resources = (page: Page) =>
  page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((e) => e.name.includes("/assets/"))
      .map((raw) => {
        const entry = raw as PerformanceResourceTiming;
        return {
          name: entry.name.split("/").pop()!,
          received: entry.transferSize,
          size: entry.decodedBodySize,
          start: entry.startTime,
        };
      }),
  );
const errors = (page: Page) => {
  const reports: string[] = [];
  page.on("pageerror", (e) => reports.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) reports.push(r.url());
  });
  return reports;
};
async function move(page: Page, id: string, area: string) {
  const site = lookup(id)!;
  await page.locator("#areas").click();
  await page.locator('[data-region="' + area + '"]').click();
  await page.locator('[data-stop="' + id + '"]').click();
  await expect(page.locator("#atlas")).not.toBeVisible({ timeout });
  await expect(page.locator("#location")).toHaveText(site.name, { timeout });
}
test("six district atlas defers 3D until travel and supports a round trip to the old town", async ({
  page,
}) => {
  test.setTimeout(90000);
  const issues = errors(page);
  await page.goto("/map?area=all&prefetch=0");
  await expect(page.locator("[data-region]")).toHaveCount(6, { timeout });
  await expect(page.locator(".area-marker:visible")).toHaveCount(6);
  const initial = await resources(page);
  expect(initial.some((r) => r.name.startsWith("sz-overview-"))).toBe(true);
  expect(
    initial.filter((r) =>
      /^(sz-blocks|sz-horizon|town|three|scene|dressing|walk|east|north|south|museum|garden|massing)-/.test(
        r.name,
      ),
    ),
  ).toEqual([]);
  await page.locator('[data-region="gusu"]').click();
  await expect(page).toHaveURL(/area=gusu/);
  await page.locator('[data-stop="tiger-hill"]').click();
  for (const [i, id] of heroes.entries()) {
    const area = regions[i]!;
    if (i) await move(page, id, area.id);
    await ready(page);
    await expect(page.locator("#district")).toHaveText(area.name);
    await expect(page.locator("#city")).toHaveAttribute("data-landmarks", new RegExp(id));
    await expect.poll(async () => Math.abs((await pose(page)).x - lookup(id)!.x)).toBeLessThan(0.1);
    expect(new URL(page.url()).searchParams.get("place")).toBe(id);
    expect(new URL(page.url()).searchParams.has("area")).toBe(false);
  }
  await move(page, "canal", "gusu");
  await ready(page, "pingjiang");
  await page.locator("#map").click();
  await expect(page.locator(".chart-base")).toBeVisible();
  await page.locator(".open-regions").click();
  await expect(page.locator("[data-region]")).toHaveCount(6);
  await page.locator(".to-town").click();
  await expect(page.locator(".chart-base")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#atlas")).not.toBeVisible();
  await expect(page.locator("#progress b")).toHaveText("7 / 43");
  expect(issues).toEqual([]);
});

test("a selected lake cannot become a landing, a dry pin can enter and return from the sky", async ({
  page,
}) => {
  test.setTimeout(70000);
  const issues = errors(page);
  const survey = decode(
    readFileSync(new URL("../../../data/survey/region/overview.suz", import.meta.url)),
  );
  const atlas = page.locator("#atlas"),
    field = atlas.locator(".chart-field");
  await page.goto("/map?area=wuzhong&prefetch=0");
  await expect(atlas.locator('[data-stop="baodai"]')).toBeVisible({ timeout });
  const { width, height } = (await field.boundingBox())!;
  const view = new Projection();
  view.resize(width, height);
  view.fit(survey.districts.find((s) => s.name === "吴中区"));
  const [x, y] = view.pixel(-41000, 16000);
  await field.click({ position: { x, y } });
  await atlas.locator(".drop").click();
  await expect(atlas.locator(".chart-status")).toContainText("没有落脚点", { timeout });
  expect((await resources(page)).filter((r) => /^three-/.test(r.name))).toEqual([]);
  await atlas.locator(".all-areas").click();
  await atlas.locator('[data-region="park"]').click();
  await atlas.locator('[data-stop="orient"]').click();
  await ready(page);
  await page.locator("#map").click();
  await expect(atlas.locator('[data-stop="orient"]')).toBeVisible();
  await atlas.getByRole("button", { name: "回到当前位置" }).click();
  await field.focus();
  await page.keyboard.press("Enter");
  await atlas.locator(".drop").click();
  await expect(atlas).not.toBeVisible({ timeout });
  await expect(page).toHaveURL(/at=/);
  await page.goto("/sky-view?at=1807,6071&prefetch=0");
  await expect(page.locator("canvas")).toHaveAttribute("data-ready", "true", { timeout });
  await expect(page.locator("#name")).toHaveText("自选位置");
  await page.locator("#walk").click();
  await ready(page);
  expect(await pose(page)).toMatchObject({ x: 1807, z: 6071 });
  expect(issues).toEqual([]);
});

test("flight lands on the crown of Baodai Bridge and the walker can continue along the deck", async ({
  page,
}) => {
  test.setTimeout(60000);
  const issues = errors(page);
  const ratio = 170.75 / Math.hypot(82.5, 274);
  const x = 1807 + ratio * 82.5,
    z = 6071 + ratio * 274;
  await page.goto("/?at=" + x.toFixed(2) + "," + z.toFixed(2) + "&prefetch=0");
  await ready(page);
  const canvas = page.locator("#city");
  expect((await pose(page)).height).toBeGreaterThan(2.8);
  await page.keyboard.press("f");
  await expect(canvas).toHaveAttribute("data-travel", "flight", { timeout });
  await expect.poll(async () => +(await canvas.getAttribute("data-altitude"))!).toBeGreaterThan(5);
  await page.keyboard.press("f");
  await expect(canvas).toHaveAttribute("data-travel", "walk", { timeout });
  expect((await pose(page)).height).toBeGreaterThan(2.8);
  await page.keyboard.down("w");
  try {
    await expect.poll(async () => z - (await pose(page)).z).toBeGreaterThan(1);
  } finally {
    await page.keyboard.up("w");
  }
  expect((await pose(page)).height).toBeGreaterThan(2.65);
  expect(issues).toEqual([]);
});

test("the road crosses from Gusu to the park below a flyover and restores the lower level", async ({
  page,
}) => {
  test.setTimeout(65000);
  const issues = errors(page);
  await page.goto("/?place=ganjiang&prefetch=0");
  await ready(page);
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect.poll(async () => (await pose(page)).under, { timeout }).toBe(true);
    await expect(page.locator("#district")).toHaveText("苏州工业园区", { timeout });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  const p = await pose(page);
  expect(p.height).toBeLessThan(0.2);
  expect(p.under).toBe(true);
  await page.keyboard.press("f");
  await expect(page.locator("#notice")).toContainText("桥下");
  await page.goto("/");
  await ready(page);
  expect(await pose(page)).toMatchObject({ under: true });
  expect((await pose(page)).height).toBeLessThan(0.2);
  expect(issues).toEqual([]);
});

for (const [width, height] of [
  [1280, 760],
  [390, 844],
  [320, 640],
] as const) {
  test(
    "all six district labels avoid controls at " + width + "px, and both sky modes share the view",
    async ({ page }) => {
      test.setTimeout(75000);
      const issues = errors(page);
      await page.setViewportSize({ width, height });
      await page.goto("/sky-view?prefetch=0");
      const canvas = page.locator("main canvas");
      await expect(canvas).toHaveAttribute("data-ready", "true", { timeout });
      await expect(canvas).toHaveAttribute("data-mode", "whitebox");
      await expect(canvas).toHaveAttribute("data-detail", "six");
      await expect(page.locator(".marker:visible")).toHaveCount(6);
      const free = await page.locator(".marker:visible").evaluateAll((labels) => {
        const rects = [
          ...labels,
          ...document.querySelectorAll(".views,.area-stops,.layers,.zoom,aside"),
        ].map((e) => e.getBoundingClientRect());
        return rects
          .slice(0, labels.length)
          .every(
            (a, i) =>
              a.left >= 0 &&
              a.right <= innerWidth &&
              rects.every(
                (b, j) =>
                  i === j ||
                  a.left >= b.right ||
                  a.right <= b.left ||
                  a.bottom <= b.top ||
                  a.top >= b.bottom,
              ),
          );
      });
      expect(free).toBe(true);
      await page.getByRole("button", { name: "定位至苏州工业园区", exact: true }).click();
      await expect(page.locator("#sky-area")).toHaveValue("park");
      await expect(page.locator("#stops button:visible")).toHaveCount(10);
      await page.locator("#stops").getByRole("button", { name: "东方之门", exact: true }).click();
      await expect(canvas).toHaveAttribute("data-detail", "blocks", { timeout });
      const close = await canvas.getAttribute("data-camera");
      await page.locator("#sandbox").click();
      await expect(canvas).toHaveAttribute("data-mode", "sandbox", { timeout });
      await expect(canvas).toHaveAttribute("data-ready", "true", { timeout });
      expect(await canvas.getAttribute("data-camera")).toBe(close);
      await page.goBack();
      await expect(canvas).toHaveAttribute("data-mode", "whitebox", { timeout });
      await expect(canvas).toHaveAttribute("data-ready", "true", { timeout });
      expect(await canvas.getAttribute("data-camera")).toBe(close);
      await page.locator("#sky-area").selectOption("wujiang");
      await expect(page).toHaveURL(/area=wujiang/);
      await page.locator("#walk").click();
      await ready(page);
      await expect(page.locator("#location")).toHaveText("苏州湾文化中心");
      for (const id of ["areas", "map", "sky", "flight", "aerial", "nearby"])
        await page.locator("#" + id).click({ trial: true });
      expect(issues).toEqual([]);
    },
  );
}

for (const [width, height] of [
  [1280, 760],
  [390, 844],
  [320, 640],
] as const) {
  test(
    "Gate to the East side, detail downloads, discovery and return trip at " + width + "px",
    async ({ page }) => {
      test.setTimeout(80000);
      const issues = errors(page);
      await page.setViewportSize({ width, height });
      await page.goto("/sky-view?place=orient&side=east&prefetch=0");
      const canvas = page.locator("main canvas"),
        side = page.getByRole("combobox", { name: "观察方向" }),
        walk = page.locator("#walk");
      const camera = async () => JSON.parse((await canvas.getAttribute("data-camera"))!);
      await expect(canvas).toHaveAttribute("data-ready", "true", { timeout });
      await expect(canvas).toHaveAttribute("data-mode", "whitebox");
      await expect(side).toHaveValue("east");
      await expect(side).toBeInViewport();
      await expect(walk).toHaveAttribute("href", "/?place=orient&side=east&prefetch=0");
      const east = await camera();
      expect(east.angle).toBeCloseTo(Math.PI - 1.378, 4);
      await expect(page.getByRole("button", { name: "定位至东方之门", exact: true })).toBeHidden();
      for (const [key, angle] of [
        ["quay", Math.PI - 1.378 - Math.atan(0.539) - 0.17],
        ["south", Math.PI / 2 - 1.378],
        ["plan", 0],
        ["west", -1.378],
      ] as const) {
        await side.selectOption(key);
        await expect.poll(async () => (await camera()).angle, { timeout }).toBeCloseTo(angle, 4);
        await expect(canvas).toHaveAttribute("data-ready", "true", { timeout });
        expect(new URL(page.url()).searchParams.get("side")).toBe(key);
      }
      const west = await camera();
      expect({ x: west.x, z: west.z }).toEqual({ x: east.x, z: east.z });
      await expect(walk).toHaveAttribute("href", "/?place=orient&side=west&prefetch=0");
      expect(
        (await resources(page)).filter((r) =>
          /^(gate-trim|travel|museum-west|dressing|scene)-/.test(r.name),
        ),
      ).toEqual([]);
      await page.locator("#sandbox").click();
      await expect(canvas).toHaveAttribute("data-mode", "sandbox", { timeout });
      await expect(canvas).toHaveAttribute("data-ready", "true", { timeout });
      expect(await camera()).toEqual(west);
      await expect(side).toHaveValue("west");
      const assets = await resources(page);
      expect(assets.filter((r) => /^gate-trim-.*\.js$/.test(r.name))).toHaveLength(1);
      expect(
        assets.filter((r) =>
          /^(north-|south-|museum-west-|scene-|travel-|suzhou-north-|tiger-hill-|tongli-|ciyun-)/.test(
            r.name,
          ),
        ),
      ).toEqual([]);
      await walk.click();
      await ready(page);
      const start = selectDestination("?place=orient&side=west")!;
      const p = await pose(page);
      expect(p.x).toBeCloseTo(start.x, 2);
      expect(p.z).toBeCloseTo(start.z, 2);
      await expect(page.locator("#progress b")).toHaveText("1 / 43");
      await expect(page.locator("#nearby span")).not.toContainText("东方之门");
      await page.keyboard.down("w");
      try {
        await expect
          .poll(async () => (await pose(page)).x - start.x, { timeout })
          .toBeGreaterThan(1);
      } finally {
        await page.keyboard.up("w");
      }
      await page.locator("#center").click();
      await expect.poll(async () => (await pose(page)).yaw).toBeCloseTo(start.yaw, 3);
      await page.locator("#sky").click();
      await expect(canvas).toHaveAttribute("data-ready", "true", { timeout });
      await expect(side).toHaveValue("west");
      await side.selectOption("quay");
      await expect(walk).toHaveAttribute("href", "/?place=orient&side=quay&prefetch=0");
      await walk.click();
      await ready(page);
      const shore = selectDestination("?place=orient&side=quay")!;
      const landed = await pose(page);
      expect(landed.x).toBeCloseTo(shore.x, 2);
      expect(landed.z).toBeCloseTo(shore.z, 2);
      expect(landed.yaw).toBeCloseTo(shore.yaw, 3);
      await expect(page.locator("#progress b")).toHaveText("1 / 43");
      await page.locator("#sky").click();
      await expect(canvas).toHaveAttribute("data-ready", "true", { timeout });
      await expect(side).toHaveValue("quay");
      await side.selectOption("east");
      await walk.click();
      await ready(page);
      expect((await pose(page)).x).toBeCloseTo(lookup("orient")!.x, 2);
      await expect(page.locator("#progress b")).toHaveText("1 / 43");
      expect(issues).toEqual([]);
    },
  );
}
