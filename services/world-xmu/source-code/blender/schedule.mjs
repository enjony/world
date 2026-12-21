// Evaluate the shared campus plan in metres. No renderer or screenshot is used.
// Emit elevations, lengths, floor outlines and profile control surfaces for bpy.
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
const vite = await createServer({
  configFile: false,
  plugins: [
    {
      name: "survey",
      resolveId(id) {
        if (id === "/survey.js") return id;
        if (id === "/master-relief.ts") return resolve("source-code/blender/master-relief.ts");
      },
      load(id) {
        if (id === "/survey.js") return "export {Scene, Color} from 'three'";
      },
    },
  ],
  root: resolve("source-code/frontend-web-ux"),
  server: {
    host: "127.0.0.1",
    port: 5367,
    strictPort: true,
    hmr: false,
    fs: {
      allow: [
        resolve("source-code/frontend-web-ux"),
        resolve("source-code/blender/master-relief.ts"),
        resolve("data/survey/terrain"),
        resolve("data/osm/white-layout.json"),
        resolve("data/survey/east-neighbors/footprints.json"),
        resolve("data/survey/haiyun-neighbors/footprints.json"),
        resolve("node_modules"),
      ],
    },
  },
  optimizeDeps: { include: ["three"] },
});
let browser;
try {
  await vite.listen();
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();
  await page.route("http://127.0.0.1:5367/", (r) =>
    r.fulfill({ contentType: "text/html", body: "<!doctype html><title>Campus plan</title>" }),
  );
  await page.goto("http://127.0.0.1:5367/");
  const chunks = [];
  await page.exposeFunction("appendPlan", (s) => chunks.push(s));
  await page.evaluate(async () => {
    const home = "/src/pages/home/";
    const { Game } = await import(home + "game.ts");
    const { buildWorld } = await import(home + "scenery.ts");
    const { Campus, cube, disk, roof, post, round, ridge } = await import(home + "campus.ts");
    const { map } = await import(home + "geography.ts");
    const { Scene, Color } = await import("/survey.js");
    const scene = new Scene();
    const parts = [],
      footprints = [],
      profiles = {},
      types = new Map([
        [cube, "block"],
        [roof, "roof"],
        [post, "post"],
        [disk, "disk"],
        [round, "round"],
        [ridge, "ridge"],
      ]);
    const tint = (v) => new Color(v).getHexString();
    scene.userData.recordFootprint = (lot, outline, z, height, color) =>
      footprints.push({ lot, outline, z, height, tint: tint(color) });
    scene.userData.recordLot = (lot, finish, shape, obj, color) => {
      let type = types.get(shape);
      if (!type) {
        type = "profile-" + types.size;
        const pos = shape.getAttribute("position");
        profiles[type] = {
          points: Array.from(pos.array),
          triangles: shape.index
            ? Array.from(shape.index.array)
            : Array.from({ length: pos.count }, (_, i) => i),
        };
        types.set(shape, type);
      }
      parts.push([
        lot,
        type,
        finish,
        tint(color),
        ...obj.position.toArray(),
        ...obj.scale.toArray(),
        ...obj.quaternion.toArray(),
      ]);
    };
    const { gates } = await import(home + "gates.ts");
    const lettering = [];
    const original = Campus.prototype.sign;
    Campus.prototype.sign = function (text, x, y, z, w, h, bg, fg, yaw = 0) {
      const p = this.project(x, z);
      if (
        (gates.some((g) => g.name === this.lot) ||
          this.lot.startsWith("艺术学院") ||
          this.lot.startsWith("厦门软件园") ||
          this.lot.startsWith("大南校门公交")) &&
        (bg === "transparent" || bg === "#00000000") &&
        fg !== "#63452d"
      ) {
        lettering.push({
          lot: this.lot,
          text: text.replaceAll(" ", ""),
          x: p.x,
          z: p.z,
          y: y + (this.base ?? 0),
          w,
          h,
          yaw: yaw + this.axis,
          fg,
        });
      }
      original.call(this, text, x, y, z, w, h, bg, fg, yaw);
    };
    buildWorld(scene, new Game(), true);
    Campus.prototype.sign = original;
    const { terrainHeight, grid } = await import("/master-relief.ts");
    const { eastPaths } = await import(home + "east-plan.ts");
    const { land, water, sand, fields } = map;
    const hill = [];
    for (let j = 0; j <= grid.rows; j += 2)
      for (let i = 0; i <= grid.cols; i += 2) {
        const x = grid.x + grid.step * i,
          z = grid.z + grid.step * j;
        hill.push([x, -z, terrainHeight(x, z) - 0.14]);
      }
    const routes = [
      ...map.roads.filter(([id]) => id !== 151338217).map(([, w, h, p]) => [w, p, h]),
      ...eastPaths.map((p) => [7.5, p, 0]),
    ];
    const tracks = routes.map(([w, p, h]) => [
      w,
      p.map(([x, z]) => [x, -z, h ? 7.6 : terrainHeight(x, z) + 0.075]),
    ]);
    const context = { hill, cols: grid.cols / 2 + 1, land, water, sand, fields, tracks };
    const text = JSON.stringify(
      {
        version: 1,
        lettering,
        gates: gates.map((g) => ({ ...g, base: terrainHeight(g.x, g.z) })),
        context,
        parts,
        profiles,
        footprints,
        buildings: map.buildings.map((x) => x[0]),
        passages: map.passages,
      },
      (k, v) => (typeof v === "number" ? Math.round(v * 1e7) / 1e7 : v),
    );
    for (let i = 0; i < text.length; i += 750000)
      await window.appendPlan(text.slice(i, i + 750000));
  });
  const text = chunks.join("");
  const plan = JSON.parse(text);
  console.log({
    parts: plan.parts.length,
    profiles: Object.keys(plan.profiles).length,
    extrusions: plan.footprints.length,
    lots: new Set(plan.parts.map((v) => v[0])).size,
  });
  writeFileSync(process.argv[2] || "artifacts/plan.json", text);
} finally {
  await browser?.close();
  await vite.close();
}
