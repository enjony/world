import { expect, test } from "@playwright/test";
import { bank, bridges, findPlace, local, poseOf, type Point, type Pose } from "../src/geography";
import { grade } from "../src/walking";
import canal from "../../../data/survey/canal.json" with { type: "json" };

test("walk the covered bridge from bank to bank and back using the keyboard", async ({ page }) => {
  test.setTimeout(60_000);
  const [[a, b], [c, d]] = canal.controls["485084818"] as [Point, Point];
  const bridge = {
    x: (a + c) / 2,
    z: (b + d) / 2,
    axis: Math.atan2(d - b, c - a),
    span: Math.hypot(c - a, d - b),
  };
  const city = page.locator("#city");
  await page.goto("/?place=garden&prefetch=0");
  await expect(city).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  await expect(page.locator("#location")).toHaveText("小飞虹");

  // Measure progress along the diagonal span from the public pose readout.
  // The camera and walker move only in response to the actual key events.
  async function reach(direction: number, distance: number) {
    const position = await page.waitForFunction(
      ({ bridge, direction, distance }) => {
        const raw = document.querySelector<HTMLElement>("#city")?.dataset.pose;
        if (!raw) return false;
        const { x, z, height }: Pose & { height: number } = JSON.parse(raw);
        const dx = x - bridge.x,
          dz = z - bridge.z;
        const c = Math.cos(bridge.axis),
          s = Math.sin(bridge.axis);
        if (direction * (dx * c + dz * s) < distance) return false;
        return { height, sideways: Math.abs(dz * c - dx * s) };
      },
      { bridge, direction, distance },
      { timeout: 18_000 },
    );
    const sample = await position.jsonValue();
    await position.dispose();
    if (!sample) throw new Error("No bridge position reported");
    expect(sample.sideways).toBeLessThan(0.18);
    return sample.height;
  }

  // The arrival point is at the crest. Start on the east bank for the
  // full crossings, keeping the same facing direction the entire way.
  for (const [key, direction, cross] of [
    ["w", 1, false],
    ["s", -1, true],
    ["w", 1, true],
  ] as const) {
    await page.keyboard.down(key);
    try {
      if (cross) expect(await reach(direction, 0)).toBeGreaterThan(0.38);
      // The deck extends 0.75 m beyond each surveyed endpoint and the west
      // pavilion's first step follows a further 0.79 m beyond the deck.
      expect(await reach(direction, bridge.span / 2 + 1)).toBeLessThan(0.1);
    } finally {
      await page.keyboard.up(key);
    }
  }
});

test.describe("portrait touch controls", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("push the joystick straight up from Zhong'an Bridge and across Daru Lane to the west bank", async ({
    page,
    context,
  }) => {
    test.setTimeout(75_000);
    type Reading = Pose & { height: number };
    const city = page.locator("#city");
    const stick = page.getByRole("button", { name: "行走摇杆" });
    const touch = await context.newCDPSession(page);
    const read = async (): Promise<Reading> => JSON.parse((await city.getAttribute("data-pose"))!);
    const saved = () =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem("world-suzhou:walk:v1") ?? "null") as Pose | null,
      );

    async function cross(id: "bridge" | "lane") {
      const place = findPlace(id)!;
      const bridge = bridges.find((b) => b.name === place.name)!;
      const half = bridge.length / 2;
      await expect(city).toHaveAttribute("data-pose", /.+/, { timeout: 15_000 });
      await expect(page.locator("#location")).toHaveText(place.name);
      await expect.poll(read).toMatchObject(poseOf(place));
      const start = await read();
      if (id === "lane") {
        expect(local(start.x, start.z, bridge, bridge.axis)[0]).toBeGreaterThan(half);
        expect(start.x).toBeGreaterThan(bank(start.z).east);
        expect(start.height).toBeLessThan(0.04);
      } else {
        expect(start.height).toBeCloseTo(bridge.rise + 0.04, 3);
      }

      // Observe the public pose on each part of the crossing while one
      // continuous finger drag controls the walker. West is negative local X.
      const samples = [start];
      const box = await stick.boundingBox();
      if (!box) throw Error("Walking joystick is missing");
      const finger = (fraction: number) => ({
        x: box.x + box.width / 2,
        y: box.y + box.height * fraction,
        id: 1,
      });
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [finger(0.5)],
      });
      try {
        await touch.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [finger(0.11)],
        });
        const checkpoints =
          id === "lane"
            ? [half * 0.55, 0, -half * 0.55, -half - 0.85]
            : [-half * 0.55, -half - 0.85];
        for (const limit of checkpoints) {
          const hit = await page.waitForFunction(
            ({ bridge, limit }) => {
              const p: Reading = JSON.parse(
                document.querySelector<HTMLElement>("#city")!.dataset.pose!,
              );
              const u =
                (p.x - bridge.x) * Math.cos(bridge.axis) + (p.z - bridge.z) * Math.sin(bridge.axis);
              return u <= limit ? p : false;
            },
            { bridge, limit },
            { timeout: 15_000 },
          );
          const p = await hit.jsonValue();
          await hit.dispose();
          if (!p) throw Error("No position reported on " + place.name);
          samples.push(p);
        }
      } finally {
        await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      }

      // A report published after release includes the final fraction of a step.
      const end = await city.evaluate(
        (node) =>
          new Promise<Reading>((resolve) => {
            const observer = new MutationObserver(() => {
              observer.disconnect();
              resolve(JSON.parse(node.getAttribute("data-pose")!));
            });
            observer.observe(node, { attributeFilter: ["data-pose"] });
          }),
      );
      for (const p of [...samples, end]) {
        expect(p.yaw).toBe(start.yaw);
        expect(p.pitch).toBe(start.pitch);
        const drift = (p.x - start.x) * Math.cos(start.yaw) + (p.z - start.z) * Math.sin(start.yaw);
        expect(Math.abs(drift)).toBeLessThan(0.1);
        expect(p.height).toBeCloseTo(grade(p.x, p.z), 4);
      }
      if (id === "lane") {
        const [, up, crest, down] = samples;
        expect(up!.height).toBeGreaterThan(0.3);
        expect(crest!.height).toBeGreaterThan(bridge.rise);
        expect(crest!.height).toBeGreaterThan(up!.height);
        expect(crest!.height).toBeGreaterThan(down!.height);
      }
      expect(samples.at(-2)!.height).toBeGreaterThan(0.3);
      expect(local(end.x, end.z, bridge, bridge.axis)[0]).toBeLessThan(-half - 0.75);
      expect(end.x).toBeLessThan(bank(end.z).west);
      expect(end.height).toBeCloseTo(0.012, 3);
      const { height, ...pose } = end;
      await expect.poll(saved, { timeout: 10_000 }).toEqual(pose);
      expect(await read()).toEqual(end);
      await test.info().attach(id + "-crossing", {
        body: JSON.stringify({ samples, end }),
        contentType: "application/json",
      });
      return end;
    }

    await page.goto("/?place=bridge&prefetch=0");
    await cross("bridge");
    await page.getByRole("button", { name: "游览图", exact: true }).tap();
    await page.locator("#atlas").getByRole("button", { name: "大儒巷", exact: true }).tap();
    await expect(page.locator("#atlas")).toBeHidden();
    await expect(page).toHaveURL(/place=lane/);
    const west = await cross("lane");
    await page.goto("/?prefetch=0");
    await expect(city).toHaveAttribute("data-pose", /.+/, { timeout: 15_000 });
    expect(await read()).toEqual(west);
  });
});
