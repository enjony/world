import { expect, test as base, type Page } from "@playwright/test";

const timeout = 15_000;
const city = "#city";
const key = "world-changsha:walk:v1";
const name = (file: string) => file.replace(/-[a-zA-Z0-9_-]{8}\.[a-z]+$/, "");
type Mode = "fast" | "hidden" | "slow" | "lowBandwidth" | "dataSaver";
type RequestRecord = {
  file: string;
  started: number;
  priority: string;
  cache: string;
  playable: boolean;
  cancelled: boolean;
};
declare global {
  interface Window {
    loadingProbe: { set: (mode: Mode) => void; requests: RequestRecord[] };
  }
}

// Record request intent without intercepting HTTP in the cold / warm test.
// Chrome disables its regular HTTP cache when Playwright routing is enabled.
const test = base.extend<{ monitor: void }>({
  monitor: [
    async ({ context }, use) => {
      const saves: string[] = [],
        errors: string[] = [];
      context.on("request", (r) => {
        if (new URL(r.url()).pathname.startsWith("/api/save")) saves.push(r.url());
      });
      context.on("weberror", (e) => errors.push(e.error().message));
      await context.addInitScript(() => {
        let hidden = false;
        const hints = Object.assign(new EventTarget(), {
          saveData: false,
          effectiveType: "4g",
          downlink: 10,
        });
        Object.defineProperty(navigator, "connection", { value: hints });
        Object.defineProperty(document, "hidden", { get: () => hidden });
        const requests: RequestRecord[] = [];
        window.loadingProbe = {
          requests,
          set(mode: Mode) {
            const previous = hidden;
            hidden = mode === "hidden";
            hints.saveData = mode === "dataSaver";
            hints.effectiveType = mode === "slow" ? "3g" : "4g";
            hints.downlink = mode === "lowBandwidth" ? 1 : 10;
            if (hidden !== previous) document.dispatchEvent(new Event("visibilitychange"));
            else hints.dispatchEvent(new Event("change"));
          },
        };
        const fetch = window.fetch.bind(window);
        window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
          const file = (input instanceof Request ? input.url : String(input)).split("/").at(-1)!;
          if (/\.(bin|glb)$/.test(file)) {
            const row = {
              file,
              started: performance.now(),
              priority: (init as { priority?: string } | undefined)?.priority ?? "auto",
              cache: init?.cache ?? "default",
              playable: performance.getEntriesByName("changsha-playable").length > 0,
              cancelled: false,
            };
            requests.push(row);
            init?.signal?.addEventListener(
              "abort",
              () => {
                row.cancelled = true;
              },
              { once: true },
            );
          }
          return fetch(input, init);
        }) as typeof window.fetch;
      });
      await use();
      expect(saves).toEqual([]);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

const trace = (page: Page) => page.evaluate(() => window.loadingProbe.requests);
const names = (rows: { file: string }[]) => rows.map((r) => name(r.file)).sort();
const mode = (page: Page, next: Mode) => page.evaluate((v) => window.loadingProbe.set(v), next);
const buildings = (page: Page, n: number) =>
  expect(page.locator(city)).toHaveAttribute("data-buildings", String(n), { timeout });
const carved = (page: Page) =>
  expect(page.locator(city)).toHaveAttribute("data-craft", "ready", { timeout });
async function start(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator(city)).toHaveAttribute("data-ready", "true", { timeout });
  return page.evaluate(() => performance.getEntriesByName("changsha-playable")[0]!.startTime);
}
// Cross the first two periodic streaming checks before asserting absence.
async function afterStreaming(page: Page, since?: number) {
  await page.waitForFunction(
    (start) =>
      performance.now() -
        (start ?? performance.getEntriesByName("changsha-playable")[0]!.startTime) >
      1250,
    since,
  );
}
function assets(page: Page) {
  return page.evaluate(() =>
    (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
      .filter((r) => r.name.includes("/assets/"))
      .map((r) => ({
        file: r.name.split("/").at(-1)!,
        start: r.startTime,
        end: r.responseEnd,
        bytes: r.decodedBodySize,
        transfer: r.transferSize,
      })),
  );
}
async function fromEastRoad(page: Page, x: number, prefetch: boolean) {
  await page.addInitScript(
    ({ key, x }) =>
      localStorage.setItem(key, JSON.stringify({ x, z: 5, yaw: Math.PI / 2, pitch: 0 })),
    { key, x },
  );
  await start(page, prefetch ? "/" : "/?prefetch=0");
  await carved(page);
}
async function approach(page: Page) {
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(
      () => JSON.parse(document.querySelector<HTMLElement>("#city")!.dataset.pose!).x > 72,
      undefined,
      { timeout },
    );
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
}

test("the current landing survey starts while the renderer is still downloading", async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/assets\/scene-.*\.js$/, async (route) => {
    await gate;
    await route.continue();
  });
  const scene = page.waitForRequest(/\/assets\/scene-.*\.js$/);
  const expected = ["blocks_2", "blocks_3", "streets"];
  try {
    await page.goto("/?place=pozi&prefetch=0", { waitUntil: "commit" });
    await scene;
    await expect.poll(async () => names(await trace(page))).toEqual(expected);
    expect((await trace(page)).every((r) => !r.playable && r.priority === "high")).toBe(true);
  } finally {
    release();
  }
  await expect(page.locator(city)).toHaveAttribute("data-ready", "true", { timeout });
  expect(names(await trace(page))).toEqual(expected);
});

