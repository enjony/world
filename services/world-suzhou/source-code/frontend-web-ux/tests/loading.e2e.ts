import { test, expect, type Page } from "@playwright/test";

const tea = /^(?:chinese_|teaware-)/;
const parts = /\.(?:bin|glb)$/;
const city = "#city";
const timeout = 15_000;

async function timings(page: Page) {
  return page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((e) => e.name.includes("/assets/"))
      .map((entry) => {
        const r = entry as PerformanceResourceTiming;
        return {
          file: r.name.split("/").at(-1)!,
          start: r.startTime,
          end: r.responseEnd,
          bytes: r.decodedBodySize,
          transfer: r.transferSize,
        };
      }),
  );
}
async function begin(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator(city)).toHaveAttribute("data-ready", "true", { timeout });
  await expect(page.locator(city)).toHaveAttribute("data-craft", "ready", { timeout });
  return page.evaluate(() => performance.getEntriesByName("suzhou-playable")[0]!.startTime);
}
async function furnished(page: Page) {
  await expect(page.locator(city)).toHaveAttribute("data-tea", "ready", { timeout });
}
async function selectTea(page: Page) {
  await page.locator("#map").click();
  await page.locator("#atlas").getByRole("button", { name: "伏羲琴茶馆", exact: true }).click();
  await expect(page.locator("#location")).toHaveText("伏羲琴茶馆");
}

type Mode = "fast" | "hidden" | "offline" | "dataSaver" | "slow" | "lowBandwidth";
type Trace = { file: string; priority: string; cancelled: boolean };
declare global {
  interface Window {
    loadingProbe: { set: (mode: Mode) => void; requests: Trace[] };
  }
}

// Control the network hints without replacing HTTP responses. Cache tests
// deliberately avoid route interception, which disables Chrome's HTTP cache.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    let mode: Mode = "fast";
    const hints = Object.assign(new EventTarget(), {
      saveData: false,
      effectiveType: "4g",
      downlink: 10,
    });
    Object.defineProperty(navigator, "connection", { value: hints });
    Object.defineProperty(navigator, "onLine", { get: () => mode !== "offline" });
    Object.defineProperty(document, "hidden", { get: () => mode === "hidden" });
    const requests: Trace[] = [];
    window.loadingProbe = {
      requests,
      set: (next: Mode) => {
        const last = mode;
        mode = next;
        hints.saveData = mode === "dataSaver";
        hints.effectiveType = mode === "slow" ? "3g" : "4g";
        hints.downlink = mode === "lowBandwidth" ? 1 : 10;
        if (mode === "hidden" || last === "hidden")
          document.dispatchEvent(new Event("visibilitychange"));
        else if (mode === "offline" || last === "offline")
          window.dispatchEvent(new Event(mode === "offline" ? "offline" : "online"));
        else hints.dispatchEvent(new Event("change"));
      },
    };
    const fetch = window.fetch.bind(window);
    window.fetch = ((url: RequestInfo | URL, init?: RequestInit) => {
      const file = (url instanceof Request ? url.url : String(url)).split("/").at(-1)!;
      if (/\.(bin|glb)$/.test(file)) {
        const item = {
          file,
          priority: (init as { priority?: string } | undefined)?.priority ?? "auto",
          cancelled: false,
        };
        requests.push(item);
        init?.signal?.addEventListener(
          "abort",
          () => {
            item.cancelled = true;
          },
          { once: true },
        );
      }
      return fetch(url, init);
    }) as typeof window.fetch;
  });
});
const requested = async (page: Page) => page.evaluate(() => window.loadingProbe.requests);

