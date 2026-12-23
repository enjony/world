import { chromium, type Page } from "@playwright/test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { copyFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import survey from "../../../data/survey/grid.json";

type Cell = {
  cell: string;
  u: number;
  v: number;
  score: number;
  passed: boolean;
  scales: number[];
};
type Results = {
  cells: Cell[];
  count: number;
  threshold: number;
  passed: number;
  nativePassed: number;
};
const size = survey.cellSize;
const expected = survey.rows.flatMap(([y, first, last]) =>
  Array.from({ length: last! - first! + 1 }, (_, i) => first! + i + "-" + y),
);
const pathOrder = (a: Cell, b: Cell) => a.v - b.v || a.u - b.u;
const scoreOrder = (a: Cell, b: Cell) => a.score - b.score || pathOrder(a, b);
const nativeOrder = (a: Cell, b: Cell) => a.scales[0]! - b.scales[0]! || pathOrder(a, b);

// Independent crop checks against the saved, lossless mosaics. This also
// catches incorrect pair indexing or a swapped reference in the HTML.
async function digests(file: string, cells: Cell[]) {
  const { data, info } = await sharp(file)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [4864, 3072, 3]);
  return cells.map(({ u, v }) => {
    const hash = createHash("sha256");
    for (let y = v; y < v + size; y++) {
      const start = (y * info.width + u) * 3;
      hash.update(data.subarray(start, start + size * 3));
    }
    return hash.digest("hex");
  });
}

async function inspectPairs(page: Page, report: string, cells: Cell[]) {
  const reference = await digests(join(report, "reference.png"), cells);
  const render = await digests(join(report, "render.png"), cells);
  await page.evaluate(
    async ({ cells, reference, render, size }) => {
      const el = (id: string) => document.getElementById(id)!;
      const check = (ok: boolean, message: string) => {
        if (!ok) throw new Error(message);
      };
      const percent = (value: number) => (100 * value).toFixed(3) + "%";
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      const digest = async (id: string) => {
        const img = el(id) as HTMLImageElement;
        await img.decode();
        check(img.naturalWidth === size && img.naturalHeight === size, "Wrong native image size");
        ctx.drawImage(img, 0, 0);
        const pixels = ctx.getImageData(0, 0, size, size).data;
        const rgb = new Uint8Array(size * size * 3);
        for (let i = 0, j = 0; i < pixels.length; i += 4) {
          rgb[j++] = pixels[i]!;
          rgb[j++] = pixels[i + 1]!;
          rgb[j++] = pixels[i + 2]!;
        }
        const result = new Uint8Array(await crypto.subtle.digest("SHA-256", rgb));
        return Array.from(result, (b) => b.toString(16).padStart(2, "0")).join("");
      };
      const buttons = new Map(
        Array.from(document.querySelectorAll<HTMLButtonElement>("#grid button"), (b) => [
          b.dataset.cell!,
          b,
        ]),
      );
      check(buttons.size === cells.length, "Repeated grid button");
      const stats = document.querySelectorAll("#stats strong");
      for (const [index, row] of cells.entries()) {
        const button = buttons.get(row.cell)!;
        button.click();
        check(
          el("key").textContent === row.cell && button.hasAttribute("aria-current"),
          "Selection " + row.cell,
        );
        check(
          el("score").textContent === percent(row.score) &&
            el("status").dataset.pass === String(row.passed),
          "Verdict " + row.cell,
        );
        check(
          el("rank").textContent === index + 1 + " / " + cells.length,
          "Sort order " + row.cell,
        );
        check(
          row.scales.every((score, i) => stats[i]?.textContent === percent(score)),
          "Scales " + row.cell,
        );
        const [left, right] = await Promise.all([digest("reference"), digest("render")]);
        check(
          left === reference[index] && right === render[index] && el("missing").hidden,
          "Pixel mismatch " + row.cell,
        );
      }
    },
    { cells, reference, render, size },
  );
}

async function inspectLayout(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.evaluate(
    ({ width, size }) => {
      const check = (ok: boolean, what: string) => {
        if (!ok) throw new Error(what + " at " + width + " px");
      };
      check(document.documentElement.scrollWidth <= innerWidth, "Horizontal overflow");
      const { results } = JSON.parse(document.getElementById("metadata")!.textContent!);
      const box = document.getElementById("grid")!.getBoundingClientRect();
      const buttons = document.querySelectorAll<HTMLButtonElement>("#grid button");
      for (const [i, tile] of buttons.entries()) {
        const row = results.cells[i];
        const b = tile.getBoundingClientRect();
        check(
          tile.dataset.cell === row.cell &&
            Math.abs(b.left - box.left - (row.u * box.width) / 4864) < 0.1 &&
            Math.abs(b.top - box.top - (row.v * box.height) / 3072) < 0.1 &&
            Math.abs(b.width - (size * box.width) / 4864) < 0.1 &&
            Math.abs(b.height - (size * box.height) / 3072) < 0.1,
          "Misplaced tile " + row.cell,
        );
      }
      for (const el of document.querySelectorAll<HTMLImageElement>(".crop img")) {
        const frame = el.parentElement!.getBoundingClientRect(),
          image = el.getBoundingClientRect();
        check(
          image.width > 0 &&
            Math.abs(image.width - image.height) < 0.1 &&
            Math.abs(frame.x - image.x) < 0.1 &&
            Math.abs(frame.y - image.y) < 0.1 &&
            Math.abs(frame.right - image.right) < 0.1 &&
            Math.abs(frame.bottom - image.bottom) < 0.1 &&
            image.left >= 0 &&
            image.right <= innerWidth,
          "Clipped " + el.id,
        );
      }
    },
    { width, size },
  );
}