test("Jiangge downloads the foreground GLB beside the decoder and defers nearby requests until both are ready", async ({
  page,
}) => {
  const decoder = /\/assets\/geometry-reader-.*\.js$/;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route(decoder, async (route) => {
    await gate;
    await route.continue();
  });
  const blocked = page.waitForRequest(decoder);
  try {
    await page.goto("/", { waitUntil: "commit" });
    await expect(page.locator(city)).toHaveAttribute("data-ready", "true", { timeout });
    await blocked;
    // The GLB transfer may finish before the held JS module. Decoding is
    // still outstanding even though the foreground fetch queue is now empty.
    await expect.poll(async () => names(await assets(page)), { timeout }).toContain("pavilion");
    await afterStreaming(page);
    const rows = await trace(page);
    expect(names(rows)).toEqual(["blocks_5", "pavilion"]);
    expect(rows.every((r) => r.priority === "high")).toBe(true);
    expect(rows.find((r) => name(r.file) === "pavilion")!.playable).toBe(true);
    await expect(page.locator(city)).not.toHaveAttribute("data-craft", "ready");
  } finally {
    release();
  }
  await carved(page);
  await buildings(page, 2);
  const rows = await trace(page);
  expect(rows.filter((r) => name(r.file) === "pavilion")).toHaveLength(1);
  expect(names(rows.filter((r) => r.priority === "low"))).toContain("blocks_4");
});