test("a saved Dongbei junction starts all three districts while the renderer is blocked", async ({
  page,
}) => {
  // A surveyed point on the Dongbei Street centreline in the overlap between
  // the garden and Pingjiang Road. No speculative fetch can supply a district.
  const pose = { x: -286.9, z: -1171.2, yaw: 0, pitch: 0 };
  await page.addInitScript(
    (p) => localStorage.setItem("world-suzhou:walk:v1", JSON.stringify(p)),
    pose,
  );
  const districts: string[] = [];
  page.on("request", (request) => {
    const match = /\/assets\/(dongbei|garden|street)-[\w-]{8}\.js$/.exec(request.url());
    if (match) districts.push(match[1]!);
  });
  const scene = /\/assets\/scene-[\w-]+\.js$/;
  const gate = Promise.withResolvers<void>();
  await page.route(scene, async (route) => {
    await gate.promise;
    await route.continue();
  });
  const expected = ["dongbei", "garden", "street"];
  try {
    await Promise.all([
      page.waitForRequest(scene, { timeout }),
      page.goto("/?prefetch=0", { waitUntil: "commit" }),
    ]);
    await expect.poll(() => [...districts].sort(), { timeout }).toEqual(expected);
    await expect(page.locator(city)).not.toHaveAttribute("data-ready", "true");
    expect(await requested(page)).toEqual([]);
  } finally {
    gate.resolve();
  }
  await expect(page.locator(city)).toHaveAttribute("data-pose", /.+/, { timeout });
  await expect(page.locator("#location")).toHaveText("东北街");
  expect(JSON.parse((await page.locator(city).getAttribute("data-pose"))!)).toMatchObject(pose);
  expect(districts.sort()).toEqual(expected);
});

test("cold canal loads nearby furniture only after play and craft, repeat uses the HTTP cache", async ({
  page,
}) => {
  const saves: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/save")) saves.push(r.url());
  });
  const playable = await begin(page);
  await furnished(page);
  const cold = await timings(page);
  const base = cold.find((r) => r.file.startsWith("riverside-"))!;
  expect(base.start).toBeGreaterThanOrEqual(playable);
  expect(base.transfer).toBeGreaterThan(0);
  expect(
    cold.filter((r) => r.start < playable && /^(collection|geometry-reader)-/.test(r.file)),
  ).toEqual([]);
  expect(cold.some((r) => r.file.startsWith("street-"))).toBe(true);
  expect(cold.filter((r) => /^(garden|park|dongbei|white|map)-/.test(r.file))).toEqual([]);
  const furniture = cold.filter((r) => tea.test(r.file) && parts.test(r.file));
  expect(furniture.length).toBeGreaterThanOrEqual(4);
  expect(furniture.every((r) => r.start >= base.end)).toBe(true);
  expect(cold.every((r) => r.bytes > 0 && r.bytes < 100_000)).toBe(true);
  const trace = await requested(page);
  const nearby = trace.filter((r) => tea.test(r.file));
  expect(nearby.length).toBe(furniture.length);
  expect(nearby.every((r) => r.priority === "low")).toBe(true);
  expect(new Set(trace.map((r) => r.file)).size).toBe(trace.length);
  await page.goto("about:blank");
  const repeatTime = await begin(page);
  await furnished(page);
  const repeat = await timings(page);
  for (const row of [base, ...furniture, cold.find((r) => r.file.startsWith("street-"))!]) {
    const cached = repeat.find((r) => r.file === row.file)!;
    expect(cached.transfer, row.file).toEqual(0);
    expect(cached.bytes).toEqual(row.bytes);
  }
  expect(saves).toEqual([]);
  console.log(
    "Suzhou playable ms",
    Math.round(playable),
    "first interactive asset transfer",
    cold.filter((r) => r.start < playable).reduce((n, r) => n + r.transfer, 0),
    "repeat ms",
    Math.round(repeatTime),
    "repeat asset transfer",
    repeat.reduce((n, r) => n + r.transfer, 0),
  );
});

test("prefetch=0 waits for a visit, selected and direct tea furniture is requested at high priority", async ({
  page,
}) => {
  await begin(page, "/?prefetch=0");
  // Cross the periodic nearby check while the player remains at the canal.
  await page.waitForFunction(
    () => performance.now() - performance.getEntriesByName("suzhou-playable")[0]!.startTime > 1150,
  );
  expect((await requested(page)).filter((r) => tea.test(r.file))).toEqual([]);
  await selectTea(page);
  await furnished(page);
  const selected = (await requested(page)).filter((r) => tea.test(r.file));
  expect(selected.length).toBeGreaterThanOrEqual(4);
  expect(selected.every((r) => r.priority === "high")).toBe(true);
  await begin(page, "/?place=tea&prefetch=0");
  await furnished(page);
  const direct = (await requested(page)).filter((r) => tea.test(r.file));
  expect(direct.every((r) => r.priority === "high")).toBe(true);
  expect(direct.map((r) => r.file).sort()).toEqual(selected.map((r) => r.file).sort());
});

