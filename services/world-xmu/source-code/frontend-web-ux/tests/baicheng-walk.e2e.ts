import { expect, test } from "@playwright/test";
for (const mobile of [false, true]) {
  test.describe(mobile ? "touch" : "keyboard", () => {
    if (mobile)
      test.use({
        userAgent:
          "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1",
        isMobile: true,
        hasTouch: true,
        viewport: { width: 390, height: 844 },
      });
    test("从白城校门上桥，桥上读档，再走到沙滩并原路返回", async ({ page }, info) => {
      test.setTimeout(90000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (new URL(r.url()).pathname === "/api/save") errors.push("save traffic");
      });
      await page.goto("/?gate=baicheng");
      const canvas = page.locator("#world");
      await expect(canvas).toHaveAttribute("data-buildings", "ready", { timeout: 30000 });
      await page.waitForFunction(() => !!window.game?.footbridge);
      await page.getByRole("button", { name: "从校门出发" }).click();
      await expect(page.locator("#hud")).toBeVisible();
      const walk = async (start: number, to: number, leaveGate = false) => {
        const result = await page.evaluate(
          ({ start, to, leaveGate }) => {
            const g = window.game,
              b = g.footbridge!;
            const pos = (i: number) => {
              const t = i / 120,
                u = Math.min(1, Math.max(0, t));
              return b.curve
                .getPointAt(u)
                .addScaledVector(b.curve.getTangentAt(u), (t - u) * b.length);
            };
            if (leaveGate) {
              if (Math.hypot(g.player.x + 283.3, g.player.z - 155) > 4.1)
                throw Error("Did not start at the gate");
              for (const p of [{ x: -281, z: 169 }, pos(start)]) {
                const d = () => Math.hypot(g.player.x - p.x, g.player.z - p.z);
                for (let i = 0; i < 580 && d() > 0.08; i++) {
                  g.view = Math.atan2(p.x - g.player.x, g.player.z - p.z);
                  g.tick(1 / 60, 0, 1, false, false);
                }
                if (d() > 0.08) throw Error("Blocked on the way to the first stair");
              }
            }
            const delta = Math.sign(to - start);
            let maxStep = 0,
              steps = 0;
            for (let i = start + delta; i !== to + delta; i += delta) {
              const p = pos(i),
                d = () => Math.hypot(g.player.x - p.x, g.player.z - p.z);
              for (let k = 0; k < 60 && d() > 0.05; k++) {
                const y = g.height;
                g.view = Math.atan2(p.x - g.player.x, g.player.z - p.z);
                g.tick(1 / 60, 0, 1, false, false);
                const rise = Math.abs(g.height - y);
                if (rise > 0.02) steps++;
                maxStep = Math.max(maxStep, rise);
                if (g.boating || g.flying || g.onRoof) throw Error("Wrong travel mode");
              }
              if (d() > 0.05 || (i >= 1 && i < 120 && !g.onFootbridge))
                throw Error("Blocked at " + [i, p.x, p.z]);
            }
            g.speed = 0;
            return { y: g.height, steps, maxStep, bridge: g.onFootbridge };
          },
          { start, to, leaveGate },
        );
        expect(result.maxStep).toBeLessThan(0.18);
        return result;
      };
      await walk(-11, 14, true);
      await expect(canvas).toHaveAttribute("data-surface", "bridge");
      await expect(page.locator("#bike")).toBeHidden();
      await page.screenshot({ path: info.outputPath("north.jpg") });
      const mid = await walk(14, 60);
      expect(mid.y).toBeCloseTo(15.3, 2);
      await expect(page.locator("#location")).toHaveText("白城天桥");
      await page.screenshot({ path: info.outputPath("crest.jpg") });
      await page.locator("#pause").click();
      await page.locator("#save").click();
      await expect(page.locator("#saveStatus")).toContainText("已保存");
      // A gate URL reopens the photo tour. Return through the ordinary game entry.
      await page.goto("/");
      await expect(canvas).toHaveAttribute("data-surface", "bridge", { timeout: 30000 });
      expect(await page.evaluate(() => window.game.height)).toBeCloseTo(mid.y, 3);
      await walk(60, 100);
      await page.screenshot({ path: info.outputPath("south.jpg") });
      expect((await walk(100, 131)).bridge).toBe(false);
      await expect(canvas).toHaveAttribute("data-surface", "ground");
      const back = await walk(131, -11);
      expect(back.bridge).toBe(false);
      expect(back.steps).toBeGreaterThan(140);
      // Walkable stairs must not obstruct either 12 m carriageway below.
      const blocked = await page.evaluate(() => {
        const g = window.game;
        for (const [ax, az, bx, bz] of [
          [-273, 188.7, -232.5, 204.8],
          [-274.9, 205.7, -238.2, 216.6],
        ] as const) {
          const dx = bx - ax,
            dz = bz - az,
            len = Math.hypot(dx, dz);
          for (const offset of [-4, -2, 0, 2, 4])
            for (let i = 0; i < len; i += 0.15) {
              const x = ax + (i * dx - offset * dz) / len,
                z = az + (i * dz + offset * dx) / len;
              if (g.solid(x, z, 1.1)) return { x, z };
            }
        }
        return null;
      });
      expect(blocked).toBeNull();
      expect(errors).toEqual([]);
    });
  });
}
