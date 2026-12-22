import { expect, test, type Page } from "@playwright/test";
import type { Point, Pose } from "../src/geography";
import { east, end, entry, ground, half, hip, outer, terrace, bend } from "../src/site";

type Reading = Pose & { height: number };
const city = "#city";

// The canvas reports its current position every few frames. Read the next
// report after key-up so the last step is included before aiming again.
function read(page: Page) {
  return page.locator(city).evaluate(
    (node) =>
      new Promise<Reading>((resolve) => {
        const observer = new MutationObserver(() => {
          observer.disconnect();
          resolve(JSON.parse(node.getAttribute("data-pose")!));
        });
        observer.observe(node, { attributeFilter: ["data-pose"] });
      }),
  );
}

async function begin(page: Page, place: string) {
  await page.goto("/?prefetch=0&place=" + place);
  await expect(page.locator(city)).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  await expect(page.locator(city)).toHaveAttribute("data-pose", /.+/);
  return read(page);
}

async function record(page: Page, label: string, p: Reading) {
  const info = test.info();
  const path = info.outputPath(label + ".png");
  await page.screenshot({ path });
  await info.attach(label, { path, contentType: "image/png" });
  await info.attach(label + "-position", {
    body: JSON.stringify(p),
    contentType: "application/json",
  });
}

test("a walker stops at unloaded Taiping walls, continues after reconnect, and can reopen there", async ({
  page,
  context,
}) => {
  test.setTimeout(50_000);
  const key = "world-changsha:walk:v1";
  const requested: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => requested.push(new URL(r.url()).pathname));
  await page.addInitScript((key) => {
    if (localStorage.getItem(key) === null)
      localStorage.setItem(key, JSON.stringify({ x: 316.3, z: -1007, yaw: Math.PI, pitch: 0 }));
  }, key);
  await page.goto("/?prefetch=0");
  await expect(page.locator(city)).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  const south = () => requested.filter((path) => path.includes("/blocks_2-"));
  expect(south()).toHaveLength(0);
  await context.setOffline(true);
  try {
    await page.waitForFunction(() => !navigator.onLine);
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    await expect(page.locator("#notice")).toContainText("离线", { timeout: 18_000 });
    // Keep pressing through several updates. The next strip contains OSM
    // building 1527594631 near (306, -955). Never enter its unsurveyed area.
    const edge = await read(page);
    expect(edge.z).toBeGreaterThan(-966);
    expect(edge.z).toBeLessThanOrEqual(-965.5);
    expect((await read(page)).z).toBe(edge.z);
    expect(south()).toHaveLength(0);
    await context.setOffline(false);
    await page.waitForFunction(
      () => JSON.parse(document.querySelector("canvas")!.dataset.pose!).z > -956,
    );
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
    await context.setOffline(false);
  }
  expect(south()).toHaveLength(1);
  const entered = await read(page);
  expect(entered.z).toBeLessThan(-953);
  await page.keyboard.down("d");
  try {
    await page.waitForFunction(
      () => JSON.parse(document.querySelector("canvas")!.dataset.pose!).x < 313,
    );
    const wall = await read(page);
    expect(wall.x).toBeGreaterThan(311.4);
    expect(wall.x).toBeLessThan(313);
  } finally {
    await page.keyboard.up("d");
  }
  const saved = await read(page);
  await page.reload();
  await expect(page.locator(city)).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  expect(await read(page)).toEqual(saved);
  expect(requested).not.toContain("/api/save");
  expect(errors).toEqual([]);
});

async function face(page: Page, start: Reading, yaw: number, pitch: number) {
  const change = yaw - start.yaw;
  const dragX = -Math.atan2(Math.sin(change), Math.cos(change)) / 0.0044;
  const dragY = (pitch - start.pitch) / 0.0044;
  const { width, height } = page.viewportSize()!;
  await page.mouse.move((width - dragX) / 2, (height - dragY) / 2);
  await page.mouse.down();
  await page.mouse.move((width + dragX) / 2, (height + dragY) / 2, { steps: 4 });
  await page.mouse.up();
}

async function step(page: Page, start: Reading, [x, z]: Point, pitch: number, label?: string) {
  const dx = x - start.x,
    dz = z - start.z;
  await face(page, start, Math.atan2(dx, -dz), pitch);
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(
      ({ x, z, dx, dz }) => {
        const p: Reading = JSON.parse(document.querySelector<HTMLElement>("#city")!.dataset.pose!);
        // At 2.53 m/s a pose report can trail the walker by about 0.25 m.
        // Release W before the goal and check the actual stop below.
        return (x - p.x) * dx + (z - p.z) * dz < 0.3 * Math.hypot(dx, dz);
      },
      { x, z, dx, dz },
      { timeout: 25_000 },
    );
  } catch (cause) {
    const last = await page.locator(city).getAttribute("data-pose");
    throw new Error("Stopped toward " + [x, z] + ", last position " + last, { cause });
  } finally {
    await page.keyboard.up("w");
  }
  const p = await read(page);
  expect(Math.hypot(p.x - x, p.z - z), "destination " + [x, z]).toBeLessThan(0.5);
  expect(Math.abs(p.pitch - pitch)).toBeLessThan(0.012);
  if (label) await record(page, label, p);
  return p;
}