test("direct and saved garden starts omit the river street and tea resources", async ({ page }) => {
  for (const path of ["/?place=garden", "/"]) {
    await begin(page, path);
    await expect(page.locator("#location")).toHaveText("小飞虹");
    const records = await timings(page);
    expect(records.some((r) => r.file.startsWith("garden-"))).toBe(true);
    expect(
      records.filter((r) => /^(street|dongbei|white|map)-/.test(r.file) || tea.test(r.file)),
    ).toEqual([]);
    if (path !== "/") {
      const pose = page.locator(city);
      await expect(pose).toHaveAttribute("data-pose", /.+/);
      const start = await pose.getAttribute("data-pose");
      await page.keyboard.down("w");
      try {
        await expect(pose).not.toHaveAttribute("data-pose", start!);
      } finally {
        await page.keyboard.up("w");
      }
    }
  }
});

test("the white model preview omits the playable scene, furnished buildings and interactive map", async ({
  page,
}) => {
  await page.goto("/white.html");
  await expect(page.locator("nav button").first()).toBeVisible({ timeout });
  await expect(page.getByRole("link", { name: /OpenStreetMap/ })).toBeVisible();
  await expect(page.locator("main canvas")).toHaveAttribute("data-detail", "six", { timeout });
  const assets = await timings(page);
  for (const prefix of ["white-", "sz-overview-", "sz-horizon-"])
    expect(assets.some((r) => r.file.startsWith(prefix))).toBe(true);
  expect(
    assets.filter(
      (r) =>
        (parts.test(r.file) && !/^sz-(overview|horizon)-[0-9]+-[0-9a-f]{8}\.bin$/.test(r.file)) ||
        /^(street|garden|scene|collection|map|geometry-reader|east|north|south|blocks|walk|town|dressing|tiles|sandbox)-/.test(
          r.file,
        ),
    ),
  ).toEqual([]);
});

test("the map waits for travel before requesting the renderer or city models", async ({ page }) => {
  await page.goto("/map");
  await expect(page.locator("#atlas")).toBeVisible({ timeout });
  const loaded = await timings(page);
  expect(loaded.some((a) => a.file.startsWith("map-"))).toBe(true);
  expect(
    loaded.filter(
      (a) =>
        parts.test(a.file) ||
        /^(scene|street|garden|dongbei|three|geometry-reader|collection)-/.test(a.file),
    ),
  ).toEqual([]);
});

test("each visibility and network constraint pauses speculative downloads, then travel promotes pending work", async ({
  page,
}) => {
  const gate = Promise.withResolvers<void>();
  await page.route(/\/assets\/(?:chinese_|teaware-)/, async (route) => {
    await gate.promise;
    await route.continue().catch(() => {});
  });
  const pending = async () =>
    (await requested(page)).filter((r) => tea.test(r.file) && !r.cancelled);
  const mode = (state: Mode) => page.evaluate((m) => window.loadingProbe.set(m), state);
  try {
    await begin(page);
    for (const state of ["hidden", "offline", "slow", "lowBandwidth", "dataSaver"] as const) {
      await expect.poll(async () => (await pending()).length).toBe(2);
      expect((await pending()).every((r) => r.priority === "low")).toBe(true);
      await mode(state);
      expect(await pending()).toEqual([]);
      await mode("fast");
    }
    await expect.poll(async () => (await pending()).length).toBe(2);
    await selectTea(page);
    await expect.poll(async () => (await pending()).length).toBeGreaterThanOrEqual(4);
    const selected = await pending();
    expect(selected.filter((r) => r.priority === "low")).toHaveLength(2);
    expect(selected.slice(2).every((r) => r.priority === "high")).toBe(true);
    expect(new Set(selected.map((r) => r.file)).size).toBe(selected.length);
    await mode("dataSaver");
    expect(await pending()).toEqual(selected);
  } finally {
    gate.resolve();
  }
  await furnished(page);
});