test("cold Jiangge fetches only the current band before play, then the adjacent band and models, and reuses HTTP cache", async ({
  page,
}) => {
  const playable = await start(page);
  await carved(page);
  await buildings(page, 2);
  const cold = await assets(page);
  const first = cold.filter((r) => r.start < playable);
  const requests = await trace(page);
  expect(names(requests.filter((r) => !r.playable))).toEqual(["blocks_5"]);
  expect(names(requests.filter((r) => r.priority === "high"))).toEqual(["blocks_5", "pavilion"]);
  expect(names(requests.filter((r) => r.priority === "low"))).toEqual([
    "blocks_4",
    "building_d-0",
    "building_d-1",
    "building_k-0",
    "building_k-1",
    "building_k-2",
    "streets",
  ]);
  expect(new Set(requests.map((r) => r.file)).size).toBe(requests.length);
  expect(names(first)).toContain("jiangge");
  expect(names(first)).not.toContain("collection");
  expect(names(first)).not.toContain("geometry-reader");
  expect(
    names(cold).filter((n) => ["markets", "bridge", "island", "west", "white", "map"].includes(n)),
  ).toEqual([]);
  const band = cold.find((r) => name(r.file) === "blocks_4")!;
  const art = cold.find((r) => name(r.file) === "pavilion")!;
  expect(art.start).toBeGreaterThanOrEqual(playable);
  expect(band.start).toBeGreaterThanOrEqual(art.end);
  expect(cold.filter((r) => r.file.startsWith("building_")).every((r) => r.start >= band.end)).toBe(
    true,
  );
  expect(cold.every((r) => r.bytes > 0 && r.bytes < 100_000)).toBe(true);
  expect(cold.every((r) => r.transfer > 0)).toBe(true);
  await page.goto("about:blank");
  const repeat = await start(page);
  await buildings(page, 2);
  await carved(page);
  const warm = await assets(page);
  expect(names(warm)).toEqual(names(cold));
  for (const row of cold) {
    const cached = warm.find((r) => r.file === row.file)!;
    expect(cached.transfer, row.file).toBe(0);
    expect(cached.bytes, row.file).toBe(row.bytes);
  }
  const bytes = (rows: typeof cold) => rows.reduce((total, r) => total + r.transfer, 0);
  console.log(
    "Changsha playable ms",
    Math.round(playable),
    "initial asset bytes",
    bytes(first),
    "all asset bytes",
    bytes(cold),
    "repeat ms",
    Math.round(repeat),
    "repeat asset bytes",
    bytes(warm),
  );
});

test("prefetch=0 waits for walking into the next band, then prioritises only the nearby building", async ({
  page,
}) => {
  // The street, fourth band and detailed building become necessary at three
  // successive distances along the road, even with speculative loading off.
  await fromEastRoad(page, 57.3, false);
  await afterStreaming(page);
  expect(names(await trace(page))).toEqual(["blocks_5", "pavilion"]);
  await approach(page);
  await buildings(page, 1);
  const rows = await trace(page);
  expect(names(rows)).toEqual([
    "blocks_4",
    "blocks_5",
    "building_k-0",
    "building_k-1",
    "building_k-2",
    "pavilion",
    "streets",
  ]);
  expect(rows.every((r) => r.priority === "high")).toBe(true);
  expect(rows.filter((r) => !r.playable).map((r) => name(r.file))).toEqual(["blocks_5"]);
});

test("a stalled foreground road cannot hold up the next housing band or its building", async ({
  page,
}) => {
  const gate = Promise.withResolvers<void>();
  const street = /\/assets\/streets-.*\.bin$/;
  await page.route(street, async (route) => {
    await gate.promise;
    await route.continue();
  });
  try {
    await fromEastRoad(page, 57.3, false);
    // Only street paint becomes necessary at x=58. Stop before the
    // housing boundary at x=61 so these are two separate stream checks.
    await page.keyboard.down("w");
    try {
      await page.waitForFunction(
        () => JSON.parse(document.querySelector<HTMLElement>("#city")!.dataset.pose!).x > 58.5,
      );
    } finally {
      await page.keyboard.up("w");
    }
    await expect
      .poll(async () => names(await trace(page)))
      .toEqual(["blocks_5", "pavilion", "streets"]);
    await approach(page);
    await buildings(page, 1);
    const rows = await trace(page);
    expect(rows.every((r) => r.priority === "high" && !r.cancelled)).toBe(true);
    expect(names(rows)).toEqual([
      "blocks_4",
      "blocks_5",
      "building_k-0",
      "building_k-1",
      "building_k-2",
      "pavilion",
      "streets",
    ]);
    const response = page.waitForResponse(street);
    gate.resolve();
    expect((await response).status()).toBe(200);
  } finally {
    gate.resolve();
  }
});

