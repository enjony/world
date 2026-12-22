// Serve campus.html first. CAMPUS_PORT=5396 node source-code/frontend-web-ux/tests/inspect-sandbox.mjs [output-directory]
import { chromium, expect } from "@playwright/test";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const web = join(root, "source-code/frontend-web-ux");
const out = resolve(process.argv[2] || join(root, "artifacts/rebuild/astra/sandbox-shots"));
const port = Number(process.env.CAMPUS_PORT || 5396);
const url = "http://127.0.0.1:" + port + "/campus.html?mode=sandbox";
const venv = join(root, ".agents/.venv/bin/python");
const python = process.env.PYTHON || (existsSync(venv) ? venv : "python3");
const audit = join(root, ".agents/skills/city-sandbox-astra/scripts/frame_audit.py");
const viewport = { width: 1440, height: 900 };
const settings = { viewport, deviceScaleFactor: 1, locale: "zh-CN" };
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const write = (name, data) => writeFileSync(join(out, name), JSON.stringify(data, null, 2) + "\n");
const registryFile = "src/pages/home/reference-views.json";
const registry = JSON.parse(readFileSync(join(web, registryFile), "utf8"));
const places = Object.keys(registry);
expect(places).toContain("思源谷 · 水上训练基地");

// Shot numbers are 1-based. Positive steps zoom in. Azimuth runs from south
// towards east. The orbit stays above ground even for the underground passage.
const details = {
  陈嘉庚铜像: { angle: 2, elevation: 23, steps: 3, trees: false, note: "像身与石座" },
  鲁迅广场: { angle: 4, elevation: 22, steps: 3, trees: false, note: "鲁迅石雕" },
  群贤楼群: { angle: 5, elevation: 33, trees: false, note: "后翼与连廊" },
  思明校区图书馆总馆: { angle: 3, elevation: 24, trees: false, note: "入口与双塔" },
  科学艺术中心: { angle: 2, azimuth: 138, elevation: 36, trees: false, note: "后侧屋面" },
  艺术学院: {
    angle: 1,
    elevation: 23,
    trees: false,
    note: "临海题字墙",
  },
  颂恩楼: { angle: 3, elevation: 24 },
  建南大会堂: { angle: 1, elevation: 24 },
  上弦场: { angle: 3, elevation: 60, steps: -1 },
  演武场: { angle: 2, elevation: 62 },
  芙蓉隧道西口: { elevation: 21, steps: 1, trees: false },
  芙蓉隧道东口: { elevation: 21, steps: 1, trees: false },
  芙蓉隧道内部: { angle: 2, azimuth: -34, elevation: 57, steps: -1, note: "山体剖开与西口" },
  凌云隧道: { angle: 2, steps: -1, trees: false },
  海韵学生住宿楼群: { angle: 1, azimuth: 46, elevation: 22, trees: false, note: "阳台与侧墙" },
  海韵园一期教学与实验楼群: { angle: 2, elevation: 26 },
  "思源谷 · 水上训练基地": { angle: 4, note: "龙舟" },
  海韵北区教工住宅: { angle: 2, elevation: 29 },
  五老峰: { angle: 2 },
  世茂双子塔: { angle: 2, elevation: 24 },
  环岛南路: { angle: 3, elevation: 55 },
  演武大桥: { angle: 1, steps: -2 },
};
const plan = [
  { title: "全景沙盘 · 全校鸟瞰", button: "overview" },
  { title: "湖区 · 芙蓉湖与嘉庚楼群", button: "lake" },
  {
    title: "海韵园 · 教学与实验区鸟瞰",
    place: "海韵园一期教学与实验楼群",
    angle: 1,
    steps: -1,
    elevation: 56,
  },
  ...places.map((place) => {
    const shot = details[place];
    return { title: shot?.note ? place + " · " + shot.note : place, place, angle: 1, ...shot };
  }),
];
for (const { place, angle } of plan)
  if (place) expect(registry[place]?.[angle - 1], place).toHaveLength(8);

const assets = ["siming.glb", "campus-site.glb", "projections.json"];
const inputs = [
  ...[...assets, "campus-white.glb"].map((file) => "public/assets/" + file),
  "../development-automation/campus-overview.ts",
  "campus.html",
  "src/campus/main.ts",
  "src/campus/models.ts",
  "src/campus/overview.ts",
  "src/campus/scenes.ts",
  "src/campus/style.css",
  "tests/inspect-sandbox.mjs",
  registryFile,
];
const hashInputs = () =>
  Object.fromEntries(inputs.map((file) => [file, sha(readFileSync(join(web, file)))]));
const inputSHA256 = hashInputs();
const auditSHA256 = sha(readFileSync(audit));
const version = sha(JSON.stringify({ inputSHA256, auditSHA256, settings, plan }));
const manifest = { version, sha256: {} };
const report = {
  version,
  url,
  ...settings,
  inputSHA256,
  auditSHA256,
  servedSHA256: {},
  expected: plan.length,
  scope:
    "Desktop UI stills. The sandbox uses orthographic cameras above ground. The tunnel bookmark automatically hides the mountain for inspection. Frame integrity checks do not measure likeness or motion.",
  frames: [],
  errors: [],
};
const degrees = (radians) => (radians * 180) / Math.PI;
const wrap = (angle) => ((angle + 540) % 360) - 180;

