import { expect, test, type Page } from "@playwright/test";
import { findPlace, local, museumGate, type Pose } from "../src/geography";

const museum = findPlace("museum")!;
const museumModule = /^museum-[\w-]{8}\.js$/;
function requests(page: Page) {
  const assets: string[] = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (path.startsWith("/assets/")) assets.push(path.split("/").at(-1)!);
  });
  return assets;
}
async function open(page: Page, query: string) {
  await page.goto("/?prefetch=0" + query);
  await expect(page.locator("#city")).toHaveAttribute("data-craft", "ready", { timeout: 15000 });
}
async function position(page: Page): Promise<Pose> {
  return JSON.parse((await page.locator("#city").getAttribute("data-pose"))!);
}
async function triangles(page: Page) {
  const frame = await page.locator("#city").getAttribute("data-frame");
  return Number(frame!.split("/")[1]);
}
async function travel(page: Page, name: string) {
  await page.locator("#map").click();
  await page.locator("#atlas").getByRole("button", { name, exact: true }).click();
  await expect(page.locator("#location")).toHaveText(name);
  const place = findPlace(name)!;
  await expect.poll(async () => (await position(page)).x).toBe(place.x);
}

test("walk through the museum gate, resume beneath the hall canopy and return on foot", async ({
  page,
}) => {
  test.setTimeout(50000);
  const assets = requests(page);
  await open(page, "&place=museum");
  expect(assets.filter((f) => museumModule.test(f))).toHaveLength(1);
  expect(assets.filter((f) => /^museum-shell-/.test(f))).toHaveLength(1);
  expect(assets.filter((f) => /^dongbei-[\w-]{8}\.js$/.test(f))).toHaveLength(1);
  expect(assets.filter((f) => /^dongbei-plan-[\w-]{8}\.js$/.test(f))).toHaveLength(1);
  const unexpected = /^(garden-|park-|street-|teaware-|chinese_|skyline-|map-|white-)/;
  expect(assets.filter((f) => unexpected.test(f))).toEqual([]);
  const walk = async (key: "w" | "s") => {
    await page.keyboard.down("Shift");
    await page.keyboard.down(key);
    try {
      await page.waitForFunction(
        ({ forward, z }) => {
          const pose = JSON.parse(document.querySelector<HTMLElement>("#city")!.dataset.pose!);
          return forward ? pose.z < z - 36.25 : pose.z > z - 0.6;
        },
        { forward: key === "w", z: museum.z },
        { timeout: 15500 },
      );
    } finally {
      await page.keyboard.up(key);
      await page.keyboard.up("Shift");
    }
  };
  await walk("w");
  await expect(page.locator("#location")).toHaveText(museum.name);
  await open(page, "");
  const p = await position(page);
  const [u, v] = local(p.x, p.z, museumGate, museumGate.angle);
  expect(Math.abs(u)).toBeLessThan(0.02);
  expect(v).toBeLessThan(-19.5);
  expect(v).toBeGreaterThan(-22.9);
  await walk("s");
  const back = await position(page);
  expect(Math.hypot(back.x - museum.x, back.z - museum.z)).toBeLessThan(1.5);
  expect(assets.filter((f) => unexpected.test(f))).toEqual([]);
});

test("the museum hides garden meshes after a trip through the atlas", async ({ page }) => {
  const assets = requests(page);
  await open(page, "&place=museum");
  // The craft flag comes from the decoder. Let the renderer submit its
  // newly mounted lamps before sampling the completed scene.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  const direct = await triangles(page);
  expect(direct).toBeGreaterThan(10000);
  await travel(page, "小飞虹");
  expect(await triangles(page)).toBeGreaterThan(direct);
  await travel(page, museum.name);
  await expect.poll(() => triangles(page)).toBe(direct);
  expect(assets.filter((f) => museumModule.test(f))).toHaveLength(1);
  expect(assets.filter((f) => /^museum-shell-/.test(f))).toHaveLength(1);
});

test("the map uses only outlines, the white model uses only the shell and other walks skip both", async ({
  page,
}) => {
  const assets = requests(page);
  await page.goto("/map?place=museum&prefetch=0");
  await expect(page.locator("#sz-museum")).toBeVisible();
  expect(assets.some((f) => f.startsWith("museum-plan-"))).toBe(true);
  expect(
    assets.filter(
      (f) =>
        museumModule.test(f) ||
        /^(museum-shell-|three-|scene-|geometry-reader-)|\.(glb|bin)$/.test(f),
    ),
  ).toEqual([]);
  assets.length = 0;
  await page.goto("/white.html?place=museum");
  await expect(page.getByRole("button", { name: museum.name, exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("main canvas")).toHaveAttribute("data-ready", "true");
  expect(assets.filter((f) => /^museum-shell-/.test(f))).toHaveLength(1);
  expect(
    assets.filter((f) => museumModule.test(f) || /^(scene-|collection-)|\.(glb|bin)$/.test(f)),
  ).toEqual([]);
  for (const place of ["canal", "garden"]) {
    assets.length = 0;
    await open(page, "&place=" + place);
    expect(assets.filter((f) => /^museum-/.test(f))).toEqual([]);
  }
});
