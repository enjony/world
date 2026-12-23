// Run against the built client. Deliberately withhold one transfer while
// exercising real controls. No game internals or developer globals required.
import { detailFile } from "./release-parts.mjs";
import { chromium, expect } from "@playwright/test";
const origin = process.argv[2] || "http://127.0.0.1:5298/";
const browser = await chromium.launch({ channel: "chrome" });
const saveKey = "world-xmu:save:v1";
try {
  for (const scenario of ["cancel", "teleport", "failure", "flight", "tour", "roof", "bridge"]) {
    const page = await browser.newPage({ viewport: { width: 1360, height: 880 } });
    try {
      const errors = [],
        saves = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (new URL(r.url()).pathname === "/api/save") saves.push(r.method());
      });
      const world = page.locator("#world");
      let release = Promise.withResolvers();
      let requests = 0;
      await page.route(detailFile, async (route) => {
        requests++;
        if (scenario === "failure" && requests <= 3) return route.abort();
        await release.promise;
        await route.continue();
      });
      // These checks hold back a prefetched transfer. A real 3G estimate
      // intentionally parks it. release-loading.mjs covers those networks.
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "connection", { value: { effectiveType: "4g" } });
      });
      await page.goto(origin, { waitUntil: "commit" });
      await page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length);
      await expect(world).toHaveAttribute("data-buildings", "gate");
      await expect(page.locator("#enter")).toBeVisible();
      await expect.poll(() => requests).toBeGreaterThan(0);
      if (scenario === "flight") {
        await page.keyboard.press("f");
        await expect(world).toHaveAttribute("data-travel", "jet");
        release.resolve();
        await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 20000 });
        await expect(world).toHaveAttribute("data-travel", "jet");
        await page.locator("#pause").click();
        await page.locator("#save").click();
        await page.reload({ waitUntil: "commit" });
        await expect(world).toHaveAttribute("data-travel", "jet", { timeout: 15000 });
        await page.keyboard.press("f");
        await expect(world).toHaveAttribute("data-pose", "Drop");
        await expect(world).toHaveAttribute("data-travel", "walk", { timeout: 15000 });
      } else if (scenario === "roof" || scenario === "bridge") {
        const bridge = scenario === "bridge";
        release.resolve();
        await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 20000 });
        await page.locator("#pause").click();
        await page.locator("#save").click();
        await page.evaluate(
          ({ key, player }) => {
            const data = JSON.parse(localStorage.getItem(key));
            Object.assign(data.state, { player, flightY: 120, biking: true });
            localStorage.setItem(key, JSON.stringify(data));
          },
          {
            key: saveKey,
            player: bridge ? { x: -870.5, z: 276.75, yaw: 0 } : { x: -757, z: -337, yaw: 0 },
          },
        );
        await page.reload({ waitUntil: "commit" });
        await expect(page.locator("#flight")).toContainText(bridge ? "桥面降落" : "屋顶降落", {
          timeout: 15000,
        });
        await page.keyboard.press("f");
        await expect(world).toHaveAttribute("data-pose", "Drop");
        await expect(world).toHaveAttribute("data-surface", scenario, { timeout: 20000 });
        await page.locator("#pause").click();
        await page.locator("#save").click();
        const saved = await page.evaluate((key) => localStorage.getItem(key), saveKey);
        const before = requests;
        release = Promise.withResolvers();
        await page.reload({ waitUntil: "commit" });
        // Keep the previous save intact and the controls locked until its
        // surface exists, even with water directly below the character.
        try {
          await expect.poll(() => requests).toBeGreaterThan(before);
          await expect(page.locator("#hud")).toBeHidden();
          expect(await page.evaluate((key) => localStorage.getItem(key), saveKey)).toBe(saved);
        } finally {
          release.resolve();
        }
        await expect(world).toHaveAttribute("data-surface", scenario, { timeout: 15000 });
        await expect(world).toHaveAttribute("data-travel", "walk");
        if (bridge) await expect(page.locator("#location")).toHaveText("演武大桥");
      } else {
        await page.locator("#pause").click();
        const menu = page.locator("#menu");
        const destination = page.getByRole("button", { name: "传送到水上运动中心", exact: true });
        const button = page.locator(scenario === "tour" ? "#collegeTour" : "#slopeOpen");
        if (scenario === "failure") {
          await expect(world).toHaveAttribute("data-buildings", "error", { timeout: 15000 });
        }
        await (scenario === "teleport" ? destination : button).click();
        await expect(page.locator("#mapHint")).toContainText("正在载入");
        if (scenario === "cancel") await page.keyboard.press("Escape");
        release.resolve();
        await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 20000 });
        if (scenario === "cancel") {
          await expect(menu).toBeHidden();
          await expect(page.locator("#slopeMap")).toHaveCount(0);
          await expect(page.locator("#location")).toHaveText("大南校门");
        } else if (scenario === "tour") {
          await expect(page.locator("#viewfinder")).toBeVisible({ timeout: 15000 });
          await page.locator("#visitSite").click();
          await expect(page.locator("#hud")).toBeVisible();
          await expect(page.locator("#location")).not.toHaveText("大南校门");
        } else if (scenario === "teleport") {
          await expect(page.locator("#location")).toHaveText("水上运动中心");
          await expect(world).toHaveAttribute("data-watersports", "ready", { timeout: 20000 });
          await page.reload({ waitUntil: "commit" });
          await expect(page.locator("#location")).toHaveText("水上运动中心", { timeout: 20000 });
          await expect(world).toHaveAttribute("data-buildings", "ready");
        } else {
          await page.locator("#slopeArea").selectOption("海韵");
          await expect(page.locator("#hillIndex")).toContainText("/ 7");
          await page.locator("#slopeGo").click();
          await expect(menu).toBeHidden();
          expect(requests).toBe(4);
        }
      }
      expect(saves).toEqual([]);
      expect(errors).toEqual([]);
      console.log(scenario, "OK");
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
