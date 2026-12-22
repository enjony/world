// With /campus.html served locally, run: node source-code/frontend-web-ux/tests/inspect-campus.mjs
import { chromium, expect } from "@playwright/test";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const web = join(root, "source-code/frontend-web-ux");
const out = resolve(process.argv[2] || join(root, "artifacts/rebuild/astra/inspection"));
const url = "http://127.0.0.1:" + (Number(process.env.CAMPUS_PORT) || 5396) + "/campus.html";
const py = process.env.PYTHON || join(root, ".agents/.venv/bin/python");
const python = existsSync(py) ? py : "python3";
const audit = join(root, ".agents/skills/city-sandbox-astra/scripts/frame_audit.py");
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const load = (path) => JSON.parse(readFileSync(path, "utf8"));
const write = (name, data) => writeFileSync(join(out, name), JSON.stringify(data, null, 2) + "\n");
const assets = join(web, "public/assets");
const { buildings } = load(join(root, "data/osm/white-layout.json"));
const landmarks = load(join(assets, "projections.json"));
const version = load(join(root, "models/manifest.json"));
const viewport = { width: 1440, height: 900 };
const file = (n) => String(n).padStart(4, "0") + ".png";

// OrbitControls angles in degrees from the south towards the east. Each
// bookmark is reset from the UI. The last vector is the desired focal point
// east/up/south, in metres, for a right-drag from the selected object's centre.
const plan = [
  ["白模 · 思明及海韵鸟瞰", "overview"],
  ["白模 · 垂直俯视", "plan"],
  ["彩色 · 思明及海韵鸟瞰", "overview"],
  ["芙蓉湖 · 临湖楼群", "lake"],
  ["群贤楼 · 广场与入口", "qunxian", -24, 22, 4, [-977, 9, -250]],
  ["群贤楼 · 后翼与连廊", "qunxian", 136, 39, 3, [-977, 10, -260]],
  ["图书馆 · 入口与双塔", "library", 12, 21, 3, [-834, 9, -450]],
  ["图书馆 · 东侧与背墙", "library", 139, 32, 2, [-834, 9, -482]],
  ["图书馆 · 后窗与楼梯间", "library", -175, 19, 3, [-834, 8, -502]],
  ["科学艺术中心 · 大台阶", "science", 60, 21, 3, [-661, 13, -135]],
  ["科学艺术中心 · 檐口与天窗", "science", -16, 46, 2, [-702, 13, -151]],
  ["科学艺术中心 · 后侧采光带", "science", -119, 22, 3, [-742, 10, -168]],
  ["艺术学院 · 临海题字墙", "art", 3, 20, 4, [489, 11, 437]],
  ["艺术学院 · 西侧台阶与内院", "art", -62, 43, 2, [475.8, 9, 412.6]],
  ["海韵公寓 · 沿街阳台", "haiyun-student", 30, 17, 2, [892, 10, -270]],
  ["海韵公寓 · 楼间道路", "haiyun-student", 108, 41, 0],
  ["海韵公寓 · 屋顶与楼距", "haiyun-student", 0, 82, -1],
  ["海韵北区 · 教工住宅", "haiyun-staff", -27, 26, 1, [1112, 21, -451]],
  ["海韵园 · 教学楼街角", "haiyun-teaching", 64, 21, 1, [906, 12, 486]],
  ["芙蓉一 · 俯视点选及后墙", "154987227", 23, 32, 1],
  ["芙蓉一 · 拱廊与街道", "154987227", -155, 28, 1],
];
const inputSHA256 = Object.fromEntries(
  [
    "public/assets/siming.glb",
    "public/assets/campus-white.glb",
    "public/assets/campus-site.glb",
    "src/campus/scenes.ts",
    "campus.html",
    "src/campus/main.ts",
    "src/campus/style.css",
    "tests/inspect-campus.mjs",
  ].map((p) => [p, digest(readFileSync(join(web, p)))]),
);
expect(inputSHA256["public/assets/siming.glb"]).toBe(version.glbSHA256);
const runId = digest(JSON.stringify([plan, viewport, inputSHA256, landmarks]));
const report = {
  url,
  viewport,
  deviceScaleFactor: 1,
  version: runId,
  inputSHA256,
  instances: version.instances,
  scope:
    "Independent stills via campus viewer controls. Angles are requested orbit azimuth from south towards east and elevation above horizontal. No app state injection. Static frames do not test motion, performance or photorealism.",
  frames: [],
  errors: [],
};
const manifest = { version: runId, sha256: {} };
const bounds = (points) => {
  const range = (i) => points.map((p) => p[i]);
  return [0, 1].map((i) => (Math.min(...range(i)) + Math.max(...range(i))) / 2);
};
const [centerX, centerZ] = bounds(buildings.flatMap((b) => b[2]));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, locale: "zh-CN" });
  report.browser = browser.version();
  page.on("pageerror", (error) => report.errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") report.errors.push(msg.text());
  });
  page.on("requestfailed", (req) => report.errors.push(req.url() + " " + req.failure()?.errorText));
  page.on("response", (resp) => {
    if (resp.status() >= 400) report.errors.push(resp.status() + " " + resp.url());
  });
  const whiteResponse = page.waitForResponse((r) => r.url().endsWith("/assets/campus-white.glb"));
  const modelResponse = page.waitForResponse((r) => r.url().endsWith("/assets/siming.glb"), {
    timeout: 90000,
  });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  const get = (id) => page.locator("#" + id);
  const click = (id) => get(id).click();
  await expect(get("places")).toBeEnabled({ timeout: 60000 });
  await expect(get("count")).toContainText("224");
  await expect(get("viewer")).toHaveAttribute("data-stage", "ready", { timeout: 60000 });
  report.servedWhiteSHA256 = digest(await (await whiteResponse).body());
  expect(report.servedWhiteSHA256).toBe(inputSHA256["public/assets/campus-white.glb"]);
  const box = await get("viewer").boundingBox();
  const cx = box.x + box.width / 2,
    cy = box.y + box.height / 2;
  const zoom = () =>
    get("scale").evaluate((e) => parseFloat(e.style.width) / parseFloat(e.textContent));
  const angle = () =>
    page
      .locator("#north svg")
      .evaluate((e) => (parseFloat(e.style.transform.slice(7)) * 180) / Math.PI);
  const rad = (x) => (x * Math.PI) / 180;
  const wrap = (x) => ((x + 540) % 360) - 180;
  async function drag(button, x, y, record) {
    const dx = Math.round(x),
      dy = Math.round(y);
    if (!dx && !dy) return;
    await page.mouse.move(cx - dx / 2, cy - dy / 2);
    await page.mouse.down({ button });
    await page.mouse.move(cx + dx / 2, cy + dy / 2, { steps: 2 });
    await page.mouse.up({ button });
    record.push([button, dx, dy]);
  }
  for (const [idx, [title, id, az, elev, level = 0, subject]] of plan.entries()) {
    const instructions = [];
    if (idx === 2) {
      await click("color");
      const response = await modelResponse;
      report.servedGlbSHA256 = digest(await response.body());
      expect(report.servedGlbSHA256).toBe(version.glbSHA256);
      await expect(get("color")).toHaveAttribute("aria-pressed", "true", { timeout: 60000 });
      await expect(get("viewer")).toHaveAttribute("data-stage", "ready", { timeout: 60000 });
    }
    if (["overview", "plan", "lake"].includes(id)) await click(id);
    else {
      const place = landmarks.find((row) => row.id === id);
      const osm = place ? place.osm_id : Number(id);
      const geometry = buildings.find((r) => r[0] === osm);
      const [x, z] = geometry ? bounds(geometry[2]) : [place.x, place.z];
      if (place) await get("places").selectOption(id);
      else {
        await click("plan");
        const scale = await zoom();
        const px = cx + (x - centerX) * scale,
          py = cy + (z - centerZ) * scale;
        await page.mouse.click(px, py);
        instructions.push(["click", px, py]);
      }
      await expect(get("detail")).toBeVisible();
      if (osm) await expect(get("osm")).toHaveText(String(osm));
      if (place) await expect(get("name")).toHaveText(place.name);
      await click("focus");
      const initial = (Math.atan2(0.68, Math.hypot(0.52, 1)) * 180) / Math.PI;
      await drag(
        "left",
        (wrap((await angle()) - az) * box.height) / 360,
        ((elev - initial) * box.height) / 360,
        instructions,
      );
      const actual = await angle();
      expect(Math.abs(wrap(actual - az))).toBeLessThan(1);
      if (subject) {
        const [tx, ty, tz] = subject;
        const a = rad(actual),
          e = rad(elev),
          m = await zoom(),
          h = geometry ? geometry[1] / 2 : 6;
        const dx = (tx - x) * Math.cos(a) - (tz - z) * Math.sin(a);
        const depth = (tx - x) * Math.sin(a) + (tz - z) * Math.cos(a);
        await drag(
          "right",
          -dx * m + 40 / 1.5 ** level,
          m * ((ty - h) / Math.tan(e) - depth),
          instructions,
        );
      }
      for (let j = 0; j < Math.abs(level); j++) await click(level > 0 ? "plus" : "minus");
    }
    await expect(get("status")).toBeHidden();
    await expect(get(idx < 2 ? "white" : "color")).toHaveAttribute("aria-pressed", "true");
    await page.mouse.move(8, 8);
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    const filename = file(idx + 1);
    const pixels = await page.screenshot({ path: join(out, filename), type: "png" });
    const hash = digest(pixels);
    expect(Object.values(manifest.sha256)).not.toContain(hash);
    manifest.sha256[filename] = hash;
    report.frames.push({
      filename,
      title,
      id,
      az,
      elev,
      level,
      subject,
      instructions,
      angle: await angle(),
      pixelsPerMeter: await zoom(),
      model: idx < 2 ? "white" : "color",
      selected: (await get("detail").isVisible()) ? await get("name").textContent() : null,
    });
    console.log(filename, title);
  }
  expect(report.errors).toEqual([]);
} finally {
  await browser.close();
  write("report.json", report);
}
write("manifest.json", manifest);
const result = JSON.parse(
  execFileSync(
    python,
    [
      audit,
      out,
      "--start",
      "1",
      "--end",
      String(plan.length),
      "--width",
      "1440",
      "--height",
      "900",
      "--manifest",
      join(out, "manifest.json"),
      "--version",
      runId,
    ],
    { encoding: "utf8" },
  ),
);
write("audit.json", result);
execFileSync(python, [
  "-c",
  `
from PIL import Image,ImageDraw,ImageFont,ImageStat
from pathlib import Path
import json,sys,os
folder=Path(sys.argv[1])
shots=json.loads((folder/"report.json").read_text())["frames"]
out=Image.new("RGB",(3*496,((len(shots)+2)//3)*350),"#f6f7f4")
d=ImageDraw.Draw(out)
f=ImageFont.truetype(os.getenv("SURVEY_FONT","/System/Library/Fonts/Hiragino Sans GB.ttc"),18)
metrics={}
for i,shot in enumerate(shots):
 im=Image.open(folder/shot["filename"]).convert("RGB")
 roi=im.crop((330,180,1250,760)).convert("L")
 st=ImageStat.Stat(roi)
 metrics[shot['filename']]={"center_mean_luma":round(st.mean[0],3),"center_stddev":round(st.stddev[0],3)}
 if st.stddev[0]<1: raise RuntimeError(f"Blank centre in {shot['filename']}")
 x=8+i%3*496
 y=7+i//3*350
 out.paste(im.resize((480,300),Image.Resampling.LANCZOS),(x,y))
 d.text((x,y+307),f"{i+1:02d}    {shot['title']}",fill="#154943",font=f)
out.save(folder/"preview.jpg",quality=93)
(folder/"metrics.json").write_text(json.dumps(metrics,indent=2))
`,
  out,
]);
console.log(result.verified, "frames verified", out);
