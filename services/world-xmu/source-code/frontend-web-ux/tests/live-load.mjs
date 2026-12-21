// Opt-in, unauthenticated check of this service's public game. Never use
// a signed-in browser, an arbitrary URL, a saved game or an analytics event.
import { chromium, devices } from "@playwright/test";
import { readFile } from "node:fs/promises";

const [count = "3", ...extra] = process.argv.slice(2);
if (extra.length || !/^[1-5]$/.test(count)) throw Error("Expected 1 to 5 pairs of fresh browsers.");
const json = async (file) => JSON.parse(await readFile(new URL(file, import.meta.url), "utf8"));
const { name } = await json("../../../package.json");
const { services } = await json("../../../../../nginx-routing/production.json");
const hostname = services[name]?.hostname;
if (!hostname || !/^[a-z0-9.-]+$/.test(hostname))
  throw Error("Check this service's production hostname.");
const origin = "https://" + hostname;
const version = async () => {
  const res = await fetch(origin + "/api/version", {
    signal: AbortSignal.timeout(12000),
    redirect: "error",
  });
  if (!res.ok) throw Error("Cannot check public version");
  const { commitId } = await res.json();
  if (!/^[0-9a-f]{40}$/.test(commitId)) throw Error("Missing public revision");
  return commitId;
};

function measure() {
  const nav = performance.getEntriesByType("navigation")[0];
  const ready = performance.getEntriesByName("xmu-playable")[0].startTime;
  const assets = performance
    .getEntriesByType("resource")
    .filter((r) => r.name.startsWith(location.origin + "/assets/") && r.responseEnd <= ready);
  const last = Math.max(nav.responseEnd, ...assets.map((a) => a.responseEnd));
  return {
    tier: document.querySelector("#world").dataset.quality,
    dns: Math.round(nav.domainLookupEnd - nav.domainLookupStart),
    connect: Math.round(nav.connectEnd - nav.connectStart),
    tls: nav.secureConnectionStart ? Math.round(nav.connectEnd - nav.secureConnectionStart) : 0,
    ttfb: Math.round(nav.responseStart - nav.requestStart),
    assets: Math.round(last - nav.responseEnd),
    afterAssets: Math.round(ready - last),
    readyMs: Math.round(ready),
    enteredMs: Math.round(performance.now()),
    bytes: nav.transferSize + assets.reduce((sum, a) => sum + a.transferSize, 0),
  };
}

async function visit(mobile) {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      ...(mobile
        ? devices["iPhone 14 Pro"]
        : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }),
      extraHTTPHeaders: { DNT: "1" },
    });
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      const path = new URL(r.url()).pathname;
      if (path === "/api/save" || path.startsWith("/_telemetry/"))
        errors.push("unexpected " + path);
    });
    await page.addInitScript(() => Object.defineProperty(navigator, "doNotTrack", { value: "1" }));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    const response = await page.goto(origin, { waitUntil: "commit" });
    if (!response?.ok() || new URL(page.url()).origin !== origin)
      throw Error("Unexpected game response");
    await page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length);
    await page.locator("#enter").waitFor();
    if (mobile) await page.locator("#enter").tap();
    else await page.keyboard.press("e");
    await page.locator("#vehicle").waitFor();
    const data = await page.evaluate(measure);
    if (data.tier !== (mobile ? "mobile" : "high")) errors.push("unexpected quality");
    if (errors.length) console.error(errors);
    return {
      ...data,
      result:
        !errors.length && data.readyMs > 0 && data.readyMs < 2000 && data.enteredMs < 2400
          ? "pass"
          : "FAIL",
    };
  } finally {
    await browser.close();
  }
}

const commit = await version();
console.log(origin, commit);
const rows = [];
for (let trial = 1; trial <= Number(count); trial++) {
  for (const mobile of trial % 2 ? [false, true] : [true, false]) {
    try {
      rows.push({ trial, ...(await visit(mobile)) });
    } catch (error) {
      console.error(error.message.split("\n")[0]);
      rows.push({ trial, tier: mobile ? "mobile" : "high", result: "FAIL" });
    }
  }
}
console.table(rows);
if (rows.some((row) => row.result !== "pass")) process.exitCode = 1;
if ((await version()) !== commit)
  throw Error("Version changed during the check. Repeat on one release.");
