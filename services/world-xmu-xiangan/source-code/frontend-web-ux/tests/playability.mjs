// Extended, repeatable journeys in an isolated profile. No server writes.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import sharp from "sharp";
const base = process.env.XIANGAN_BASE_URL || "http://127.0.0.1:3023";
const out = process.env.XIANGAN_TEST_OUTPUT || (await mkdtemp(join(tmpdir(), "xiang-play-")));
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 1120, height: 680 },
  deviceScaleFactor: 1,
});
page.setDefaultTimeout(22000);
const errors = [],
  checks = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 240));
});
page.on("response", (r) => {
  if (r.status() >= 400) errors.push([r.url(), r.status()]);
});
page.on("requestfailed", (r) => errors.push([r.url(), r.failure()?.errorText]));
// Exercise the copy fallback without writing to a workstation clipboard.
await page.addInitScript(() => {
  Object.defineProperty(navigator, "clipboard", { value: undefined });
  const play = OscillatorNode.prototype.start;
  window.notes = [];
  OscillatorNode.prototype.start = function (...args) {
    window.notes.push(this.frequency.value);
    return play.apply(this, args);
  };
});
const data = (k) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), k);
const pose = () => data("xmu-xiangan:route:v1");
const state = () => page.evaluate(() => ({ ...document.body.dataset }));
const press = (k) => page.keyboard.press(k);
const hold = async (k, ms) => {
  await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  await page.keyboard.up(k);
};
const click = (id) => page.click("#" + id);
const button = (name) => page.getByRole("button", { name, exact: true }).click();
const wait = (selector) => page.waitForSelector(selector);
const scene = async (n) => {
  await wait('body[data-ready][data-scene="' + n + '"]:not([data-busy])');
};
// Exercise both listener registration orders, with both scenes cached on
// the second round. Each M press must produce exactly one history entry.
async function roundTrip() {
  const before = await pose();
  for (const next of ["sandbox", "game", "sandbox", "game"]) {
    const count = await page.evaluate(() => history.length);
    await press("m");
    await scene(next);
    assert.equal(await page.evaluate(() => history.length), count + 1);
  }
  assert.deepEqual(await pose(), before);
}
async function shot(id) {
  await page.waitForTimeout(190);
  const file = join(out, id + ".png");
  await page.screenshot({ path: file });
  const stats = await sharp(file).stats();
  assert(
    stats.channels.some((c) => c.stdev > 16),
    id + " must have visible contrast",
  );
  const r = {
    id,
    scene: await state(),
    position: await pose(),
    location: await page.innerText("#where"),
    status: await page.innerText("#status"),
  };
  checks.push(r);
  console.log(id, r.scene.scene, r.scene.camera, r.scene.mode);
}
async function download(action, name) {
  const [file] = await Promise.all([page.waitForEvent("download"), action()]);
  const target = join(out, name + ".jpg");
  await file.saveAs(target);
  const meta = await sharp(await readFile(target)).metadata();
  assert.equal(meta.format, "jpeg");
  assert(meta.width > 700 && meta.height > 430);
  assert((await sharp(target).stats()).channels[0].stdev > 16);
}
async function drag(x, y, u, v) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(u, v, { steps: 8 });
  await page.mouse.up();
}
async function link() {
  await click("share");
  const input = page.locator("dialog[open] input[readonly]");
  const url = new URL(await input.inputValue());
  await click("close");
  assert.equal(url.origin, base);
  return url;
}
const camera = (url) => url.searchParams.get("camera").split(",").map(Number);
try {
  console.log("Playability", browser.version(), base, out);
  await page.goto(base + "/sky_view");
  await scene("whitebox");
  await shot("map-default");
  await download(() => click("aerial"), "white-first");
  await click("sandbox");
  await scene("sandbox");
  await click("whitebox");
  await scene("whitebox");
  await download(() => click("aerial"), "white-again");
  const photo = async (name) =>
    sharp(join(out, name + ".jpg"))
      .raw()
      .toBuffer();
  const first = await photo("white-first"),
    again = await photo("white-again");
  assert.equal(first.length, again.length);
  const change = first.reduce((sum, v, i) => sum + Math.abs(v - again[i]), 0) / first.length;
  console.log("Whitebox mean channel change", change);
  assert(change < 0.12, "Returning to the same white model should preserve all road materials");
  await page.locator("#markers button:visible").filter({ hasText: "图书馆" }).first().click();
  await wait("#card");
  assert.match(await page.innerText("#cardName"), /德旺/);
  await click("dismiss");
  await click("fit");
  await click("search");
  await button("宿舍");
  assert((await page.locator("dialog .list button").count()) > 5);
  await button("全部");
  await page.locator("dialog input").fill("383086");
  await press("Enter");
  assert.match(await page.innerText("#cardName"), /德旺图书馆/);
  const choices = [];
  for (let k = 0; k < 4; k++) {
    choices.push((await link()).searchParams.get("camera"));
    await shot("library-angle-" + k);
    await click("angle");
  }
  assert.equal(new Set(choices).size, 4);
  await click("dismiss");
  await click("layers");
  await click("labels");
  await page.waitForFunction(
    () => !document.querySelectorAll("#markers button:not(#me):not([hidden])").length,
  );
  await click("layers");
  await page.mouse.click(566, 341);
  await wait("#card");
  assert.match(await page.innerText("#cardName"), /德旺图书馆/);
  await click("sandbox");
  await scene("sandbox");
  await wait('body[data-detail="ready"]');
  await click("layers");
  await click("trees");
  await click("contours");
  await click("layers");
  await shot("relief");
  await click("layers");
  await click("contours");
  await click("layers");
  await click("angle");
  await drag(593, 258, 697, 274);
  const angled = await link();
  assert.equal(angled.searchParams.get("layers"), "000");
  await click("whitebox");
  await scene("whitebox");
  assert.deepEqual(camera(await link()), camera(angled));
  await page.goBack();
  await scene("sandbox");
  await page.goForward();
  await scene("whitebox");
  await page.goto(angled.href);
  await scene("sandbox");
  await wait("#card");
  assert.deepEqual(camera(await link()), camera(angled));
  await download(() => click("aerial"), "export-map");
  await click("fit");
  await click("pan");
  const before = camera(await link());
  await drag(654, 313, 726, 358);
  const panned = camera(await link());
  assert.notDeepEqual(panned.slice(3), before.slice(3));
  await click("rotate");
  await drag(680, 300, 745, 270);
  const rotated = camera(await link());
  assert.notDeepEqual(rotated.slice(0, 3), panned.slice(0, 3));
  await page.mouse.wheel(0, -100);
  await page.waitForTimeout(300);
  const wheel = camera(await link());
  assert.notDeepEqual(wheel, rotated);
  await click("plus");
  await click("minus");
  await press("v");
  await press("n");
  await page.waitForFunction(() => document.querySelector("#top").innerText === "3D");
  await press("c");
  const located = camera(await link());
  assert(Math.abs(located[3] + 50) < 0.1 && Math.abs(located[5] - 350) < 0.1);
  await page.mouse.click(592, 358);
  await wait("#card");
  assert.match(await page.innerText("#cardKind"), /自选落点/);
  await shot("selected-point");
  assert.equal(await pose(), null);
  await click("land");
  await scene("game");
  await wait('body[data-camera="third"]');
  assert.equal((await pose()).mode, "walk");
  await press("m");
  await scene("sandbox");
  await click("start");
  await scene("game");
  await wait('body[data-camera="third"][data-actor="egret"]');
  const start = await pose();
  assert.equal(start.z, 350);
  await shot("walk-day");
  await roundTrip();
  await click("sound");
  await page.waitForFunction(() => window.notes.length >= 2);
  const compass = () => page.locator("#radar").evaluate((c) => c.toDataURL());
  const north = await compass();
  await drag(650, 343, 755, 348);
  await page.waitForTimeout(180);
  assert((await pose()).yaw > 0.4);
  assert.notEqual(await compass(), north);
  await press("c");
  assert(Math.abs((await pose()).yaw) < 0.05);
  await press("Space");
  await page.waitForTimeout(210);
  await shot("jump");
  assert(await page.evaluate(() => window.notes.length > 2));
  await page.waitForTimeout(850);
  await press("t");
  await shot("walk-evening");
  await press("t");
  await press("h");
  await wait("dialog[open]");
  await hold("w", 250);
  assert.equal((await pose()).z, start.z);
  await button("蓝羽机甲");
  await button("流畅 · 60 帧");
  await button("继续漫游");
  await wait('body[data-camera="third"][data-actor="lanyu"]');
  assert.equal(await data("xiangan:rate"), 60);
  await wait('body[data-detail="ready"]');
  await shot("costume");
  await page.reload();
  await scene("game");
  await wait('body[data-actor="lanyu"]');
  await roundTrip();
  await press("j");
  await button("乘观光车");
  await wait('body[data-journey="shuttle"]');
  await page.waitForFunction(() => document.getElementById("task").textContent.includes("已到站"));
  await shot("shuttle-stop");
  await click("depart");
  await page.waitForFunction(() =>
    document.getElementById("task").textContent.includes("林荫道 · 已到站"),
  );
  await click("leave");
  assert.equal((await pose()).mode, "walk");
  assert(Math.abs((await pose()).z - 250) < 3);
  await shot("alight");
  await press("m");
  await scene("sandbox");
  await page.selectOption("#site", { label: "德旺图书馆" });
  await click("guide");
  await scene("game");
  await page.waitForFunction(() =>
    document.getElementById("task").textContent.includes("步行指引"),
  );
  await press("g");
  await hold("w", 1500);
  assert((await pose()).z < 247);
  await shot("route");
  const midway = await pose();
  await press("m");
  await scene("sandbox");
  await click("locate");
  await page.waitForFunction(() =>
    document.getElementById("courseLine").getAttribute("d")?.includes("L"),
  );
  assert.equal(await page.innerText("#resume"), "继续指路");
  await shot("line");
  await click("whitebox");
  await scene("whitebox");
  assert.deepEqual(await pose(), midway);
  await press("m");
  await scene("game");
  await wait('body[data-journey="guide"]');
  assert.deepEqual(await pose(), midway);
  await hold("w", 450);
  assert((await pose()).z < midway.z);
  await press("m");
  await scene("sandbox");
  await page.selectOption("#site", { label: "德旺图书馆" });
  await click("land");
  await scene("game");
  await hold("w", 4650);
  await wait("#door");
  assert.equal((await state()).indoor, "false");
  await shot("glass-closed");
  await press("r");
  await wait('body[data-door="open"]');
  await hold("w", 2100);
  await wait('body[data-indoor="true"]');
  const room = await pose();
  await wait('body[data-detail="ready"]');
  await shot("reading-room");
  await page.reload();
  await scene("game");
  await wait('body[data-indoor="true"]');
  assert.deepEqual(await pose(), room);
  await press("v");
  await wait('body[data-camera="first"]');
  await shot("reading-first");
  await press("p");
  await wait("dialog[open] img");
  await download(() => button("保存图片"), "postcard");
  await button("我的相册");
  assert.equal(await page.locator("#content .album img").count(), 1);
  await shot("album");
  await button("返回漫游");
  const log = await data("xiangan:progress-v1");
  assert(log.stamps.includes("383086") && log.photos.includes("383086"));
  await press("v");
  await press("j");
  await button("南门计时");
  await wait('body[data-journey="race"]');
  await press("f");
  await wait('body[data-mode="fly"]');
  assert(!(await state()).journey);
  assert.equal((await data("xiangan:progress-v1")).best, null);
  await press("j");
  await button("南门计时");
  await wait('body[data-journey="race"]');
  await press("h");
  await wait("dialog[open]");
  await page.waitForTimeout(1120);
  await button("继续漫游");
  await shot("race-start");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  await page.waitForSelector("dialog[open]", { timeout: 60000 });
  await page.keyboard.up("w");
  await page.keyboard.up("Shift");
  assert.match(await page.innerText("#sheetTitle"), /抵达德旺图书馆/);
  const best = (await data("xiangan:progress-v1")).best;
  assert(best > 0 && best < 48);
  await shot("race-finish");
  await button("再跑一次");
  await wait('body[data-journey="race"]');
  assert.equal((await pose()).z, 350);
  await click("cancelTask");
  await page.reload();
  await scene("game");
  assert.equal((await data("xiangan:progress-v1")).best, best);
  await shot("after-restart");
  assert.deepEqual(errors, []);
  console.log("PASS", best, checks.length);
} catch (e) {
  console.error(e);
  console.error(await state(), await pose(), errors);
  await page.screenshot({ path: join(out, "failure.png") });
  process.exitCode = 1;
} finally {
  await browser.close();
  await writeFile(join(out, "evidence.json"), JSON.stringify({ base, checks, errors }, null, 2));
}
