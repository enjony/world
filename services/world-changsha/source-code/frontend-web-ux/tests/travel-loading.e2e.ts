import { expect, test } from "@playwright/test";

for (const { scenario, id, title, held } of [
  { scenario: "closing the atlas", id: "taiping", title: "太平老街", held: "blocks_1" },
  { scenario: "a failed sibling survey", id: "pozi", title: "坡子街", held: "blocks_3" },
]) {
  test(scenario + " cancels unneeded data and permits a new visit", async ({ page }) => {
    const survey = new RegExp("/assets/" + held + "-[a-f0-9]{8}[.]bin$");
    const release = Promise.withResolvers<void>(),
      sent = Promise.withResolvers<void>();
    let attempts = 0;
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route(survey, async (route) => {
      sent.resolve();
      if (++attempts === 1) await release.promise;
      await route.continue();
    });
    if (id === "pozi") {
      await page.route(
        /\/assets\/blocks_2-[a-f0-9]{8}\.bin$/,
        async (route) => {
          await sent.promise;
          await route.fulfill({ status: 503, body: "unavailable" });
        },
        { times: 1 },
      );
    }
    // Verify cancellation at fetch, even when Chrome's intercepted request is
    // still held by the test server. A second visit must work before release.
    await page.addInitScript((held) => {
      const get = window.fetch.bind(window);
      window.fetch = ((resource: RequestInfo | URL, options?: RequestInit) => {
        const url = resource instanceof Request ? resource.url : String(resource);
        if (url.includes("/" + held + "-"))
          options?.signal?.addEventListener("abort", () => performance.mark("survey-aborted"), {
            once: true,
          });
        return get(resource, options);
      }) as typeof window.fetch;
    }, held);
    await page.goto("/?place=jiangge&prefetch=0");
    await expect(page.locator("#city")).toHaveAttribute("data-craft", "ready", { timeout: 15000 });
    const map = page.locator("#atlas"),
      choose = map.locator("[data-stop=" + id + "]");
    try {
      await page.locator("#map").click();
      await Promise.all([page.waitForRequest(survey), choose.click()]);
      if (id === "taiping") {
        await page.keyboard.press("Escape");
        await expect(map).toBeHidden();
      } else {
        await expect(map.getByRole("status")).toContainText("加载失败");
      }
      await expect(page.locator("#location")).toHaveText("杜甫江阁");
      await expect
        .poll(() => page.evaluate(() => performance.getEntriesByName("survey-aborted").length))
        .toBe(1);
      if (id === "taiping") await page.locator("#map").click();
      await choose.click();
      await expect(map).toBeHidden({ timeout: 10000 });
      await expect(page.locator("#location")).toHaveText(title);
      expect(attempts).toBe(2);
    } finally {
      sent.resolve();
      release.resolve();
    }
    expect(errors).toEqual([]);
  });
}

test("a stalled initial response body offers a reload and the next visit can walk", async ({
  page,
}) => {
  // Simulate a successful 200 response whose body stops after the first bytes.
  // Advance only the page clock so the production idle limit stays intact.
  await page.clock.install();
  await page.addInitScript(() => {
    const get = window.fetch.bind(window);
    window.fetch = ((resource: RequestInfo | URL, options?: RequestInit) => {
      const url = resource instanceof Request ? resource.url : String(resource);
      if (!url.includes("/blocks_5-") || sessionStorage.getItem("partial"))
        return get(resource, options);
      sessionStorage.setItem("partial", "sent");
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("[123,"));
        },
        pull() {
          sessionStorage.setItem("partial", "read");
        },
        cancel() {
          sessionStorage.setItem("partial", "cancelled");
        },
      });
      return Promise.resolve(new Response(body));
    }) as typeof window.fetch;
  });
  await page.goto("/?place=jiangge&prefetch=0");
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("partial"))).toBe("read");
  await expect(page.locator("#waiting")).toBeVisible();
  await page.clock.fastForward(31_000);
  await expect(page.locator("#waiting")).toContainText("街景载入失败");
  expect(await page.evaluate(() => sessionStorage.getItem("partial"))).toBe("cancelled");
  await page.getByRole("button", { name: "重新载入" }).click();
  const canvas = page.locator("#city");
  await expect(canvas).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  await expect(page.locator("#waiting")).toBeHidden();
  const x = async () => JSON.parse((await canvas.getAttribute("data-pose"))!).x as number;
  const start = await x();
  await page.keyboard.down("w");
  try {
    await expect.poll(x).toBeLessThan(start - 0.4);
  } finally {
    await page.keyboard.up("w");
  }
});