async function capture(browser) {
  report.browser = browser.version();
  const page = await browser.newPage(settings);
  const get = (id) => page.locator("#" + id);
  const click = (id) => get(id).click();
  const failed = (message) => report.errors.push(message);
  page.on("pageerror", (error) => failed(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") failed(msg.text());
  });
  page.on("requestfailed", (req) => failed(req.url() + " " + req.failure()?.errorText));
  // Hash the actual response before passing it through. Chrome can evict the
  // 38 MB site model from its inspector cache before all assets finish loading.
  await page.route("**/assets/*", async (route) => {
    const file = new URL(route.request().url()).pathname.slice(8);
    if (file === "campus-white.glb") failed("Unexpected white model on the sandbox route");
    if (!assets.includes(file)) return route.continue();
    const response = await route.fetch();
    report.servedSHA256[file] = sha(await response.body());
    await route.fulfill({ response });
  });
  page.on("response", (res) => {
    if (res.status() >= 400) failed(res.status() + " " + res.url());
  });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await expect(get("color")).toHaveAttribute("aria-pressed", "true", { timeout: 90000 });
  await expect(get("viewer")).toHaveAttribute("data-stage", "ready", { timeout: 90000 });
  await expect(get("places")).toBeEnabled({ timeout: 30000 });
  await expect(get("trees")).toBeVisible();
  await expect(get("cutaway")).toBeVisible();
  report.layers = await get("viewer").evaluate((el) => ({ ...el.dataset }));
  expect(Number(report.layers.treeInstances)).toBeGreaterThan(3000);
  // Five tree species and a crown-only mesh for the fixed Shangxian trunks.
  expect(Number(report.layers.treeBatches)).toBe(6);
  expect(Number(report.layers.mountainNodes)).toBe(2);
  await expect(get("browse")).toContainText(places.length + " 处实景");
  for (const file of assets) {
    expect(report.servedSHA256[file], file).toBe(inputSHA256["public/assets/" + file]);
  }
  await click("browse");
  const directory = get("scenes");
  const buttons = directory.getByRole("button");
  await expect(buttons).toHaveCount(places.length);
  expect((await buttons.allTextContents()).sort()).toEqual([...places].sort());
  await page.getByRole("button", { name: "关闭实景索引" }).click();
  const box = await get("viewer").boundingBox();
  const bearing = async () =>
    degrees(
      await page.locator("#north svg").evaluate((svg) => parseFloat(svg.style.transform.slice(7))),
    );
  const scale = () =>
    get("scale").evaluate((node) => parseFloat(node.style.width) / parseFloat(node.textContent));
  const link = async () => new URL(await get("photo").getAttribute("href"), url);

  for (const [i, shot] of plan.entries()) {
    const { place, angle, button, trees = true, steps = 0 } = shot;
    const commands = [];
    async function press(id) {
      await click(id);
      commands.push(id);
    }
    if ((await get("trees").getAttribute("aria-pressed")) !== String(trees)) await press("trees");
    if (button) {
      await press(button);
      await expect(get("detail")).toBeHidden();
    } else {
      await press("browse");
      await directory.getByRole("button", { name: place, exact: true }).click();
      commands.push(["scene", place]);
      await expect(get("name")).toHaveText(place);
      await expect(get("photo")).toBeVisible();
      await expect(get("cutaway")).toHaveAttribute(
        "aria-pressed",
        String(place === "芙蓉隧道内部"),
      );
      const views = registry[place];
      const first = Number((await link()).searchParams.get("angle"));
      expect(views[first - 1], place).toBeDefined();
      const forward = (angle - first + views.length) % views.length;
      const backward = views.length - forward;
      for (let j = 0; j < Math.min(forward, backward); j++)
        await press(forward <= backward ? "next" : "previous");
      await expect(get("angle")).toHaveText("机位 " + angle + " / " + views.length);
      const photo = await link();
      expect(photo.searchParams.get("place")).toBe(place);
      expect(photo.searchParams.get("angle")).toBe(String(angle));

      const [x, y, z, tx, ty, tz] = views[angle - 1];
      const initial = degrees(Math.atan2(x - tx, z - tz));
      expect(Math.abs(wrap((await bearing()) - initial)), place).toBeLessThan(0.1);
      if (shot.azimuth != null || shot.elevation != null) {
        const h = Math.hypot(x - tx, z - tz);
        const start = degrees(Math.atan2(Math.max(h * 0.8, y - ty), h));
        const dx = Math.round((wrap(initial - (shot.azimuth ?? initial)) * box.height) / 360);
        const dy = Math.round((((shot.elevation ?? start) - start) * box.height) / 360);
        const cx = box.x + box.width / 2,
          cy = box.y + box.height / 2;
        await page.mouse.move(cx - dx / 2, cy - dy / 2);
        await page.mouse.down();
        await page.mouse.move(cx + dx / 2, cy + dy / 2, { steps: 2 });
        await page.mouse.up();
        commands.push(["drag", dx, dy]);
        expect(Math.abs(wrap((await bearing()) - (shot.azimuth ?? initial))), place).toBeLessThan(
          1,
        );
      }
      await expect(get("detail")).toBeVisible();
      await expect(get("name")).toHaveText(place);
    }
    const before = await scale();
    for (let j = 0; j < Math.abs(steps); j++) await press(steps > 0 ? "plus" : "minus");
    const pixelsPerMeter = await scale();
    expect(pixelsPerMeter).toBeGreaterThan(0);
    expect(pixelsPerMeter).toBeCloseTo(Math.min(50, before * 1.5 ** steps), 2);
    await expect(get("status")).toBeHidden();
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await expect(get("color")).toHaveAttribute("aria-pressed", "true");
    await expect(get("white")).toHaveAttribute("aria-pressed", "false");
    await expect(get("trees")).toHaveAttribute("aria-pressed", String(trees));
    await page.mouse.move(8, 8);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
    const filename = String(i + 1).padStart(4, "0") + ".png";
    const png = await page.screenshot({ path: join(out, filename), type: "png" });
    manifest.sha256[filename] = sha(png);
    report.frames.push({
      filename,
      ...shot,
      trees,
      commands,
      bearing: await bearing(),
      pixelsPerMeter,
    });
    console.log(filename, shot.title);
  }
  expect(hashInputs()).toEqual(inputSHA256);
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  await capture(browser);
} catch (error) {
  report.errors.push(String(error));
} finally {
  await browser.close();
  write("report.json", report);
  write("manifest.json", manifest);
}

