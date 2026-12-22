import { test, expect, spyOn } from "bun:test";
import { PerspectiveCamera, Scene } from "three";
import { Game } from "../src/pages/home/game";
import { landmarkVisits, monumentSites, nearby, nextModel } from "../src/pages/home/nearby";
import { furongHouses } from "../src/pages/home/furong-plan";
import * as transfer from "../src/pages/home/model-transfer";
import { warmBrowser } from "./warm-browser";
import { dockOrigin } from "../src/pages/home/training-dock";
import { spawn } from "../src/pages/home/geography";

test("a metered aerial focus skips the arcade until a street visit and adjacent halls reuse it", async () => {
  const bytes = await Bun.file(
    new URL("../public/assets/furong-arcade.glb", import.meta.url),
  ).arrayBuffer();
  const browser = warmBrowser();
  const load = spyOn(transfer, "modelBytes").mockResolvedValue(bytes);
  try {
    browser.saveData(true);
    const camera = new PerspectiveCamera();
    const scene = new Scene();
    const installed = Promise.withResolvers<void>();
    const canvas = {
      setAttribute(_key: string, value: string) {
        if (value === "ready") installed.resolve();
        if (value === "error") installed.reject(new Error("Arcade installation failed"));
      },
    } as HTMLCanvasElement;
    const visit = landmarkVisits(scene, canvas, camera);
    const [x, z] = furongHouses[1];
    camera.position.set(x, 330, z);
    visit(x, z, () => true);
    expect(load).not.toHaveBeenCalled();
    camera.position.set(x + 30, 13, z);
    visit(camera.position.x, camera.position.z);
    await installed.promise;
    for (const [sx, sz] of furongHouses.slice(0, 3)) {
      camera.position.set(sx + 30, 14, sz);
      visit(camera.position.x, camera.position.z);
    }
    expect(load.mock.calls).toEqual([["furong-arcade.glb"]]);
    expect(scene.getObjectByName("furong-arcade")?.children.length).toBe(3);
  } finally {
    load.mockRestore();
    browser.restore();
  }
});

test("only approaching a nearby, still absent object starts speculation", () => {
  const sites = monumentSites();
  expect(nextModel(spawn.player.x, spawn.player.z, true, sites)).toBeUndefined();
  expect(nextModel(-986, -540, true, sites)).toBe("chen-jiageng.glb");
  expect(nextModel(-752, 210, true, sites)).toBe("luxun.glb");
  expect(nextModel(dockOrigin.x - 750, dockOrigin.z, true, [])).toBe("watersports.glb");
  expect(nextModel(dockOrigin.x - 750, dockOrigin.z, false, [])).toBeUndefined();
  expect(nextModel(dockOrigin.x - 500, dockOrigin.z, true, [])).toBeUndefined();
});

test("visiting one plaza leaves the other independent, even inside its speculative band", () => {
  const sites = monumentSites();
  for (const site of sites) {
    expect(nextModel(site.x, site.z, true, sites)).toBeUndefined();
    site.retryAt = Infinity;
    expect(nextModel(site.x, site.z, true, sites)).toBeUndefined();
    site.retryAt = 0;
  }
  sites[0]!.retryAt = Infinity;
  expect(nextModel(-986, -540, true, sites)).toBeUndefined();
  expect(nextModel(-752, 210, true, sites)).toBe("luxun.glb");
  sites[1]!.retryAt = 10000;
  expect(nextModel(-752, 210, true, sites)).toBeUndefined();
});

test("a teleport on a metered connection deselects the old approach before network recovery", () => {
  const browser = warmBrowser();
  const select = spyOn(transfer, "warmNearby");
  try {
    const { warm } = nearby(monumentSites());
    warm(1000, -711, -316, true, 1, false);
    browser.saveData(true);
    // The second visit happens inside the usual 300 ms polling interval.
    warm(1100, 488, 466, true, 2, false);
    expect(select.mock.calls).toEqual([["luxun.glb"], []]);
    browser.saveData(false);
    warm(1150, -986, -540, true, 3, false);
    expect(select.mock.calls.at(-1)).toEqual(["chen-jiageng.glb"]);
  } finally {
    select.mockRestore();
    browser.restore();
  }
});

test("resetting to the gate stops the last approach inside the polling interval", () => {
  const browser = warmBrowser();
  const select = spyOn(transfer, "warmNearby");
  try {
    const game = new Game();
    const { warm } = nearby(monumentSites());
    const visit = (now: number) =>
      warm(now, game.subject.x, game.subject.z, true, game.relocations, false);
    Object.assign(game.player, { x: -711, z: -316 });
    visit(1000);
    game.reset();
    visit(1016);
    expect(select.mock.calls).toEqual([["luxun.glb"], []]);
  } finally {
    select.mockRestore();
    browser.restore();
  }
});
