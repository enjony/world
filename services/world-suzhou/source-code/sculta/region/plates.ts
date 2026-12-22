/** Export orthographic proof sheets without a running service or any network
 * connection. Does not contact an image service or use an account. */
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import data from "../../../data/survey/elevations.json" with { type: "json" };
const directory = Bun.argv[2];
if (!directory) throw Error("Usage: bun plates.ts NEW_OUTPUT_DIR [--whitebox]");
const detail = !Bun.argv.includes("--whitebox");
const output = resolve(directory);
await mkdir(output, { recursive: true });
const bundle = await Bun.build({
  target: "browser",
  format: "iife",
  entrypoints: [resolve(import.meta.dir, "projections.ts")],
});
if (!bundle.success || bundle.outputs.length !== 1)
  throw Error(bundle.logs.join("\n") || "Expected a standalone offline projection bundle");
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-webgl", "--ignore-gpu-blocklist"],
});
try {
  const page = await browser.newPage({ offline: true });
  await page.addScriptTag({ content: await bundle.outputs[0]!.text() });
  const models = [];
  for (const item of data.landmarks) {
    const { png, ...record } = await page.evaluate(
      ({ id, wide, detail }) => window.projectSuzhou(id, wide, detail),
      { id: item.id, wide: item.layout === 0, detail },
    );
    const image = Buffer.from(png, "base64");
    if (image.readUInt32BE(16) !== 2688 || image.readUInt32BE(20) !== 1152 || image.length < 12000)
      throw Error("Invalid image for " + item.id);
    await writeFile(resolve(output, item.id + ".png"), image, { flag: "wx" });
    models.push(record);
    console.log(record.id, record.triangles, record.views.join(","));
  }
  await writeFile(
    resolve(output, "plates.json"),
    JSON.stringify({ detail, models }, null, 2) + "\n",
    { flag: "wx" },
  );
} finally {
  await browser.close();
}