async function inspectControls(page: Page, results: Results) {
  const cells = [...results.cells].sort(scoreOrder);
  const current = () => page.locator("#key").textContent();
  const enabled = () =>
    page
      .locator("#grid button:enabled")
      .evaluateAll((nodes) => nodes.map((n) => (n as HTMLElement).dataset.cell).sort());
  const ids = (rows: Cell[]) => rows.map((c) => c.cell).sort();
  await page.locator("#next").click();
  assert.equal(await current(), cells[0]!.cell);
  for (const [key, index] of [
    ["ArrowRight", 1],
    ["ArrowLeft", 0],
    ["End", -1],
    ["Home", 0],
  ] as const) {
    await page.keyboard.press(key);
    assert.equal(await current(), cells.at(index)!.cell);
  }
  await page.locator("#query").fill("99-99");
  await page.keyboard.press("Enter");
  assert(await page.locator("#notice").textContent());
  await page.locator("#query").fill(cells[8]!.cell);
  await page.keyboard.press("Enter");
  assert.equal(await current(), cells[8]!.cell);
  for (const mode of ["score", "native"]) {
    await page.selectOption("#sort", mode);
    const order = [...cells].sort(mode === "native" ? nativeOrder : scoreOrder);
    const missing = order.filter((c) =>
      mode === "native" ? c.scales[0]! < results.threshold : !c.passed,
    );
    assert.equal(await current(), order[0]!.cell);
    await page.locator("#failures").check();
    assert.deepEqual(await enabled(), ids(missing));
    assert.equal(await current(), missing[0]?.cell ?? "—");
    assert.equal(await page.locator("#empty").isVisible(), missing.length === 0);
    if (missing.length === 0) await page.locator("#reset").click();
    else await page.locator("#failures").uncheck();
    assert.deepEqual(await enabled(), ids(cells));
    // Walk the complete sort order, not just the worst cell.
    const ordered = await page.evaluate((count) => {
      const key = document.getElementById("key")!,
        next = document.getElementById("next")!;
      return Array.from({ length: count }, () => {
        const id = key.textContent;
        next.click();
        return id;
      });
    }, order.length);
    assert.deepEqual(
      ordered,
      order.map((c) => c.cell),
    );
  }
  await page.locator("#mode").click();
  await page.locator("#slider").focus();
  await page.keyboard.press("ArrowRight");
  const overlay = await page.locator("#pair").evaluate((el) => {
    const [left, right] = Array.from(el.querySelectorAll("img"), (img) =>
      img.getBoundingClientRect(),
    );
    return {
      same: left!.x === right!.x && left!.y === right!.y && left!.width === right!.width,
      clip: getComputedStyle(el.querySelector("figure:last-child")!).clipPath,
    };
  });
  assert(overlay.same && overlay.clip.includes("51%"), "Misaligned overlay or slider");
  const widths = [
    [1270, 830],
    [390, 844],
    [844, 390],
    [320, 650],
  ] as const;
  for (const [w, h] of widths) await inspectLayout(page, w, h);
  await page.locator("#mode").click();
  assert(await page.locator("#slider").isHidden());
  for (const [w, h] of widths) await inspectLayout(page, w, h);
}

export async function verifyReview(report: string) {
  const results: Results = await Bun.file(join(report, "results.json")).json();
  const cells = [...results.cells].sort(scoreOrder);
  assert.deepEqual(cells.map((c) => c.cell).sort(), [...expected].sort());
  const directory = await mkdtemp(join(tmpdir(), "xmum-offline-"));
  try {
    const isolated = join(directory, "review.html");
    await copyFile(join(report, "review.html"), isolated);
    const url = pathToFileURL(isolated).href;
    const browser = await chromium.launch({ channel: "chrome" });
    try {
      const page = await browser.newPage({ offline: true, viewport: { width: 1270, height: 830 } });
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });
      page.on("request", (req) => {
        if (req.url() !== url && !req.url().startsWith("data:"))
          errors.push(req.url().slice(0, 100));
      });
      await page.goto(url);
      const data = await page.evaluate(() => {
        const { results, details, sites, manifest } = JSON.parse(
          document.getElementById("metadata")!.textContent!,
        );
        return { results, details, sites, manifest };
      });
      assert.deepEqual(data.results, results);
      const manifest = await Bun.file(
        join(import.meta.dir, "../../../data/survey/z19-sha256.json"),
      ).bytes();
      assert.equal(data.manifest, createHash("sha256").update(manifest).digest("hex"));
      assert.equal(await page.locator("#grid button").count(), cells.length);
      assert.equal(
        await page.locator("#passed").textContent(),
        results.passed + " / " + results.count,
      );
      assert.equal(
        await page.locator("#native").textContent(),
        results.nativePassed + " / " + results.count,
      );
      await inspectPairs(page, report, cells);
      await inspectControls(page, results);
      for (const site of data.sites) {
        await page.selectOption("#site", site.code);
        const selected = await page
          .locator("#grid button:enabled")
          .evaluateAll((nodes) => nodes.map((n) => (n as HTMLElement).dataset.cell).sort());
        const eligible = cells
          .filter((c) => data.details[c.cell].sites.includes(site.code))
          .sort(nativeOrder);
        assert(eligible.length > 0);
        assert.deepEqual(selected, eligible.map((c) => c.cell).sort());
        assert.equal(await page.locator("#key").textContent(), eligible[0]!.cell);
      }
      assert.deepEqual(errors, []);
      console.log(
        "Offline review verified",
        cells.length,
        "unique lossless pairs,",
        cells.length - results.passed,
        "below threshold,",
        data.sites.length,
        "site filters, both sort orders, overlay, keyboard and four viewport sizes.",
      );
    } finally {
      await browser.close();
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
