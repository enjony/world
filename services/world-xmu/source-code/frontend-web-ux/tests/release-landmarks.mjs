import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { modelParts } from "./release-parts.mjs";

export function landmarkChecks(origin, playable, modelCount) {
  const names = ["library-letters", "jiannan-letters", "haiyun-gables"];
  const files = names.flatMap(modelParts);
  const transfers = (requests) => requests.filter((path) => files.includes(path));
  const ready = (page, name) => page.locator("#world[data-" + name + '="ready"]').waitFor();

  async function meteredLandmarks(page, requests) {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", { value: { saveData: true } });
    });
    await page.goto(origin.href);
    await playable(page);
    await page.locator("#pause").tap();
    await page.locator("#sceneTour").tap();
    await page.locator("#viewfinder").waitFor();
    assert.deepEqual(transfers(requests), []);
    assert.ok(!requests.some((file) => file.includes("/landmark-models-")));
    const choose = (id) => page.locator("#placeStudy").selectOption("scene-" + id);
    for (const [index, scene] of ["library", "jiannan", "haiyun-gables"].entries()) {
      await choose(scene);
      await ready(page, names[index]);
      assert.deepEqual(transfers(requests), names.slice(0, index + 1).flatMap(modelParts));
    }
    await choose("library");
    await page.locator("#visitSite").tap();
    await expect(page.locator("#viewfinder")).toBeHidden();
    for (const name of names) modelCount(requests, name, 1);
    assert.equal(requests.filter((file) => file.includes("/landmark-models-")).length, 1);
  }

  async function libraryAfterFirstFrame(page, requests) {
    const name = names[0];
    const first = modelParts(name)[0];
    const deferred = Promise.withResolvers();
    await page.route("**" + first, async (route) => {
      await deferred.promise;
      await route.continue();
    });
    try {
      await page.goto(new URL("/?scene=library&angle=3", origin).href);
      await playable(page);
      await expect(page.locator("#sceneName")).toHaveText("图书馆南门");
      await page.locator('#world[data-library-letters="loading"]').waitFor();
      await page.locator("#nextView").tap();
      await expect(page.locator("#caption")).toContainText("1 / 3");
    } finally {
      deferred.resolve();
    }
    await ready(page, name);
    const after = await page.evaluate((url) => {
      const model = performance.getEntriesByName(new URL(url, location.href).href)[0];
      return model.startTime >= performance.getEntriesByName("xmu-playable")[0].startTime;
    }, first);
    assert.ok(after);
    assert.deepEqual(transfers(requests), modelParts(name));
  }

  return [meteredLandmarks, libraryAfterFirstFrame];
}
