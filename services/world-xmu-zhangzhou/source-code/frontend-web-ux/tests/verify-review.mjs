// Test the saved artifact in Chrome with file URLs only. No HTTP server,
// browser cache from a previous run or access to the public university site.
import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

if (!process.argv[2]) throw Error("Supply the test:grid output directory");
const directory = resolve(process.argv[2]);
const scores = JSON.parse(await readFile(resolve(directory, "scores.json"), "utf8"));
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1270, height: 830 } });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("request", (req) => {
    if (!/^(file:|data:)/.test(req.url())) errors.push("Unexpected external request");
  });
  page.on("requestfailed", (req) => {
    if (!String(req.failure()?.errorText).includes("ERR_ABORTED")) errors.push(req.url());
  });
  await page.goto(pathToFileURL(resolve(directory, "review.html")).href);
  assert.equal(await page.locator("#grid button").count(), scores.cells.length);
  await page.evaluate(
    async ({ cells, wings }) => {
      const $ = (id) => document.getElementById(id);
      const eq = (a, b, detail) => {
        if (a !== b) throw Error(detail + " " + a + " vs " + b);
      };
      const tiles = Array.from($("grid").children);
      const order = tiles
        .map((_, i) => i)
        .sort((a, b) => cells[a].row - cells[b].row || cells[a].column - cells[b].column);
      for (const i of order) {
        const tile = cells[i];
        tiles[i].click();
        const source = $("official"),
          render = $("render");
        await Promise.all([source.decode(), render.decode()]);
        eq(source.src.split("/").at(-1), tile.tile, "reference");
        eq(source.naturalWidth, 256, "width");
        eq(source.naturalHeight, 256, "height");
        eq($("score").textContent, (100 * tile.score).toFixed(3) + "%", "score");
        const [x, y] = render.src.split("/").at(-1).split(".")[0].split("-").map(Number);
        const box = render.parentElement.getBoundingClientRect(),
          r = render.getBoundingClientRect();
        const u = x + Math.round((box.left - r.left) / box.width),
          v = y + Math.round((box.top - r.top) / box.height);
        eq(u, tile.column, "column");
        eq(v, tile.row, "row");
        if (
          r.right < box.right - 0.1 ||
          r.bottom < box.bottom - 0.1 ||
          r.left > box.left + 0.1 ||
          r.top > box.top + 0.1
        )
          throw Error("clipped crop " + tile.tile);
        if (
          Math.abs(r.width / box.width - render.naturalWidth / 256) > 0.005 ||
          Math.abs(r.height / box.height - render.naturalHeight / 256) > 0.005
        )
          throw Error("wrong scale " + tile.tile);
        eq($("missing").hidden, true, "missing file");
      }
      for (const el of $("thresholds").children) {
        el.click();
        for (const [id, list] of [
          ["pass", cells],
          ["wingPass", wings],
        ]) {
          const expected = list.filter((row) => row.score >= Number(el.value)).length;
          eq($(id).textContent, expected + " / " + list.length, id);
        }
      }
      for (let j = 0; j < wings.length; j++) {
        const opt = $("wing");
        opt.value = String(j);
        opt.dispatchEvent(new Event("change"));
        const ids = tiles.flatMap((tile, i) =>
          tile.classList.contains("dim") ? [] : [cells[i].tile],
        );
        eq(ids.sort().join(","), wings[j].cells.slice().sort().join(","), wings[j].id);
      }
    },
    { cells: scores.cells, wings: scores.wings },
  );
  await page.selectOption("#wing", "-1");
  await page.locator("#mode").click();
  await page.locator("#slider").focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(
    await page.locator("#pair").evaluate((x) => x.style.getPropertyValue("--wipe")),
    "51%",
  );
  await page.locator("#next").click();
  assert.equal(await page.locator("#filename").textContent(), scores.cells[1].tile);
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.locator("#filename").textContent(), scores.cells[0].tile);
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [320, 650],
  ]) {
    await page.setViewportSize({ width, height });
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
      throw Error("Horizontal overflow at " + width);
  }
  assert.deepEqual(errors, []);
  console.log(
    "Offline review",
    scores.cells.length,
    "reference/render pairs,",
    scores.wings.length,
    "wing filters, thresholds, wipe, keyboard and compact widths passed.",
  );
} finally {
  await browser.close();
}
