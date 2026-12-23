import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";

const root = fileURLToPath(new URL("../../../", import.meta.url));
if (!process.argv[2]) throw Error("Specify the local material survey directory");
const folder = join(resolve(process.argv[2]), "measurements");
await mkdir(folder, { recursive: true });
const cache = await mkdtemp(join(tmpdir(), "xmum-observe-"));
const server = await createServer({
  root: join(root, "source-code/frontend-web-ux"),
  configFile: false,
  envFile: false,
  appType: "mpa",
  cacheDir: cache,
  server: { host: "127.0.0.1", port: 0, hmr: false, fs: { allow: [root, cache] } },
});
let browser;
try {
  await server.listen();
  const url = server.resolvedUrls.local[0];
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-gpu", "--ignore-gpu-blocklist"],
  });
  const page = await browser.newPage({
    viewport: { width: 4864, height: 3072 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 1200));
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.route("**/*", (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
  if (process.argv.includes("--beds")) {
    await page.goto(url + "tests/survey.html?beds");
    const runs = await page.evaluate(() => window.inspect);
    if (errors.length) throw Error(errors.join("\n"));
    if (runs.reduce((a, b) => a + b, 0) !== 1216 * 768)
      throw Error("Wrong planting plan dimensions");
    const data = Buffer.alloc(runs.length * 2);
    runs.forEach((length, i) => data.writeUInt16LE(length, i * 2));
    await writeFile(join(folder, "planting.bin"), data);
    console.log(runs.length, "runs in planting.bin");
  } else {
    await page.goto(url + "tests/survey.html");
    const { meta, images } = await page.evaluate(() => window.inspect);
    if (errors.length) throw Error(errors.join("\n"));
    if (meta.w !== 4864 || meta.h !== 3072) throw Error("Wrong survey resolution");
    for (const { name, url } of images)
      await writeFile(join(folder, name + ".png"), Buffer.from(url.split(",")[1], "base64"));
    await writeFile(join(folder, "materials.json"), JSON.stringify(meta, null, 2) + "\n");
    console.log(meta.count, "local bays", meta.signature);
  }
} finally {
  await browser?.close();
  await server.close();
  await rm(cache, { recursive: true, force: true });
}
