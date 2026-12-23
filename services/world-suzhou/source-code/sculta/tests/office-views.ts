/** Usage: bun source-code/sculta/tests/office-views.ts NEW_OUTPUT_DIR [--audit] */
import { chromium } from "@playwright/test";
import { resolve } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { ids } from "../../frontend-web-ux/src/commute/offices";

const target = Bun.argv[2];
if (!target) throw Error("Choose an empty local output directory");
const out = resolve(target);
await mkdir(out, { recursive: true });
const { outputs, success, logs } = await Bun.build({
  entrypoints: [resolve(import.meta.dir, "../region/office-projections.ts")],
  format: "iife",
  target: "browser",
});
if (!success || outputs.length !== 1)
  throw Error(logs.join("\n") || "Expected one offline renderer");
const browser = await chromium.launch({ channel: "chrome" });
const audit = Bun.argv.includes("--audit");
const results = [];
try {
  const page = await browser.newPage({ offline: true });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addScriptTag({ content: await outputs[0]!.text() });
  for (const id of ids) {
    for (const pass of ["model", "clay", "sun", "albedo", "silhouette"] as const) {
      if (!audit && pass !== "model") continue;
      for (const nudge of audit && pass === "model" ? [0, 0.3] : [0]) {
        const { png, ...record } = await page.evaluate(
          ({ id, pass, nudge }) => window.officeProjection(id, pass, nudge),
          { id, pass, nudge },
        );
        if (record.samples.length !== 6 || record.triangles < 1000 || errors.length)
          throw Error(errors.join("\n") || "Incomplete projection " + id);
        const bytes = Buffer.from(png, "base64");
        const file = id + "-" + pass + (nudge ? "-offset" : "") + ".png";
        if (bytes.length < 15000) throw Error("Blank projection " + file);
        await writeFile(resolve(out, file), bytes, { flag: "wx" });
        results.push({ ...record, nudge, file });
        console.log(file, record.triangles, bytes.length);
      }
    }
  }
  await writeFile(resolve(out, "views.json"), JSON.stringify(results, null, 2) + "\n", {
    flag: "wx",
  });
} finally {
  await browser.close();
}
