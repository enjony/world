import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { Game } from "../src/pages/home/game";
import registry from "../src/pages/home/reference-views.json" with { type: "json" };

test("landmarks open registered cameras and save a clean photo without moving the player", async ({
  page,
  context,
}, info) => {
  const state = new Game().snapshot();
  state.player.x += 0.5;
  state.visited = [0];
  const initial = await (await page.request.get("/api/save")).json();
  const seed = await page.request.put("/api/save", { data: { revision: initial.revision, state } });
  expect(seed.ok()).toBe(true);
  const saved = await (await page.request.get("/api/save")).json();
  await page.goto("/campus.html");
  const picker = page.locator("#places");
  await expect(picker).toBeEnabled();
  const options = await picker
    .locator("option")
    .evaluateAll((nodes) => nodes.map((node) => (node as HTMLOptionElement).value).filter(Boolean));
  expect(options).toHaveLength(15);
  const photo = page.getByRole("link", { name: /游戏取景/ });
  for (const id of options) {
    await picker.selectOption(id);
    await expect(photo).toBeVisible();
    const url = new URL((await photo.getAttribute("href"))!, page.url());
    expect(url.pathname).toBe("/");
    const place = url.searchParams.get("place") as keyof typeof registry;
    expect(Object.hasOwn(registry, place), id).toBe(true);
    expect(registry[place][Number(url.searchParams.get("angle")) - 1], id).toHaveLength(8);
  }
  await picker.selectOption("haiyun-teaching");
  const popup = context.waitForEvent("page");
  await photo.click();
  const view = await popup;
  const errors: string[] = [];
  view.on("pageerror", (error) => errors.push(error.message));
  await expect(view.locator("#save")).toBeEnabled();
  await expect(view.locator("#caption")).toContainText("2 / 6   海韵园一期教学与实验楼群");
  await expect(view.locator("#hud")).toBeHidden();
  await view.waitForFunction(
    () => !!window.game && performance.getEntriesByName("xmu-playable").length > 0,
  );
  const snapshot = () => view.evaluate(() => window.game.snapshot());
  expect(await snapshot()).toEqual(state);

  await view.mouse.move(490, 320);
  await view.mouse.down();
  await view.mouse.move(530, 330, { steps: 4 });
  await view.mouse.up();
  await view.mouse.wheel(0, -120);
  await expect(view.locator("#photoZoom")).toHaveValue("1.1");
  await view.screenshot({ path: info.outputPath("framed.png") });
  const download = view.waitForEvent("download");
  await view.locator("#savePhoto").click();
  const file = await download;
  expect(file.suggestedFilename()).toContain("海韵园一期教学与实验楼群");
  const path = info.outputPath("photo.png");
  await file.saveAs(path);
  const image = await readFile(path);
  expect(image.subarray(1, 4).toString()).toBe("PNG");
  expect(image.length).toBeGreaterThan(30000);
  await view.locator("#resetPhoto").click();
  await expect(view.locator("#photoZoom")).toHaveValue("1");
  await view.keyboard.press("ArrowRight");
  await expect(view.locator("#caption")).toContainText("3 / 6");
  await view.keyboard.press("ArrowLeft");
  await view.keyboard.press("f");
  expect(await snapshot()).toEqual(state);
  expect(await (await view.request.get("/api/save")).json()).toEqual(saved);
  await view.keyboard.press("Escape");
  await expect(view.locator("#hud")).toBeVisible();
  expect(await snapshot()).toEqual(state);
  await view.keyboard.press("f");
  await expect(view.locator("#flight")).toContainText("降落");
  expect(errors).toEqual([]);
  await view.close();
  await expect(picker).toHaveValue("haiyun-teaching");
});