test("a prefetch failing after entry gets a foreground retry without waiting for backoff", async ({
  page,
}) => {
  const table = /chinese_tea_table-0-/;
  const gate = Promise.withResolvers<void>();
  await page.route(
    table,
    async (route) => {
      await gate.promise;
      await route.fulfill({ status: 503, body: "offline" });
    },
    { times: 1 },
  );
  try {
    await Promise.all([page.waitForRequest(table), begin(page)]);
    await selectTea(page);
    // Freeze retry deadlines while native animation frames and HTTP continue.
    await page.evaluate(() => {
      const now = performance.now();
      performance.now = () => now;
    });
  } finally {
    gate.resolve();
  }
  await furnished(page);
  const rows = (await requested(page)).filter((r) => tea.test(r.file));
  expect(rows.filter((r) => table.test(r.file)).map((r) => r.priority)).toEqual(["low", "high"]);
  expect(new Set(rows.map((r) => r.file)).size).toBe(rows.length - 1);
});

test("a direct tea visit gets the furniture while ornaments and the decoder are held", async ({
  page,
}) => {
  const decoder = Promise.withResolvers<void>();
  const ornament = Promise.withResolvers<void>();
  const held = /\/assets\/geometry-reader-[\w-]+\.js$/;
  await page.route(held, async (r) => {
    await decoder.promise;
    await r.continue();
  });
  await page.route(/\/assets\/riverside-/, async (r) => {
    await ornament.promise;
    await r.continue();
  });
  const cityView = page.locator(city);
  try {
    await Promise.all([
      page.waitForRequest(held),
      page.goto("/?place=tea&prefetch=0", { waitUntil: "commit" }),
    ]);
    await expect(cityView).toHaveAttribute("data-ready", "true", { timeout });
    await expect
      .poll(async () => (await requested(page)).filter((r) => tea.test(r.file)).length)
      .toBe(5);
    const all = await requested(page);
    expect(all.every((r) => r.priority === "high")).toBe(true);
    expect(all.filter((r) => r.file.startsWith("riverside-"))).toHaveLength(1);
    await expect(cityView).not.toHaveAttribute("data-tea", "ready");
    decoder.resolve();
    await furnished(page);
    await expect(cityView).not.toHaveAttribute("data-craft", "ready");
    const pose = await cityView.getAttribute("data-pose");
    await page.keyboard.down("w");
    try {
      await expect(cityView).not.toHaveAttribute("data-pose", pose!);
    } finally {
      await page.keyboard.up("w");
    }
  } finally {
    decoder.resolve();
    ornament.resolve();
  }
  await expect(cityView).toHaveAttribute("data-craft", "ready", { timeout });
});

test("leaving Pingjiang suspends nearby furniture and returning prioritises only missing pieces", async ({
  page,
}) => {
  const gate = Promise.withResolvers<void>();
  const fetched = async () => (await requested(page)).filter((r) => tea.test(r.file));
  await page.route(/\/assets\/(?:chinese_|teaware-)/, async (route) => {
    if (!route.request().url().includes("chinese_screen_panels-")) await gate.promise;
    await route.continue().catch(() => {});
  });
  try {
    await begin(page);
    // Two active slots plus one completed screen.
    await expect.poll(async () => (await fetched()).length).toBe(3);
    await page.locator("#map").click();
    await page.locator("#atlas").getByRole("button", { name: "小飞虹", exact: true }).click();
    await expect(page.locator("#location")).toHaveText("小飞虹");
    await expect.poll(async () => (await fetched()).filter((r) => r.cancelled).length).toBe(2);
    await page.evaluate(() => {
      window.loadingProbe.set("offline");
      window.loadingProbe.set("fast");
    });
    expect(await fetched()).toHaveLength(3);
    await selectTea(page);
    await expect.poll(async () => (await fetched()).length).toBe(7);
    const resumed = await fetched();
    expect(resumed.filter((r) => r.file.startsWith("chinese_screen_panels-"))).toHaveLength(1);
    expect(resumed.slice(3).every((r) => r.priority === "high")).toBe(true);
    expect(new Set(resumed.filter((r) => !r.cancelled).map((r) => r.file)).size).toBe(5);
  } finally {
    gate.resolve();
  }
  await furnished(page);
});

