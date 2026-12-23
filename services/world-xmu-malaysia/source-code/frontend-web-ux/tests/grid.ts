import { chromium } from "@playwright/test";
import { resolve, join } from "node:path";
import { mkdir } from "node:fs/promises";
import { parseArgs } from "node:util";
import { client } from "../../development-automation/config";
import { defaultCache, interpreter, writeReview } from "./review";
import { createApp } from "../../backend-service";
import { strict as assert } from "node:assert";
import survey from "../../../data/survey/grid.json";

const { values } = parseArgs({
  args: Bun.argv.slice(2),
  options: {
    cache: { type: "string" },
    report: { type: "string" },
    python: { type: "string" },
    threshold: { type: "string" },
    measurements: { type: "string" },
  },
});
const cache = resolve(values.cache ?? defaultCache);
const report = resolve(values.report ?? join(cache, "grid-" + Date.now()));
const threshold = Number(values.threshold ?? survey.threshold);
assert(threshold > 0 && threshold <= 1, "Use --threshold 0.90, 0.95 or 0.99");
assert(await Bun.file(join(client, "sandbox.html")).exists(), "Build the service first");
const python = await interpreter(cache, values.python);
await mkdir(report, { recursive: true });
const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: await createApp(client) });
const origin = server.url.origin;
const image = join(report, "render.png");
const errors: string[] = [];
try {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-gpu", "--ignore-gpu-blocklist"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 4864, height: 3072 },
      deviceScaleFactor: 1,
    });
    page.on("requestfailed", (r) => errors.push("Failed request " + r.url()));
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("response", (r) => {
      if (r.status() >= 400 || new URL(r.url()).origin !== origin)
        errors.push(r.status() + " " + r.url());
    });
    const response = await page.goto(
      origin + "/sky-view?mode=sandbox&u=2432&v=1536&zoom=1&clean=1",
    );
    assert(response && response.ok(), "The sandbox page must load before scoring");
    const html = await response.body();
    assert(
      html.equals(await Bun.file(join(client, "sandbox.html")).bytes()),
      "Expected the built sandbox page",
    );
    await page.locator("body[data-ready=yes][data-panel=map]").waitFor({ timeout: 45000 });
    const meta = await page.evaluate(() => {
      const canvas = document.querySelector("canvas")!;
      return {
        model: canvas.dataset.model,
        width: canvas.width,
        height: canvas.height,
        zoom: document.body.dataset.zoom,
        mapReady: document.body.dataset.mapReady,
        hidden: document.getElementById("ui")!.hidden,
      };
    });
    assert.deepEqual(meta, {
      model: "sandbox",
      width: 4864,
      height: 3072,
      zoom: "1.000",
      mapReady: "yes",
      hidden: true,
    });
    await page.screenshot({ path: image, timeout: 60000 });
    assert.deepEqual(errors, []);
    await Bun.write(
      join(report, "capture.json"),
      JSON.stringify(
        {
          ...meta,
          browser: browser.version(),
          campus: survey.campus,
          url: new URL(page.url()).pathname + new URL(page.url()).search,
          threshold,
          html: Bun.CryptoHasher.hash("sha256", html, "hex"),
        },
        null,
        2,
      ),
    );
  } finally {
    await browser.close();
  }
} finally {
  await server.stop(true);
}
console.log("Grid report:", report);
const results = join(report, "results.json");
const previous = (await Bun.file(results).exists()) ? Bun.file(results).lastModified : undefined;
const score = Bun.spawn(
  [
    python,
    "-B",
    resolve(import.meta.dir, "score.py"),
    cache,
    image,
    report,
    "--threshold",
    String(threshold),
  ],
  { stdout: "inherit", stderr: "inherit" },
);
const status = await score.exited;
process.exitCode = status;
// A below-threshold run still has useful pairs. Preserve its failing exit code
// and avoid packaging a previous report when the scorer could not finish.
if (
  status === 0 ||
  (status === 1 &&
    (await Bun.file(results).exists()) &&
    Bun.file(results).lastModified !== previous)
) {
  await writeReview(cache, report, python, values.measurements, status);
}
