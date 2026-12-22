import { expect, test, type Page } from "@playwright/test";

const mixer = /\/soundscape(?:\.ts|-[\w-]+\.js)(?:\?.*)?$/;
const state = (page: Page) => page.evaluate(() => window.soundContexts.map((c) => c.state));

declare global {
  interface Window {
    soundContexts: AudioContext[];
  }
}

// Observe real Web Audio contexts, including a user's second tap while
// the first request is still in flight. A closed context must stay closed.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.soundContexts = [];
    window.AudioContext = class extends AudioContext {
      constructor(options?: AudioContextOptions) {
        super(options);
        window.soundContexts.push(this);
      }
    };
  });
});

test("sound is opt-in and muting during download cannot revive a closed mixer", async ({
  page,
}) => {
  const files: string[] = [];
  page.on("request", (r) => {
    if (mixer.test(r.url())) files.push(r.url());
  });
  let finish!: () => void;
  const hold = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route(mixer, async (route) => {
    await hold;
    await route.continue();
  });
  const sound = page.locator("#audio");
  await page.goto("/");
  await page.locator("#enter").click();
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "car");
  expect(files).toEqual([]);
  expect(await state(page)).toEqual([]);
  await sound.click();
  try {
    await expect.poll(() => files.length).toBe(1);
    await expect(sound).toHaveAttribute("aria-busy", "true");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await expect.poll(() => state(page)).toEqual(["closed"]);
  } finally {
    finish();
  }
  await sound.click();
  await expect(sound).not.toHaveAttribute("aria-busy", "true");
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => state(page)).toEqual(["closed", "running"]);
  await sound.click();
  await expect.poll(() => state(page)).toEqual(["closed", "closed"]);
  expect(files).toHaveLength(1);
});

test("unavailable audio leaves the controls usable", async ({ page }) => {
  await page.addInitScript(() => {
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        void this.close();
        throw new Error("unavailable");
      }
    };
  });
  await page.goto("/");
  await page.locator("#audio").click();
  await expect(page.locator("#audio")).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("音效暂时不可用，请稍后再试")).toBeVisible();
  await page.locator("#enter").click();
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "car");
});
