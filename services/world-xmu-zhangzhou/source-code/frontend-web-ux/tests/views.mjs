// Fixed ground and orbit poses. The walk is drawn by the normal renderer.
// Keep the images private and compare summaries before opening full frames.
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { mkdir, mkdtemp, writeFile, rm } from "node:fs/promises";
import { parseArgs } from "node:util";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { profile } from "./profile.mjs";
import { verifyReflections } from "./reflections.mjs";

const { values } = parseArgs({
  options: {
    out: { type: "string" },
    seed: { type: "string", default: "517" },
    small: { type: "boolean" },
    profile: { type: "boolean" },
  },
});
const seed = Number(values.seed);
if (!Number.isSafeInteger(seed)) throw Error("Pass an integer seed");
const root = fileURLToPath(new URL("../../../", import.meta.url));
const out = values.out ? resolve(values.out) : await mkdtemp(join(tmpdir(), "zz-views-"));
const scratch = await mkdtemp(join(tmpdir(), "zz-inspect-"));
const viewport = values.small ? { width: 844, height: 390 } : { width: 1152, height: 720 };
const { width, height } = viewport;
await mkdir(out, { recursive: true });
const server = await createServer({
  root: resolve(root, "source-code/frontend-web-ux"),
  configFile: false,
  envFile: false,
  appType: "mpa",
  cacheDir: scratch,
  server: { host: "127.0.0.1", port: 0, fs: { allow: [root, scratch] }, hmr: false },
});
let browser;
const errors = [];
try {
  await server.listen();
  const url = server.resolvedUrls.local[0];
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => errors.push(e.toString()));
  page.on("console", (msg) => {
    if (msg.type() === "error" || /INVALID_OPERATION|INVALID_VALUE/.test(msg.text()))
      errors.push(msg.text().slice(0, 400));
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  await page.route("**/*", (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
  await page.goto(
    url + "tests/inspect.html?walk&evening&seed=" + seed + (values.small ? "&small" : ""),
  );
  await page.waitForFunction(() => !!window.inspect);
  const result = {
    browser: browser.version(),
    seed,
    viewport,
    small: !!values.small,
    frames: {},
    flicker: {},
  };
  const poses = await page.evaluate(async () => {
    const { places } = await import("/src/places.ts");
    const { Journey } = await import("/src/journey.ts");
    const { Navigation } = await import("/src/navigation.ts");
    const { land, trees, renderer, info } = window.tourWorld;
    info.autoReset = false;
    const route = new Journey(new Navigation(land, trees));
    const poses = {};
    for (const place of places) {
      if (!route.moveTo(place)) throw Error("Unreachable " + place.id);
      poses[place.id] = { ...route.eye };
    }
    if (renderer.getPixelRatio() !== 1) throw Error("Unexpected viewport scaling");
    return poses;
  });
  const views = {
    ...poses,
    footbridge: { x: -46, y: 1.68, z: -276.25, yaw: 1.088, pitch: -0.012, fov: 60 },
    boardwalk: { x: -191.9, y: 1.68, z: -331.3, yaw: 1.396, pitch: -0.095, fov: 58 },
    shoreline: { x: -183, y: 1.68, z: -309, yaw: 2.397, pitch: -0.04, fov: 62 },
    lakefront: { x: -169, y: 2.55, z: -294.4, yaw: 2.67, pitch: 0.03, fov: 58 },
    plinth: { x: -6.2, y: 1.68, z: 133, yaw: 0.25, pitch: 0.12, fov: 48 },
    near: { x: -7.22, y: 1.68, z: 157.8, yaw: -0.34, pitch: 0.33, fov: 65 },
    ridge: { x: -27, y: 1.68, z: 49, yaw: 0.48, pitch: 0.43, fov: 56 },
    far: { x: -81, y: 127, z: 367, yaw: 0.2, pitch: -0.358, fov: 57 },
  };
  for (let i = 0; i < 4; i++) {
    const a = 0.67 + (i * Math.PI) / 2;
    views["orbit" + i] = {
      x: Math.sin(a) * 152,
      y: 76,
      z: Math.cos(a) * 152 - 43,
      yaw: -a,
      pitch: -0.352,
      fov: 53,
    };
  }
  async function capture(name, frame, layer = "scene", dusk = 0, nudge = 0) {
    const shot = await page.evaluate(
      ({ frame, layer, dusk, nudge }) => {
        const w = window.tourWorld,
          p = w.perspective,
          s = w.scene;
        const hemi = s.children.find((c) => c.isHemisphereLight);
        // A uniform material would fill the whole alpha-tested leaf cards.
        // Omit foliage and the sky dome in structural clay inspections.
        const clay = layer.startsWith("clay");
        const hidden = [];
        const previous = hemi.visible;
        if (clay) {
          if (layer === "clay-sun") hemi.visible = false;
          s.traverse((obj) => {
            if (
              !obj.isMesh ||
              (!obj.name.startsWith("grove-") &&
                obj.geometry.type !== "SphereGeometry" &&
                obj.material?.side !== 1)
            )
              return;
            hidden.push([obj, obj.layers.mask]);
            obj.layers.disableAll();
          });
        }
        if (nudge) p.setViewOffset(innerWidth, innerHeight, nudge, 0, innerWidth, innerHeight);
        w.info.reset();
        // All captures freeze the flag, wind, and water at the same phase.
        const data = window.inspect({
          frame,
          layer: clay ? "clay" : layer,
          capture: true,
          dusk,
          t: 1.25,
        });
        if (nudge) p.clearViewOffset();
        for (const [obj, mask] of hidden) obj.layers.mask = mask;
        hemi.visible = previous;
        return data;
      },
      { frame, layer, dusk, nudge },
    );
    if (errors.length) throw Error(errors.join("\n"));
    const file = name + ".png";
    const bytes = Buffer.from(shot.image.split(",")[1], "base64");
    const img = sharp(bytes).removeAlpha();
    const meta = await img.metadata();
    if (meta.width !== width || meta.height !== height || shot.stats.triangles < 1000)
      throw Error("Invalid capture " + file);
    const pixels = await img.raw().toBuffer();
    let sum = 0,
      ss = 0,
      local = 0,
      black = 0,
      clipped = 0;
    const luma = new Uint8Array(width * height);
    for (let i = 0, k = 0; i < pixels.length; i += 3, k++) {
      const y = (54 * pixels[i] + 183 * pixels[i + 1] + 19 * pixels[i + 2]) >> 8;
      luma[k] = y;
      sum += y;
      ss += y * y;
      if (y < 8) black++;
      if (y > 249) clipped++;
      if (k % width) local += Math.abs(y - luma[k - 1]);
    }
    const n = luma.length,
      mean = sum / n;
    const sd = Math.sqrt(ss / n - mean * mean);
    if (sd < 5 || !Number.isFinite(sd)) throw Error("Flat image " + file);
    result.frames[name] = {
      file,
      frame,
      layer,
      t: 1.25,
      dusk,
      nudge,
      mean,
      sd,
      black: black / n,
      clipped: clipped / n,
      adjacent: local / n,
      draw: shot.stats,
      memory: shot.memory,
    };
    await writeFile(join(out, file), bytes);
    return luma;
  }
  const sweep = [
    "gate",
    "near",
    "library",
    "arcade",
    "ridge",
    "mirror",
    "lotus",
    "footbridge",
    "shoreline",
    "far",
    "orbit0",
    "orbit1",
    "orbit2",
    "orbit3",
  ];
  for (const [name, frame] of Object.entries(views)) {
    const a = await capture(name, frame);
    if (!sweep.includes(name)) continue;
    const b = await capture(name + "-offset", frame, "scene", 0, 0.3);
    let total = 0,
      sharpChanges = 0;
    for (let i = 0; i < a.length; i++) {
      const delta = Math.abs(a[i] - b[i]);
      total += delta;
      if (delta > 64) sharpChanges++;
    }
    result.flicker[name] = { delta: total / a.length, over64: sharpChanges / a.length };
    if (!total) throw Error("Camera displacement did not apply");
    await capture(name + "-clay", frame, "clay");
    if (["gate", "library", "arcade", "lotus"].includes(name)) {
      const layers = ["base", "clay-sun", "shell"];
      if (!values.small) layers.push("unfiltered", "contact");
      for (const layer of layers) await capture(name + "-" + layer, frame, layer);
      await capture(name + "-evening", frame, "scene", 1);
    }
  }
  await capture("lakefront-evening", views.lakefront, "scene", 1);
  result.reflections = await verifyReflections(page, poses);
  if (errors.length) throw Error(errors.join("\n"));
  if (values.profile) {
    const measurements = await profile(page, poses, !!values.small);
    if (errors.length) throw Error(errors.join("\n"));
    await writeFile(
      join(out, "profile.json"),
      JSON.stringify({ ...measurements, browser: browser.version(), seed }, null, 2) + "\n",
    );
    console.log(
      measurements.records.length,
      "frame profiles at",
      measurements.drawingBuffer.join("×"),
    );
  }
  await writeFile(join(out, "views.json"), JSON.stringify(result, null, 2) + "\n");
  console.log(
    Object.keys(poses).length,
    "arrivals,",
    Object.keys(result.frames).length,
    "frames,",
    sweep.length,
    "subpixel pairs in",
    out,
  );
  console.log(
    "Largest fraction changing by >64 luma levels:",
    Object.entries(result.flicker).sort((a, b) => b[1].over64 - a[1].over64)[0],
  );
} finally {
  await browser?.close();
  await server.close();
  await rm(scratch, { recursive: true, force: true });
  if (errors.length) console.error(errors.slice(0, 4));
}