test("an offline trip to a cached garden cannot restart stale tea requests on reconnect", async ({
  page,
}) => {
  const gate = Promise.withResolvers<void>();
  await page.route(/\/assets\/(?:chinese_|teaware-)/, async (route) => {
    await gate.promise;
    await route.continue().catch(() => {});
  });
  const fetched = async () => (await requested(page)).filter((r) => tea.test(r.file));
  const go = async (name: string) => {
    await page.locator("#map").click();
    await page.locator("#atlas").getByRole("button", { name, exact: true }).click();
    await expect(page.locator("#location")).toHaveText(name);
  };
  try {
    await begin(page, "/?place=garden");
    await go("平江路");
    await expect.poll(async () => (await fetched()).length).toBe(2);
    await page.evaluate(() => window.loadingProbe.set("offline"));
    await expect.poll(async () => (await fetched()).every((r) => r.cancelled)).toBe(true);
    await go("小飞虹");
    await page.evaluate(() => window.loadingProbe.set("fast"));
    expect(await fetched()).toHaveLength(2);
    await selectTea(page);
    await expect.poll(async () => (await fetched()).length).toBe(7);
    expect((await fetched()).slice(2).every((r) => r.priority === "high")).toBe(true);
  } finally {
    gate.resolve();
  }
  await furnished(page);
});

test("failed and stale model fragments recover without downloading valid chunks twice", async ({
  page,
}) => {
  let attempts = 0;
  await page.route(/\/assets\/chinese_tea_table-0-/, async (route) => {
    attempts++;
    if (attempts === 1) await route.fulfill({ status: 503, body: "offline" });
    else if (attempts === 2) {
      // Correct length, wrong content. This must not reach the GLB parser
      // or remain in the immutable response cache.
      await route.fulfill({
        status: 200,
        body: Buffer.alloc(96_000),
        contentType: "application/octet-stream",
      });
    } else await route.continue();
  });
  await begin(page, "/?place=tea&prefetch=0");
  await furnished(page);
  expect(attempts).toBe(3);
  const trace = await requested(page);
  const good = trace.filter((r) => !r.file.startsWith("chinese_tea_table-0-"));
  expect(good.filter((r) => tea.test(r.file)).length).toBeGreaterThanOrEqual(3);
  expect(new Set(good.map((r) => r.file)).size).toBe(good.length);
});

test("a cold regional trip loads one landmark, warms only adjacent cells after play and reuses them", async ({
  page,
}) => {
  test.setTimeout(70000);
  const chunk = /^sz-blocks-/;
  const visit = async (path: string) => {
    await page.goto(path);
    await expect(page.locator(city)).toHaveAttribute("data-ready", "true", { timeout });
    await expect(page.locator(city)).toHaveAttribute("data-pose", /.+/, { timeout });
  };
  await visit("/?place=orient");
  const start = await page.evaluate(
    () => performance.getEntriesByName("suzhou-playable")[0]!.startTime,
  );
  const nearby = async () =>
    (await requested(page)).filter((r) => chunk.test(r.file) && r.priority === "low");
  await expect.poll(async () => (await nearby()).length, { timeout }).toBeGreaterThan(0);
  const warm = await nearby();
  expect(warm.length).toBeLessThanOrEqual(2);
  await expect
    .poll(
      async () => (await timings(page)).filter((r) => warm.some((t) => t.file === r.file)).length,
      { timeout },
    )
    .toBe(warm.length);
  const assets = await timings(page);
  expect(
    assets.filter((r) => warm.some((t) => t.file === r.file)).every((r) => r.start >= start),
  ).toBe(true);
  expect(assets.some((r) => r.file.startsWith("east-gate-"))).toBe(true);
  expect(
    assets.filter((r) =>
      /^(east-ifs|east-walk|east-arts|north|south|town|garden|map|atlas|white|travel|sound|sz-horizon|sz-overview)-/.test(
        r.file,
      ),
    ),
  ).toEqual([]);
  const before = assets.filter((r) => chunk.test(r.file));
  expect(before.every((r) => r.transfer > 0 && r.bytes < 100000)).toBe(true);
  expect(new Set(before.map((r) => r.file)).size).toBe(before.length);
  await visit("/?place=orient&prefetch=0");
  const repeat = (await timings(page)).filter((r) => chunk.test(r.file));
  expect(repeat.length).toBe(before.length - warm.length);
  expect(repeat.every((r) => r.transfer === 0)).toBe(true);
  expect(await nearby()).toEqual([]);
  await page.locator("#areas").click();
  await page.locator('[data-region="xiangcheng"]').click();
  await page.locator('[data-stop="suzhou-north"]').click();
  await expect(page.locator("#location")).toHaveText("苏州北站", { timeout });
  expect((await timings(page)).some((r) => r.file.startsWith("north-station-"))).toBe(true);
  expect(await nearby()).toEqual([]);
});
