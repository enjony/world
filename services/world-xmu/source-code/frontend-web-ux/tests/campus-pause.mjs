import assert from "node:assert/strict";
import { modelParts } from "./release-parts.mjs";

// Exercise the packed release. The development GLBs don't use the multipart queue.
export function campusPauseTests(origin) {
  async function switchDuringTransfer(page, requests, color) {
    const names = color ? ["siming-gate", "siming-detail"] : ["campus-white"];
    const parts = names.flatMap(modelParts);
    const downloads = () => requests.filter((path) => parts.includes(path));
    const release = Promise.withResolvers();
    await page.route(
      (url) => parts.includes(url.pathname),
      async (route) => {
        await release.promise;
        await route.continue();
      },
    );
    // HTTP/2 can fit a whole layer into the first wave. In that case even
    // the final progress callback must wait before dispatching the decoder.
    await page.addInitScript(() => {
      window.decodes = [];
      const send = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (model, ...args) {
        if (model?.encoding) window.decodes.push(model.encoding);
        return send.call(this, model, ...args);
      };
    });
    let first;
    try {
      await Promise.all([
        ...names.map((name) => page.waitForRequest(new URL(modelParts(name)[0], origin).href)),
        page.goto(new URL(color ? "/campus?mode=sandbox" : "/campus", origin).href),
      ]);
      await page.locator(color ? "#white" : "#color").tap();
      first = downloads();
    } finally {
      release.resolve();
    }
    await page.waitForFunction(
      (files) =>
        files.every((path) => performance.getEntriesByName(new URL(path, location).href).length),
      first,
    );
    const detailed = page.locator('#viewer[data-stage="buildings"], #viewer[data-stage="ready"]');
    await detailed.waitFor();
    await page.locator("#plus").tap();
    const zoom = await page.locator("#scale").getAttribute("style");
    assert.deepEqual(downloads(), first);
    const encoding = color ? "siming" : "geometry";
    assert.ok(!(await page.evaluate(() => window.decodes)).includes(encoding));
    await page.locator(color ? "#color" : "#white").tap();
    await detailed.waitFor();
    assert.deepEqual(downloads().sort(), parts.sort());
    assert.ok((await page.evaluate(() => window.decodes)).includes(encoding));
    assert.equal(await page.locator("#scale").getAttribute("style"), zoom);
  }

  async function pauseBuildings(page, requests) {
    await switchDuringTransfer(page, requests, true);
  }
  async function pauseWhite(page, requests) {
    await switchDuringTransfer(page, requests, false);
  }

  async function pauseDecodedTerrain(page, requests) {
    // Finish white first. Switch back to it exactly when the terrain worker
    // returns its buffer, after the last opportunity to pause a download.
    await page.goto(new URL("/campus", origin).href);
    await page.locator('#viewer[data-stage="ready"]').waitFor();
    await page.evaluate(() => {
      const send = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (model, ...args) {
        if (model?.encoding === "site") {
          this.addEventListener(
            "message",
            () => {
              window.terrainParses = 0;
              const parse = JSON.parse;
              JSON.parse = (...args) => {
                const value = parse(...args);
                if (value?.asset?.version === "2.0" && value.nodes) window.terrainParses++;
                return value;
              };
              document.querySelector("#white").click();
            },
            { once: true, capture: true },
          );
        }
        return send.call(this, model, ...args);
      };
    });
    await page.locator("#color").tap();
    await page.waitForFunction(() => window.terrainParses !== undefined);
    await page.locator("#plus").tap();
    assert.equal(await page.evaluate(() => window.terrainParses), 0);
    // Pausing the inactive layer must still allow the selected one to
    // complete when animation frames are suspended in a background tab.
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { value: true });
      window.requestAnimationFrame = () => 0;
      document.querySelector("#color").click();
    });
    await page.waitForFunction(
      () => document.querySelector("#viewer").dataset.stage === "ready",
      undefined,
      { polling: 50 },
    );
    assert.equal(await page.evaluate(() => window.terrainParses), 1);
    assert.equal(await page.locator("#viewer").getAttribute("data-tree-instances"), "5202");
    const parts = modelParts("campus-site");
    assert.deepEqual(requests.filter((path) => parts.includes(path)).sort(), [...parts].sort());
  }
  return [pauseBuildings, pauseWhite, pauseDecodedTerrain];
}