// Astra checks file continuity, dimensions, PNG decoding and the capture hashes.
// Keep its diagnostic JSON even when a run is incomplete.
const run = (args) => {
  const result = spawnSync(python, args, { encoding: "utf8" });
  if (result.error) throw result.error;
  if (result.stderr) process.stderr.write(result.stderr);
  if (!result.stdout) throw new Error("No inspection data from " + args[0]);
  return JSON.parse(result.stdout);
};
const verified = run([
  audit,
  out,
  "--start",
  "1",
  "--end",
  String(plan.length),
  "--width",
  String(viewport.width),
  "--height",
  String(viewport.height),
  "--manifest",
  join(out, "manifest.json"),
  "--version",
  version,
]);
write("audit.json", verified);
if (!verified.all_hashes_verified) {
  console.error(verified, report.errors);
  throw new Error("Incomplete sandbox capture. See audit.json and report.json");
}

// Inspect the central canvas independently of the buttons and labels. Identical
// centres with different place labels still count as a repeated frame.
const metrics = run([
  "-c",
  `
from PIL import Image,ImageDraw,ImageFont,ImageStat
from pathlib import Path
import hashlib,json,os,sys
folder = Path(sys.argv[1])
shots = json.loads((folder/"report.json").read_text())["frames"]
cols = 4
sheet = Image.new("RGB",(cols*416,((len(shots)+cols-1)//cols)*292),"#f8faf7")
draw = ImageDraw.Draw(sheet)
font = ImageFont.truetype(os.getenv("SURVEY_FONT","/System/Library/Fonts/Hiragino Sans GB.ttc"),17)
frames, seen, errors = {}, {}, []
for i,shot in enumerate(shots):
    name = shot["filename"]
    with Image.open(folder/name) as source:
        image = source.convert("RGB")
    centre = image.crop((350,190,1290,760))
    digest = hashlib.sha256(centre.tobytes()).hexdigest()
    gray = centre.convert("L")
    stat = ImageStat.Stat(gray)
    black = sum(gray.histogram()[:10])/(gray.width*gray.height)
    frames[name] = dict(centre_sha256=digest,mean=round(stat.mean[0],3),
                       stddev=round(stat.stddev[0],3),black_fraction=round(black,5))
    if digest in seen:
        errors.append(f"{name} repeats the canvas in {seen[digest]}")
    seen[digest] = name
    if black > 0.98 or stat.mean[0] < 5 or stat.stddev[0] < 1:
        errors.append(f"{name} dark or blank centre")
    x, y = 8 + i%cols*416, 8 + i//cols*292
    sheet.paste(image.resize((400,250),Image.Resampling.LANCZOS),(x,y))
    draw.text((x,y+256),f"{i+1:02d}    {shot['title']}",fill="#154943",font=font)
sheet.save(folder/"preview.jpg",quality=92)
print(json.dumps(dict(frames=frames,errors=errors)))
`,
  out,
]);
write("metrics.json", metrics.frames);
report.errors.push(...metrics.errors);
report.previewSHA256 = sha(readFileSync(join(out, "preview.jpg")));
write("report.json", report);
expect(verified.verified).toBe(plan.length);
expect(report.errors).toEqual([]);
console.log(verified.verified, "desktop frames verified", out);
