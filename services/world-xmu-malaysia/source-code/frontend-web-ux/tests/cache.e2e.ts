import { test, expect, type Page } from "@playwright/test";
import { createServer, get } from "node:http";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import type { Entry } from "../../development-automation/parts";

const inventory: Entry[] = JSON.parse(
  readFileSync(new URL("../../../dist/resources.json", import.meta.url), "utf8"),
);

// Page routing disables the HTTP cache. Forward the real loopback origin,
// preserving cache headers, and damage one byte in the first successful
// response for this part. Neither content length nor response status changes.
async function withBadPart(
  base: string,
  name: string,
  run: (url: string, check: (page: Page, good: boolean) => Promise<void>) => Promise<void>,
) {
  const asset = inventory.find((e) => e.name === name && !e.preview)!;
  const target = "/" + asset.urls[0]!;
  let correct = -1;
  const requests = new Map<string, number>();
  const server = createServer((request, response) => {
    const path = request.url!;
    requests.set(path, (requests.get(path) ?? 0) + 1);
    const upstream = get(
      base,
      { path, headers: { "accept-encoding": "identity" } },
      async (res) => {
        response.writeHead(res.statusCode!, res.headers);
        if (path !== target || requests.get(path) !== 1) {
          res.pipe(response);
          return;
        }
        const chunks: Buffer[] = [];
        for await (const bytes of res) chunks.push(bytes);
        const body = Buffer.concat(chunks);
        correct = body.at(-1)!;
        body[body.length - 1] = correct ^ 1;
        response.end(body);
      },
    );
    upstream.once("error", (e) => response.destroy(e));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const address = server.address();
    if (!address || typeof address === "string") throw Error("Missing cache test port");
    await run("http://127.0.0.1:" + address.port, async (page, good) => {
      const cached = await page.evaluate(async (target) => {
        const hit = await fetch(target, { cache: "only-if-cached", mode: "same-origin" });
        return {
          status: hit.status,
          policy: hit.headers.get("cache-control"),
          last: new Uint8Array(await hit.arrayBuffer()).at(-1),
        };
      }, target);
      expect(correct).toBeGreaterThanOrEqual(0);
      expect(cached.status).toBe(200);
      expect(cached.policy).toContain("immutable");
      expect(cached.last).toBe(good ? correct : correct ^ 1);
      expect(requests.get(target)).toBe(good ? 2 : 1);
      if (good) {
        for (const other of asset.urls.slice(1)) expect(requests.get("/" + other)).toBe(1);
        expect(
          await page.evaluate(() => sessionStorage.getItem("world-xmu-malaysia.v1.failed-assets")),
        ).toBeNull();
      }
    });
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
  }
}

test("a damaged immutable model part is replaced once on explicit statue retry", async ({
  baseURL,
  page,
}) => {
  await withBadPart(baseURL!, "casting.glb", async (origin, check) => {
    await page.goto(origin + "/?place=field&prefetch=0");
    await expect(page.locator("body")).toHaveAttribute("data-ready", "yes");
    await page.keyboard.press("p");
    await page.getByRole("button", { name: "前往陈嘉庚像拍照" }).click();
    const retry = page.getByRole("button", { name: "重新载入陈嘉庚像" });
    await expect(retry).toBeEnabled();
    await check(page, false);
    await retry.click();
    await expect(page.getByRole("button", { name: "拍摄陈嘉庚像" })).toBeEnabled();
    await check(page, true);
  });
});

test("a damaged startup part stays marked across reload until the origin repairs it", async ({
  baseURL,
  page,
}) => {
  await withBadPart(baseURL!, "architecture.glb", async (origin, check) => {
    await page.goto(origin + "/?place=field&prefetch=0");
    await expect(page.locator("#loading")).toContainText("载入失败");
    await check(page, false);
    await page.reload();
    await expect(page.locator("body")).toHaveAttribute("data-ready", "yes");
    await check(page, true);
  });
});
