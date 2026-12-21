// Run from the repository root after bun run build. No image is sent to the game.
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, mkdirSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
const root = import.meta.dirname;
const catalog = JSON.parse(readFileSync(join(root, "sources.json"), "utf8"));
const manifest = JSON.parse(readFileSync(join(root, "../models/manifest.json"), "utf8"));
const portraits = process.argv.includes("--portraits");
const filter = new RegExp((portraits ? process.argv[3] : process.argv[2]) || ".");
const port = process.env.CAPTURE_PORT || "5357";
const origin = "http://127.0.0.1:" + port;
const dir = mkdtempSync(join(tmpdir(), "siming-capture-"));
const server = spawn("bun", ["run", "source-code/backend-service/index.ts"], {
  env: { ...process.env, PORT: port, WORLD_XMU_DATA_DIRECTORY: dir, HOST: "127.0.0.1" },
  stdio: "inherit",
});
let browser;
try {
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw Error("Capture server stopped");
    if (
      await fetch(origin + "/api/health")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await new Promise((r) => setTimeout(r, 100));
  }
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" || /GL_INVALID|Shader Error/i.test(msg.text()))
      errors.push(msg.text());
  });
  await page.goto(
    origin +
      "/?quality=high" +
      (portraits || Number(process.env.SHOT_SIZE) >= 3000 ? "&still=4k" : ""),
  );
  await page.waitForFunction(
    () =>
      performance.getEntriesByName("xmu-playable").length &&
      document.getElementById("world").dataset.materials === "ready" &&
      document.getElementById("world").dataset.monuments === "ready",
  );
  const parts = await page.locator("#world").getAttribute("data-building-parts");
  if (Number(parts) !== manifest.instances)
    throw new Error("The release and the Blender master have different part counts.");
  console.log("Loaded architectural instances", parts);
  await page.locator("#pause").click();
  await page.locator("#photos").click();
  await page.addStyleTag({
    content: "#viewfinder,#hud,#status,#notice {visibility:hidden !important} ",
  });
  await page.waitForTimeout(850);
  const frame = () =>
    page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
          ),
        ),
    );
  if (portraits) {
    const folder = join(process.cwd(), "artifacts", "portraits");
    mkdirSync(folder, { recursive: true });
    await page.setViewportSize({ width: 3072, height: 4096 });
    for (const [scene, name] of [
      ["鲁迅石雕 · 面部", "luxun"],
      ["陈嘉庚铜像 · 面部", "chen-jiageng"],
    ]) {
      await page.locator("#placeStudy").selectOption({ label: scene }, { force: true });
      await page.waitForFunction(() => {
        const canvas = document.querySelector("#world");
        return canvas.width === 3072 && canvas.height === 4096;
      });
      await frame();
      if (errors.length) throw Error(errors.join("\n"));
      const file = join(folder, name + "-web.png");
      await page.screenshot({ path: file + ".partial", type: "png" });
      renameSync(file + ".partial", file);
      console.log("3072 × 4096", file);
    }
  }
  let shots = 0;
  for (const row of portraits ? [] : catalog) {
    if (!filter.test(row.key) && !filter.test(row.scene)) continue;
    const angle = Number(row.file.split("/").pop().split(".")[0]) - 1;
    const ratio = row.width / row.height;
    const long = Number(process.env.SHOT_SIZE || 1440);
    const width = Math.round(Math.min(long, long * ratio)),
      height = Math.round(width / ratio);
    await page.setViewportSize({ width, height });
    await page.evaluate(
      ({ scene, angle, mode }) => {
        const picker = document.getElementById("placeStudy");
        picker.value = scene;
        if (!picker.value) throw Error("Missing " + scene);
        picker.dispatchEvent(new Event("change"));
        for (let i = 0; i < angle; i++) document.getElementById("nextView").click();
        if (document.getElementById("lightStudy").selectedIndex !== mode)
          throw Error("Camera manifest mismatch");
      },
      { scene: row.scene, angle, mode: row.camera[7] },
    );
    if (row.scene.includes("水上训练基地") || row.scene.includes("情人谷"))
      await page.waitForFunction(
        () => document.getElementById("world").dataset.watersports === "ready",
      );
    await frame();
    if (errors.length) throw new Error(errors.slice(0, 3).join("\n"));
    const file = join(root, row.render);
    mkdirSync(dirname(file), { recursive: true });
    await page.screenshot({ type: "jpeg", quality: 96, path: file + ".partial" });
    renameSync(file + ".partial", file);
    shots++;
    if (shots % 10 === 0) console.log(shots, row.key, row.render);
  }
  if ((!portraits && !shots) || errors.length) throw Error(JSON.stringify(errors));
  console.log(portraits ? "2 portrait renders saved" : shots + " photos saved", dir);
} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
}