test("a failed neighbouring band cannot delay a newly required street request", async ({
  page,
}) => {
  // At x=57.3 both requests are speculative. Streets become necessary just
  // past x=58, while the failed housing band stays optional until x=61.
  const housing = /\/assets\/blocks_4-.*\.bin$/;
  const street = /\/assets\/streets-.*\.bin$/;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route(housing, (route) => route.fulfill({ status: 503, body: "unavailable" }), {
    times: 1,
  });
  // Keep interception enabled while the first request is paused. Removing the
  // last one-shot route can let Chromium continue that request before release.
  await page.route(street, async (route) => {
    await gate;
    await route.continue();
  });
  const failed = page.waitForResponse(housing);
  const speculative = page.waitForRequest(street);
  try {
    await fromEastRoad(page, 57.3, true);
    expect((await failed).status()).toBe(503);
    await speculative;
    await expect.poll(async () => names(await assets(page)), { timeout }).toContain("blocks_4");
    const low = (await trace(page)).filter((r) => r.priority === "low");
    expect(names(low)).toEqual(["blocks_4", "streets"]);
    // Suspend the in-flight street download so crossing its demand boundary
    // requires a new high-priority fetch, without issuing any more prefetches.
    await mode(page, "dataSaver");
    expect(names((await trace(page)).filter((r) => r.cancelled))).toEqual(["streets"]);
  } finally {
    release();
  }
  const response = page.waitForResponse(street);
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(
      () => JSON.parse(document.querySelector<HTMLElement>("#city")!.dataset.pose!).x > 58.15,
      undefined,
      { timeout },
    );
  } finally {
    await page.keyboard.up("w");
  }
  expect((await response).status()).toBe(200);
  const streets = (await trace(page)).filter((r) => name(r.file) === "streets");
  expect(streets).toMatchObject([
    { priority: "low", cancelled: true },
    { priority: "high", cancelled: false },
  ]);
  const failure = (await assets(page)).find((r) => name(r.file) === "blocks_4")!;
  // The old global five-second backoff would postpone this independent read.
  expect(streets[1]!.started - failure.end).toBeLessThan(5000);
  expect((await trace(page)).filter((r) => name(r.file) === "blocks_4")).toHaveLength(1);
});

test("two speculative slots pause on hidden, saver, slow and offline signals, then walking promotes the same requests", async ({
  page,
  context,
}) => {
  let release!: () => void;
  const hold = new Promise<void>((r) => {
    release = r;
  });
  await page.route(/\/assets\/building_[dk]-/, async (route) => {
    await hold;
    await route.continue().catch(() => {});
  });
  const pending = async () =>
    (await trace(page)).filter((r) => r.file.startsWith("building_") && !r.cancelled);
  const two = async () => {
    await expect.poll(async () => (await pending()).length, { timeout }).toBe(2);
    expect((await pending()).every((r) => r.priority === "low" && r.playable)).toBe(true);
  };
  try {
    await fromEastRoad(page, 68, true);
    for (const state of ["hidden", "dataSaver", "slow", "lowBandwidth"] as const) {
      await two();
      await mode(page, state);
      expect(await pending()).toEqual([]);
      await mode(page, "fast");
    }
    await two();
    await context.setOffline(true);
    await page.waitForFunction(() => !navigator.onLine);
    await expect.poll(pending).toEqual([]);
    await context.setOffline(false);
    await two();
    const original = await pending();
    await approach(page);
    await expect.poll(async () => (await pending()).length, { timeout }).toBe(3);
    const promoted = await pending();
    expect(promoted.slice(0, 2)).toEqual(original);
    expect(promoted[2]!.priority).toBe("high");
    expect(names(promoted)).toEqual(["building_k-0", "building_k-1", "building_k-2"]);
    await mode(page, "dataSaver");
    expect(await pending()).toEqual(promoted);
  } finally {
    release();
    await context.setOffline(false);
  }
  await buildings(page, 1);
  expect(await pending()).toHaveLength(3);
  await mode(page, "fast");
  await buildings(page, 2);
  expect(await pending()).toHaveLength(5);
});

