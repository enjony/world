// Invert the *model*, not the test image. Render the addresses of visible
// local panels without multisampling. No map artwork enters the browser.
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const root = fileURLToPath(new URL("../../", import.meta.url));
if (!process.argv[2]) throw Error("Pass the private z18 cache directory");
const cache = resolve(process.argv[2]);
const out = join(cache, "part-survey");
await mkdir(out, { recursive: true });
const vite = await mkdtemp(join(tmpdir(), "zz-wings-"));
const server = await createServer({
  root: join(root, "source-code/frontend-web-ux"),
  configFile: false,
  envFile: false,
  appType: "mpa",
  cacheDir: vite,
  server: { host: "127.0.0.1", port: 0, hmr: false, fs: { allow: [root, vite] } },
});
const side = 960;
const errors = [];
let browser;
try {
  await server.listen();
  const base = server.resolvedUrls.local[0];
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({
    viewport: { width: side, height: side },
    deviceScaleFactor: 1,
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 500));
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.route("**/*", (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
  await page.goto(base + "tests/inspect.html?small&calibrate");
  await page
    .waitForFunction(() => !!window.inspect, null, { timeout: 12000 })
    .catch((e) => {
      throw Error(errors.join("\n") || String(e));
    });
  const meta = await page.evaluate(async (side) => {
    const { swatches, finishNames, panelWidth } = await import("/src/finishes.ts");
    const { project, wings } = await import("/src/survey.ts");
    const regions = new Set();
    for (const wing of wings) {
      const { u, v } = project(wing.x, wing.z, wing.h / 2);
      const radius = 4 * (Math.hypot(wing.w, wing.d, wing.h) / 2 + wing.rise + 12);
      for (let i = Math.floor((u - radius) / side); i <= Math.floor((u + radius) / side); i++)
        for (let j = Math.floor((v - radius) / side); j <= Math.floor((v + radius) / side); j++)
          regions.add(i + "-" + j);
    }
    return {
      swatches,
      finishNames,
      panelWidth,
      side,
      regions: [...regions].sort(),
      count: window.inspect({}).panels,
    };
  }, side);
  if (meta.count >= 2 ** 24) throw Error("Too many panel addresses for RGB8");
  // Include thin parapets and mullions whose centres fall between adjacent
  // sight lines. The only imagery used for these samples is the z18 survey.
  meta.offsets = [
    [0, 0],
    [-0.31, -0.19],
    [0.19, -0.31],
    [0.31, 0.19],
    [-0.19, 0.31],
  ];
  for (const key of meta.regions)
    for (const [index, [dx, dy]] of meta.offsets.entries()) {
      const [x, y] = key.split("-").map(Number);
      const result = await page.evaluate(
        (frame) => {
          const { image, panels } = window.inspect({ capture: true, layer: "panels", frame });
          const canvas = document.querySelector("canvas");
          return { image, panels, w: canvas.width, h: canvas.height };
        },
        { u: (x + 0.5) * side + dx, v: (y + 0.5) * side + dy, scale: 1 },
      );
      if (errors.length) throw Error(errors.join("\n"));
      if (result.panels !== meta.count || result.w !== side || result.h !== side)
        throw Error("Calibration viewport mismatch");
      await writeFile(
        join(out, key + "-" + index + ".png"),
        Buffer.from(result.image.split(",")[1], "base64"),
      );
    }
  await writeFile(join(out, "panels.json"), JSON.stringify(meta, null, 2) + "\n");
  console.log(meta.count, "model panels,", meta.regions.length, "survey views");
} finally {
  await browser?.close();
  await server.close();
  await rm(vite, { recursive: true, force: true });
}
const child = spawnSync(
  process.env.PYTHON ?? "python3",
  [join(root, "source-code/sculta/finishes.py"), cache],
  { stdio: "inherit" },
);
if (child.error) throw child.error;
process.exitCode = child.status ?? 1;
