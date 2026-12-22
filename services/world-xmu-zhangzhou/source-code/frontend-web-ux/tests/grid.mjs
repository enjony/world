import { chromium } from "@playwright/test";
import { createServer, preview } from "vite";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";

// The survey cannot inject a basemap. Chromium loads the same scene module as
// the public viewer. The reference directory is only opened by the scorer.
const here = fileURLToPath(new URL(".", import.meta.url));
const root = resolve(here, "../../..");
const read = async (path) => JSON.parse(await readFile(path, "utf8"));
const grid = await read(join(root, "data/survey/grid.json"));
const { values } = parseArgs({
  options: {
    cache: { type: "string" },
    out: { type: "string" },
    threshold: { type: "string" },
    "wing-threshold": { type: "string" },
    capture: { type: "boolean", default: false },
    compiled: { type: "boolean" },
    side: { type: "string", default: "6" },
  },
});
if (!values.cache && !values.capture)
  throw Error("Pass --cache <private tile directory> or --capture");
for (const key of ["threshold", "wing-threshold"]) {
  const input = values[key];
  if (input !== undefined && (!input.trim() || !(Number(input) >= 0 && Number(input) <= 1)))
    throw Error("Pass --" + key + " as a fraction from 0 to 1");
}
const size = Number(values.side);
if (!Number.isInteger(size) || size < 1 || size > 7)
  throw Error("Choose a batch side between 1 and 7");
const edge = grid.tileSize;
const output = values.out ? resolve(values.out) : await mkdtemp(join(tmpdir(), "zhangzhou-"));
const scratch = await mkdtemp(join(tmpdir(), "zhangzhou-grid-"));
const blocks = new Map();
const samples = new Set();
for (const [row, first, last] of grid.rows) {
  for (let x = first; x <= last; x++) {
    const key = x + "-" + row;
    if (samples.has(key)) throw Error("Duplicate " + key);
    samples.add(key);
    const u0 = Math.floor(x / size) * size,
      v0 = Math.floor(row / size) * size;
    const id = u0 + "-" + v0;
    if (!blocks.has(id)) blocks.set(id, { x: u0, y: v0, columns: 0, rows: 0 });
    const b = blocks.get(id);
    b.columns = Math.max(b.columns, x - u0 + 1);
    b.rows = Math.max(b.rows, row - v0 + 1);
  }
}
if (samples.size !== 398 || grid.zoom !== 19 || grid.campus !== 377509)
  throw Error("Unexpected baseline");
await mkdir(join(output, "frames"), { recursive: true });
await mkdir(join(output, "owners"), { recursive: true });
let server, browser;
const base = { configFile: false, envFile: false, appType: "mpa", cacheDir: join(scratch, "vite") };
async function prepare() {
  if (values.compiled) {
    const compilation = spawnSync("bun", [join(here, "compile-inspection.ts"), scratch], {
      stdio: "inherit",
      cwd: root,
    });
    if (compilation.error || compilation.status)
      throw compilation.error ?? Error("Inspection build failed");
    return preview({
      ...base,
      root: scratch,
      build: { outDir: join(scratch, "client") },
      preview: { host: "127.0.0.1", port: 0 },
    });
  }
  const dev = await createServer({
    ...base,
    root: resolve(here, ".."),
    server: { host: "127.0.0.1", port: 0, fs: { allow: [root, scratch] }, hmr: false },
  });
  await dev.listen();
  return dev;
}
const errors = [];
try {
  server = await prepare();
  const local = server.resolvedUrls.local[0];
  browser = await chromium.launch({ channel: "chrome" });
  async function open(query) {
    const page = await browser.newPage({
      viewport: { width: size * edge, height: size * edge },
      deviceScaleFactor: 1,
    });
    page.on("pageerror", (e) => errors.push(e.toString()));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("response", (r) => {
      if (!r.ok() && r.status() !== 304) errors.push(r.status() + " " + r.url());
    });
    await page.route("**/*", (r) =>
      r.request().url().startsWith(local) ? r.continue() : r.abort(),
    );
    await page.goto(local + "tests/inspect.html?" + query);
    await page.waitForFunction(() => window.inspect != null);
    return page;
  }
  const page = await open("grid");
  // The second pass uses no anti-aliasing, lighting, map surface or reference.
  // Its object IDs classify the first pass without altering any RGB scores.
  const owners = await open("calibrate&raw");
  const wings = await owners.evaluate(() => window.wingIds);
  const report = {
    browser: browser.version(),
    compiled: !!values.compiled,
    wings,
    time: 0,
    dusk: 0,
    scale: 1,
    zoom: grid.zoom,
    size: edge,
    batches: [],
  };
  for (const [id, block] of blocks) {
    const { x, y, columns, rows } = block;
    const w = edge * columns,
      h = edge * rows;
    const frame = { u: x * edge + w / 2, v: y * edge + h / 2, scale: 1 };
    await page.setViewportSize({ width: w, height: h });
    await owners.setViewportSize({ width: w, height: h });
    const result = await page.evaluate((frame) => window.inspect({ frame, capture: true }), frame);
    const ids = await owners.evaluate(
      (frame) => window.inspect({ frame, capture: true, layer: "survey" }),
      frame,
    );
    // Forest-only batches can have zero owners. The scorer checks every wing across the entire grid.
    if (!ids.image?.startsWith("data:image/png;base64,")) throw Error("Missing owner pass");
    if (errors.length) throw Error(errors.join("\n"));
    if (!result.image?.startsWith("data:image/png;base64,") || result.stats.triangles < 1000)
      throw Error("No rendered scene");
    const file = id + ".png";
    await writeFile(
      join(output, "frames", file),
      Buffer.from(result.image.split(",")[1], "base64"),
    );
    await writeFile(join(output, "owners", file), Buffer.from(ids.image.split(",")[1], "base64"));
    report.batches.push({ ...block, file, frame, triangles: result.stats.triangles });
  }
  await writeFile(join(output, "capture.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(
    report.batches.length,
    "map renders for",
    samples.size,
    "max-zoom samples at",
    output,
  );
} finally {
  await browser?.close();
  await server?.close();
  await rm(scratch, { recursive: true, force: true });
  if (errors.length) console.error(errors);
}
if (!values.capture) {
  const args = [
    join(here, "score.py"),
    resolve(values.cache),
    output,
    "--threshold",
    values.threshold ?? String(grid.threshold),
  ];
  if (values["wing-threshold"] !== undefined)
    args.push("--wing-threshold", values["wing-threshold"]);
  const result = spawnSync(process.env.PYTHON ?? "python3", args, { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
