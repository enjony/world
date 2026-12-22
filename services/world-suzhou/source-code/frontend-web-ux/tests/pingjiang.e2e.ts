import { expect, test, type Page } from "@playwright/test";
import { bank, bridges, places, transform, type Point, type Pose } from "../src/geography";

type Reading = Pose & { height: number };

// Wait for the next published frame after releasing a key. The previous
// reading can be almost a tenth of a second behind the rendered walker.
function nextPose(page: Page) {
  return page.locator("#city").evaluate(
    (canvas) =>
      new Promise<Reading>((resolve) => {
        const observer = new MutationObserver(() => {
          observer.disconnect();
          resolve(JSON.parse(canvas.getAttribute("data-pose")!));
        });
        observer.observe(canvas, { attributeFilter: ["data-pose"] });
      }),
  );
}

async function walk(page: Page, start: Reading, [x, z]: Point) {
  const dx = x - start.x,
    dz = z - start.z;
  const turn = Math.atan2(dx, -dz) - start.yaw;
  const drag = -Math.atan2(Math.sin(turn), Math.cos(turn)) / 0.0044;
  const { width, height } = page.viewportSize()!;
  await page.mouse.move((width - drag) / 2, height / 2);
  await page.mouse.down();
  await page.mouse.move((width + drag) / 2, height / 2, { steps: 4 });
  await page.mouse.up();

  // Brake a little before the waypoint. Project onto the direction of
  // travel so a slow frame cannot skip the stop and leave W held down.
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(
      ({ x, z, dx, dz }) => {
        const pose: Reading = JSON.parse(
          document.querySelector<HTMLElement>("#city")!.dataset.pose!,
        );
        return (x - pose.x) * dx + (z - pose.z) * dz < 0.15 * Math.hypot(dx, dz);
      },
      { x, z, dx, dz },
      { timeout: 24_000 },
    );
  } catch (cause) {
    const last = await page.locator("#city").getAttribute("data-pose");
    throw new Error("Could not reach " + [x, z] + ", last position " + last, { cause });
  } finally {
    await page.keyboard.up("w");
  }
  const end = await nextPose(page);
  expect(Math.hypot(x - end.x, z - end.z), "waypoint " + [x, z]).toBeLessThan(0.45);
  return end;
}

test("walk from Pingjiang Road to both banks of Zhong'an Bridge and back without fast travel", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const spawn = places.find((p) => p.id === "canal")!;
  const bridge = bridges.find((b) => b.id === 838938432)!;
  const bankPoint = (sign: number) =>
    transform(bridge.x, bridge.z, bridge.axis, sign * (bridge.length / 2 + 0.75), 0);
  const road = [spawn.z, -214, -226, -238].map((z): Point => [bank(z).road, z]);
  const visits: string[] = [];
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) visits.push(frame.url());
  });
  await page.goto("/?prefetch=0");
  await expect(page.locator("#city")).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  await expect(page.locator("#location")).toHaveText(spawn.name);
  let pose = await nextPose(page);
  expect([pose.x, pose.z]).toEqual([spawn.x, spawn.z]);
  await test.step("follow the centre of the street to the east landing", async () => {
    for (const waypoint of road) {
      pose = await walk(page, pose, waypoint);
      expect(Math.abs(pose.x - bank(pose.z).road)).toBeLessThan(0.45);
    }
    pose = await walk(page, pose, bankPoint(1));
    expect(pose.height).toBeLessThan(0.05);
    await expect(page.locator("#location")).toHaveText(bridge.name);
  });
  for (const side of [-1, 1]) {
    await test.step(side < 0 ? "cross west" : "return east", async () => {
      pose = await walk(page, pose, [bridge.x, bridge.z]);
      expect(pose.height).toBeGreaterThan(bridge.rise);
      pose = await walk(page, pose, bankPoint(side));
      expect(pose.height).toBeLessThan(0.05);
    });
  }
  await test.step("return along the same road to the canal", async () => {
    for (const waypoint of road.slice().reverse()) pose = await walk(page, pose, waypoint);
    pose = await walk(page, pose, [spawn.x, spawn.z]);
    await expect(page.locator("#location")).toHaveText(spawn.name);
    await expect(page).toHaveURL("/?prefetch=0");
    expect(visits).toEqual([page.url()]);
  });
});