test("walk through the Taiping arch, turn around with the mouse and return", async ({ page }) => {
  test.setTimeout(70_000);
  const start = await begin(page, "taiping");
  await expect(page.locator("#location")).toHaveText("太平老街");
  await record(page, "gate-outside", start);
  let p = await step(page, start, [318.1, -1129], 0.14, "gate-approach");
  p = await step(page, p, [317.96, -1116], 0.03, "gate-inside");
  expect(p.height).toBeCloseTo(0.039, 3);
  p = await step(page, p, [317.96, -1120], 0.21, "gate-reverse");
  p = await step(page, p, [start.x, start.z], 0.035);
  expect(Math.cos(p.yaw - start.yaw)).toBeLessThan(-0.99);
  await face(page, p, start.yaw, start.pitch);
  const returned = await read(page);
  expect(Math.cos(returned.yaw - start.yaw)).toBeGreaterThan(0.999);
  await record(page, "gate-return", returned);
});

test("climb the south switchback to the terrace and descend the north flights", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const lower = (hip + outer) / 2,
    upper = (east + hip) / 2,
    elbow = (bend + end) / 2;
  let p = await begin(page, "jiangge");
  await expect(page.locator("#location")).toHaveText("杜甫江阁");
  await record(page, "jiangge-start", p);
  p = await step(page, p, [23, 0], 0.06, "jiangge-approach");
  p = await step(page, p, [lower, 0], -0.14);
  expect(p.height).toBeCloseTo(ground, 3);
  p = await step(page, p, [lower, entry + 1.7], -0.27, "south-steps");
  expect(p.height).toBeGreaterThan(ground);
  expect(p.height).toBeLessThan(half);
  p = await step(page, p, [lower, elbow], -0.18, "south-landing");
  expect(p.height).toBeCloseTo(half, 3);
  p = await step(page, p, [upper, elbow], -0.24);
  expect(p.height).toBeCloseTo(half, 3);
  p = await step(page, p, [upper, 0], -0.09, "south-top");
  expect(p.height).toBeCloseTo(terrace, 3);
  p = await step(page, p, [10.1, 0], 0.24);
  await face(page, p, -0.025, 0.035);
  p = await read(page);
  await record(page, "jiangge-terrace", p);
  expect(p.height).toBeCloseTo(terrace, 3);
  p = await step(page, p, [upper, 0], -0.24);
  p = await step(page, p, [upper, -elbow], -0.43, "north-landing");
  expect(p.height).toBeCloseTo(half, 3);
  p = await step(page, p, [lower, -elbow], -0.34);
  p = await step(page, p, [lower, 0], -0.2, "north-foot");
  expect(p.height).toBeCloseTo(ground, 3);
  p = await step(page, p, [29, 0], 0.04);
  await face(page, p, -Math.PI / 2, 0.27);
  p = await read(page);
  await record(page, "jiangge-return", p);
  expect(p.height).toBeCloseTo(ground, 3);
});

test.describe("touch controls", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("swipe to look, hold the walk joystick, release and toggle the speed button", async ({
    page,
  }) => {
    const start = await begin(page, "taiping");
    const pad = page.getByRole("button", { name: "行走摇杆" });
    await expect(pad).toBeVisible();
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number, y?: number) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: x === undefined ? [] : [{ x, y: y!, id: 1, radiusX: 4, radiusY: 4 }],
      });
    await touch("touchStart", 298, 398);
    await touch("touchMove", 264, 427);
    await touch("touchEnd");
    const turn = await read(page);
    expect(turn.yaw - start.yaw).toBeGreaterThan(0.1);
    expect(turn.pitch - start.pitch).toBeGreaterThan(0.08);
    const box = (await pad.boundingBox())!;
    await touch("touchStart", box.x + box.width / 2, box.y + box.height / 2);
    await touch("touchMove", box.x + box.width / 2, box.y + box.height * 0.13);
    try {
      await page.waitForFunction(
        (z) => {
          const pose: Reading = JSON.parse(
            document.querySelector<HTMLElement>("#city")!.dataset.pose!,
          );
          return pose.z > z + 2.5;
        },
        turn.z,
        { timeout: 10_000 },
      );
      await record(page, "joystick-held", await read(page));
    } finally {
      await touch("touchEnd");
    }
    const stopped = await read(page);
    expect(stopped.z - turn.z).toBeGreaterThan(2.5);
    expect(stopped.x - turn.x).toBeLessThan(-0.19);
    await page.getByRole("button", { name: "切换快走" }).tap();
    await expect(page.locator("#fast")).toHaveAttribute("aria-pressed", "true");
    const after = await read(page);
    expect([after.x, after.z]).toEqual([stopped.x, stopped.z]);
    await record(page, "joystick-released", after);
    await cdp.detach();
  });
});