for (const { label, held, pending, complete } of [
  {
    label: "street lines and housing survey",
    held: /\/assets\/(blocks_4|streets)-.*\.bin$/,
    pending: ["blocks_4", "streets"],
    complete: [],
  },
  {
    label: "partially fetched Kenney building",
    held: /\/assets\/building_k-[12]-.*\.bin$/,
    pending: ["building_k-1", "building_k-2"],
    complete: ["blocks_4", "streets", "building_k-0"],
  },
]) {
  test(`Orange Isle suspends east-bank ${label} across reconnect until returning`, async ({
    page,
    context,
  }) => {
    // Keep the atlas focused on the river. A wider view explicitly requests
    // the east-bank street overlay and would promote the held street lines.
    await page.setViewportSize({ width: 900, height: 850 });
    const gate = Promise.withResolvers<void>();
    await page.route(held, async (route) => {
      await gate.promise;
      await route.continue();
    });
    const travel = async (stop: string, title: string) => {
      await page.locator("#map").click();
      await page.locator(`#atlas [data-stop=${stop}]`).click();
      await expect(page.locator("#location")).toHaveText(title, { timeout });
    };
    try {
      await start(page);
      await carved(page);
      const low = async () => (await trace(page)).filter((r) => r.priority === "low");
      await expect
        .poll(async () => names(await low()), { timeout })
        .toEqual([...complete, ...pending].sort());
      const initial = await trace(page);
      expect(initial.every((r) => !r.cancelled)).toBe(true);
      const paused = initial.map((r) => ({ ...r, cancelled: pending.includes(name(r.file)) }));
      await travel("island", "橘子洲");
      await afterStreaming(page, await page.evaluate(() => performance.now()));
      expect.soft(await trace(page), "arrival cancels the obsolete requests").toEqual(paused);

      await context.setOffline(true);
      await page.waitForFunction(() => !navigator.onLine);
      await context.setOffline(false);
      await page.waitForFunction(() => navigator.onLine);
      await afterStreaming(page, await page.evaluate(() => performance.now()));
      // Check the full log, including requests that may have restarted and
      // then been cancelled again before the next streaming check.
      expect
        .soft(await trace(page), "reconnecting on the island starts no eastern work")
        .toEqual(paused);
    } finally {
      gate.resolve();
      await context.setOffline(false);
    }
    await travel("jiangge", "杜甫江阁");
    await buildings(page, 2);
    const resumed = await trace(page);
    expect(names(resumed.filter((r) => r.cancelled))).toEqual(pending);
    expect(names(resumed.filter((r) => !r.cancelled))).toEqual([
      "blocks_4",
      "blocks_5",
      "building_d-0",
      "building_d-1",
      "building_k-0",
      "building_k-1",
      "building_k-2",
      "pavilion",
      "streets",
    ]);
  });
}

test("late and previous Orange Isle visits leave Jiangge's frame free of park detail", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await start(page, "/?place=jiangge&prefetch=0");
  await carved(page);
  const triangles = () =>
    page.locator(city).evaluate(
      (node) =>
        new Promise<number>((resolve) => {
          const observer = new MutationObserver(() => {
            observer.disconnect();
            resolve(Number(node.getAttribute("data-frame")!.split("/")[1]));
          });
          observer.observe(node, { attributeFilter: ["data-frame"] });
        }),
    );
  const east = await triangles();
  const held = /\/assets\/island-[\w-]{8}\.js$/;
  const gate = Promise.withResolvers<void>();
  await page.route(held, async (route) => {
    await gate.promise;
    await route.continue();
  });
  try {
    await page.locator("#map").click();
    await Promise.all([
      page.waitForRequest(held),
      page.locator("#atlas [data-stop=island]").click(),
    ]);
    await page.keyboard.press("Escape");
    await expect(page.locator("#atlas")).toBeHidden();
    const finished = page.waitForEvent("requestfinished", (r) => held.test(r.url()));
    gate.resolve();
    await finished;
    await afterStreaming(page, await page.evaluate(() => performance.now()));
    await expect(page.locator("#location")).toHaveText("杜甫江阁");
    expect(await triangles()).toBe(east);
  } finally {
    gate.resolve();
  }
  async function visit(id: string, title: string) {
    await page.locator("#map").click();
    await page.locator(`#atlas [data-stop=${id}]`).click();
    await expect(page.locator("#location")).toHaveText(title, { timeout });
    return triangles();
  }
  const first = await visit("island", "橘子洲");
  // Reserving the paths changes a few distant tree crowns. Rendering the
  // park buildings and shrubs on the opposite bank would add 75k triangles.
  expect(Math.abs((await visit("jiangge", "杜甫江阁")) - east)).toBeLessThan(5_000);
  expect(await visit("island", "橘子洲")).toBe(first);
});

