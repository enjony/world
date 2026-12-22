import { expect, test } from "@playwright/test";

test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });

test("a second page can be retried without gaps and long details keep all actions visible", async ({
  baseURL,
  request,
  page,
}) => {
  // The Playwright server uses a temporary data directory. Never publish sample feedback.
  expect(["127.0.0.1", "localhost", "[::1]"]).toContain(new URL(baseURL!).hostname);
  const tag = "步道" + crypto.randomUUID().slice(0, 8);
  const long = tag.padEnd(600, "坡");
  const ids: number[] = [];
  for (let i = 0; i < 21; i++) {
    const res = await request.post("/api/submit_issue", {
      maxRedirects: 0,
      data: {
        category: "scene",
        scene: "海滨东区林坡",
        receipt: crypto.randomUUID(),
        message: i ? tag + " 第 " + i + " 处" : long,
      },
    });
    expect(res.status()).toBe(201);
    ids.unshift((await res.json()).issue.id);
  }
  await page.goto("/issues.html");
  const rows = page.locator("#list .number");
  const numbers = ids.map((id) => "#" + id);
  await page.locator("#search").fill(tag);
  await expect(page.locator('#filters [data-status=""] span')).toHaveText("21");
  await expect(rows).toHaveText(numbers.slice(0, 20));
  await page.route("**/api/issues?*cursor=*", (r) => r.abort(), { times: 1 });
  await page.locator("#more").tap();
  await expect(page.locator("#retry")).toBeVisible();
  await expect(rows).toHaveText(numbers.slice(0, 20));
  await page.locator("#retry").tap();
  await expect(rows).toHaveText(numbers);
  await expect(page.locator("#more")).toBeHidden();

  await page.locator("#list .rowLink").last().tap();
  await expect(page.locator("#single .message")).toHaveText(long);
  for (const [width, height] of [
    [844, 390],
    [568, 320],
    [320, 568],
  ] as const) {
    await page.setViewportSize({ width, height });
    const layout = await page.evaluate(() => {
      const dialog = document.querySelector<HTMLDialogElement>("#detail")!;
      const body = document.getElementById("single")!;
      body.scrollTop = body.scrollHeight;
      const bounds = dialog.getBoundingClientRect();
      return {
        innerScroll: body.scrollTop > 0,
        outerOverflow: dialog.scrollHeight - dialog.clientHeight,
        reachable: ["close", "copy", "all"].every((id) => {
          const el = document.getElementById(id)!;
          const r = el.getBoundingClientRect();
          return (
            r.top >= bounds.top &&
            r.bottom <= bounds.bottom &&
            el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          );
        }),
      };
    });
    expect(layout).toEqual({ innerScroll: true, outerOverflow: 0, reachable: true });
  }
  await page.locator("#close").tap();
  await expect(page.locator("#detail")).toBeHidden();
  await expect(page.locator("#search")).toHaveValue(tag);
  await expect(rows).toHaveText(numbers);
  expect(await page.pageErrors()).toEqual([]);
});
