import { expect, test } from "@playwright/test";
import type { Game } from "../src/pages/home/game";

declare global {
  interface Window {
    game: Game;
  }
}

// Use the staged world, including the other buildings, trees, railings,
// retaining walls, gates and signs. Exercise both compiled geometry tiers.
// The three named sites have separate real-time input and reload tests.
for (const tier of ["mobile", "high"]) {
  test.describe(tier, () => {
    if (tier === "mobile")
      test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    test("outdoor stair round trips with full campus collision · " + tier, async ({ page }) => {
      test.setTimeout(120000);
      await page.goto("/?quality=" + tier);
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 60000,
      });
      await expect(page.locator("#world")).toHaveAttribute("data-quality", tier);
      await page.waitForFunction(() => window.game?.walks);
      const report = await page.evaluate(() => {
        const game = window.game;
        const crowd = game.crowd;
        // Each deck occurs in several cells. Read the index in development
        // only, without adding a second runtime list or a public debug API.
        const all = new Set([...game.walks!["decks"].values()].flat());
        const stairs = [...all].filter((p) => !p.floor && p.count);
        const failures: string[] = [];
        // An unmasked street tree once grew through both floors in the
        // Nanguang dining room. Include the actual planted district here.
        if (game.solid(-539.46, -73.49, 0.3)) failures.push("tree in Nanguang dining room");
        let trips = 0;
        // Simulation time is stepped synchronously during this survey. Keep
        // passers-by out of the static obstruction test.
        game.crowd = undefined;
        try {
          for (const flight of stairs) {
            const { x, z, c, s, depth, run, top, profile } = flight;
            // Economics has a bronze monument on the central axis, leaving
            // two equally important paths on either side of its stone plinth.
            const split = Math.hypot(x + 1084.79, z + 499.62) < 0.2;
            for (const lane of split ? [-4.3, 4.3] : [0]) {
              game.reset();
              const front = depth + 1.1;
              const start = { x: x + lane * c + front * s, z: z - lane * s + front * c };
              const at = (why: string) =>
                failures.push(why + " at " + [x, z, lane].map((n) => n.toFixed(2)).join(", "));
              if (
                !game.walkTo(start, Math.atan2(-s, c)) ||
                Math.hypot(game.player.x - start.x, game.player.z - start.z) > 0.001
              ) {
                at("blocked approach");
                continue;
              }
              // The player needs enough room to stand on the last course before the
              // closed door. Stopping on its leading edge misses buried thresholds.
              if (run < 0.25 - 1e-6) {
                at("short tread");
                continue;
              }
              const base = game.height;
              const position = () => (game.player.x - x) * s + (game.player.z - z) * c;
              const walk = (direction: number, arrived: () => boolean) => {
                for (let i = 0; i < 900; i++) {
                  const y = game.height;
                  game.tick(1 / 60, 0, direction, false, false);
                  if (Math.abs(y - game.height) > 0.245) return false;
                  if (arrived()) return true;
                }
                return false;
              };
              if (
                !walk(
                  1,
                  () =>
                    position() <= -depth + (profile?.first ?? run) - 0.18 &&
                    Math.abs(game.height - top) < 0.006,
                ) ||
                game.height - base < 0.05
              ) {
                at("top course");
                continue;
              }
              const saved = game.snapshot();
              game.restore(saved);
              if (
                Math.abs(game.height - top) > 0.006 ||
                Math.hypot(game.player.x - saved.player.x, game.player.z - saved.player.z) > 0.001
              ) {
                at("resume");
                continue;
              }
              if (
                !walk(-1, () => position() >= front - 0.06) ||
                Math.abs(base - game.height) > 0.08
              ) {
                at("descent");
                continue;
              }
              trips++;
            }
          }
        } finally {
          game.reset();
          game.crowd = crowd;
        }
        return { flights: stairs.length, trips, failures };
      });
      expect(report.failures).toEqual([]);
      expect(report.flights).toBeGreaterThanOrEqual(574);
      expect(report.trips).toBe(report.flights + 1);
    });

    test("turns at both science doors and in the Nanguang aisle keep the walker visible", async ({
      page,
    }) => {
      await page.goto("/?quality=" + tier);
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 60000,
      });
      // The buildings can finish loading before the game is interactive.
      await page.waitForFunction(() => window.game?.walks);
      await expect(page.locator("#world")).toHaveAttribute("data-quality", tier);
      // Sweep the camera at the narrowest turns. The actual walks and
      // floor changes have separate keyboard and touch checks.
      const frames = await page.evaluate(async () => {
        const g = window.game;
        const lost: number[][] = [];
        const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));
        for (const [ox, oz, angle, u, v, heading, floor, height] of [
          [-700.44, -154.78, -Math.PI / 2 - 0.4, 0, 45.8, Math.PI, 0, 12.81],
          [-702, -151.1, -0.4, 15.47, 32.52, Math.PI, 0, 12.81],
          [-514.65, -80.7, Math.atan2(17.4, -3.7), -3.36, -13.45, -1.7, 1, 10.214],
        ] as const) {
          const c = Math.cos(angle),
            s = Math.sin(angle);
          const x = ox + u * c + v * s,
            z = oz - u * s + v * c;
          if (!g.walkTo({ x, z }, -angle) || Math.hypot(g.player.x - x, g.player.z - z) > 0.001)
            throw Error("Landing is blocked");
          g.pitch = 0.08;
          g.manualView = 10;
          for (let i = -6; i <= 6; i++) {
            g.view = heading - angle + i * 0.06;
            await frame();
            if (
              g.closeCamera ||
              g.firstPerson ||
              g.footSupport?.floor !== floor ||
              Math.abs(g.height - height) > 0.01
            )
              lost.push([v, i]);
          }
        }
        return lost;
      });
      expect(frames).toEqual([]);
    });
  });
}