test("Taiping prefetch stays adjacent, and reopening a saved island visit skips all eastern buildings", async ({
  page,
}) => {
  await start(page, "/?place=taiping");
  await carved(page);
  await expect
    .poll(async () => (await trace(page)).filter((r) => r.priority === "low").length, { timeout })
    .toBe(2);
  const rows = await trace(page);
  expect(names(rows.filter((r) => r.priority === "low"))).toEqual(["blocks_0", "blocks_2"]);
  expect(names(rows.filter((r) => !r.playable))).toEqual(["blocks_1", "streets"]);
  const taiping = names(await assets(page));
  expect(taiping).toContain("markets");
  expect(taiping.filter((n) => ["island", "park"].includes(n))).toEqual([]);
  await page.locator("#map").click();
  await page.locator("#atlas [data-stop=island]").click();
  await expect(page.locator("#location")).toHaveText("橘子洲", { timeout });
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await start(page, "/?prefetch=0");
  await expect(page.locator("#location")).toHaveText("橘子洲");
  const loaded = names(await assets(page));
  expect(loaded).toContain("island");
  // park.json supplies the island's surveyed paths and buildings. Jiangge's
  // riverside park code is part of the separate jiangge chunk.
  expect(loaded).toContain("park");
  expect(
    loaded.filter((n) =>
      [
        "jiangge",
        "south-hall",
        "markets",
        "market-plan",
        "map",
        "white",
        "collection",
        "geometry-reader",
        "west",
      ].includes(n),
    ),
  ).toEqual([]);
  expect(await trace(page)).toEqual([]);
});

test("the west bank draws only its own survey and two nearby towers on demand", async ({
  page,
}) => {
  await page.addInitScript(
    ({ key }) =>
      localStorage.setItem(key, JSON.stringify({ x: -1128, z: -1110, yaw: 1.52, pitch: 0.066 })),
    { key },
  );
  await start(page, "/?prefetch=0");
  await expect(page.locator("#location")).toHaveText("湘江西岸");
  await buildings(page, 2);
  const rows = await trace(page);
  expect(names(rows.filter((r) => !r.playable))).toEqual(["west"]);
  expect(names(rows.filter((r) => r.playable))).toEqual([
    "building_skyscraper_a-0",
    "building_skyscraper_a-1",
    "building_skyscraper_c-0",
    "building_skyscraper_c-1",
  ]);
  expect(rows.every((r) => r.priority === "high")).toBe(true);
  const loaded = names(await assets(page));
  expect(
    loaded.filter((n) => ["markets", "jiangge", "south-hall", "island", "park", "map"].includes(n)),
  ).toEqual([]);
});
test("the independent atlas requests street lines only, then Pozi loads shops without carved models", async ({
  page,
}) => {
  await page.goto("/map?prefetch=0");
  await expect(page.locator("#atlas")).toBeVisible({ timeout });
  await expect.poll(async () => names(await trace(page))).toEqual(["streets"]);
  const atlas = names(await assets(page));
  expect(atlas).toContain("map");
  expect(
    atlas.filter(
      (n) =>
        n.startsWith("three-") ||
        ["scene", "collection", "geometry-reader", "white", "markets"].includes(n),
    ),
  ).toEqual([]);
  await page.locator("#atlas [data-stop=pozi]").click();
  await expect(page.locator("#location")).toHaveText("坡子街", { timeout });
  await expect(page.locator(city)).toHaveAttribute("data-ready", "true", { timeout });
  await afterStreaming(page);
  const rows = await trace(page);
  expect(names(rows)).toEqual(["blocks_2", "blocks_3", "streets"]);
  expect(rows.every((r) => r.priority === "high")).toBe(true);
  const pozi = names(await assets(page));
  expect(pozi).toContain("markets");
  expect(pozi.filter((n) => ["jiangge", "collection", "geometry-reader"].includes(n))).toEqual([]);
});

test("the white preview reads complete survey bands without interactive scene or finished GLBs", async ({
  page,
}) => {
  await page.goto("/white.html");
  await expect(page.locator("canvas")).toHaveAttribute("data-ready", "true", { timeout });
  const credit = page.getByRole("link", { name: /OpenStreetMap/ });
  await expect(credit).toBeVisible();
  await expect(credit).toHaveAttribute("href", "https://www.openstreetmap.org/copyright");
  const loaded = names(await assets(page));
  expect(loaded).toContain("white");
  expect(loaded).toContain("west");
  expect(
    loaded.filter((n) =>
      ["scene", "markets", "jiangge", "park", "map", "collection", "geometry-reader"].includes(n),
    ),
  ).toEqual([]);
  expect(names(await trace(page))).toEqual([
    ...Array.from({ length: 7 }, (_, i) => "blocks_" + i),
    "streets",
    "west",
  ]);
});

test("transient and wrong-hash pavilion GLBs retry with cache bypass while walking remains available", async ({
  page,
}) => {
  let attempts = 0;
  await page.route(/\/assets\/pavilion-.*\.glb$/, async (route) => {
    attempts++;
    if (attempts === 1) await route.fulfill({ status: 503, body: "unavailable" });
    else if (attempts === 2) {
      // Change one byte of the binary tail, leaving a well-formed, full-size GLB.
      const body = await (await route.fetch()).body();
      body[body.length - 1] = body.at(-1)! ^ 1;
      await route.fulfill({ status: 200, body, contentType: "model/gltf-binary" });
    } else await route.continue();
  });
  await start(page, "/?prefetch=0");
  await expect(page.locator(city)).toHaveAttribute("data-craft", "retry", { timeout });
  const before = await page.locator(city).getAttribute("data-pose");
  await page.keyboard.down("w");
  try {
    await expect(page.locator(city)).not.toHaveAttribute("data-pose", before!);
  } finally {
    await page.keyboard.up("w");
  }
  await carved(page);
  expect(attempts).toBe(3);
  const rows = await trace(page);
  expect(rows.filter((r) => name(r.file) === "pavilion").map((r) => r.cache)).toEqual([
    "default",
    "reload",
    "reload",
  ]);
  expect(names(rows.filter((r) => name(r.file) !== "pavilion"))).toEqual(["blocks_5"]);
});

test("a stale middle GLB chunk is replaced while both valid neighbours are reused", async ({
  page,
}) => {
  let attempts = 0;
  await page.route(/\/assets\/building_k-1-/, async (route) => {
    if (++attempts === 1)
      await route.fulfill({
        status: 200,
        contentType: "application/octet-stream",
        body: Buffer.alloc(96_000),
      });
    else await route.continue();
  });
  await fromEastRoad(page, 80, false);
  await buildings(page, 1);
  const pieces = (await trace(page)).filter((r) => r.file.startsWith("building_"));
  expect(names(pieces)).toEqual(["building_k-0", "building_k-1", "building_k-1", "building_k-2"]);
  expect(pieces.filter((r) => name(r.file) === "building_k-1").map((r) => r.cache)).toEqual([
    "default",
    "reload",
  ]);
  expect(attempts).toBe(2);
});
