// Run from the repository root with node source-code/blender/building-collision.mjs
// Add --check to recapture the game obstacles and verify the saved GLB and report.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium } from "@playwright/test";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const root = fileURLToPath(new URL("../../", import.meta.url));
const home = "source-code/frontend-web-ux/src/pages/home/";
const output = "models/building-collision.glb";
const report = "artifacts/rebuild/astra/building-physics.json";
const read = (path) => readFileSync(resolve(root, path));
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const source = {
  "source-code/blender/building-collision.mjs": sha(
    read("source-code/blender/building-collision.mjs"),
  ),
};
function load(path) {
  const data = read(path);
  source[path] = sha(data);
  return JSON.parse(data);
}
const layout = load("data/osm/white-layout.json");
const osm = load("data/osm/siming.json");
const manifest = load("models/manifest.json");
const white = load("models/white-manifest.json");
assert.equal(source["data/osm/white-layout.json"], white.layout);
assert.equal(source["data/osm/siming.json"], white.source);
assert.equal(white.layout, manifest.whiteLayoutSHA256);
assert.equal(white.source, manifest.sourceSHA256);

async function capture() {
  // Bundle the same TypeScript modules and JSON as the game. No server, build
  // outputs or source patches. Canvas textures are created in a temporary tab.
  const { outputFiles, metafile } = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
      export {Game} from "./game";
      export {gates,gatePoint} from "./gates";
      export {artsCourt,artsSteps,artsWalk} from "./arts-plan";
      export {buildWorld} from "./scenery";
      export {Campus} from "./campus";
      export {map,inside,edgeDistance,span} from "./geography";
      export {terrainHeight,tunnelZ} from "./relief";
      export {Scene} from "three";
    `,
      resolveDir: resolve(root, home),
      loader: "ts",
    },
    bundle: true,
    keepNames: true,
    format: "iife",
    globalName: "siming",
    write: false,
    metafile: true,
    target: "es2022",
  });
  for (const file of Object.keys(metafile.inputs).sort())
    if (file.startsWith("source-code/") || file.startsWith("data/")) source[file] = sha(read(file));
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage();
    await page.route("**/*", (route) => route.abort());
    await page.addScriptTag({ content: outputFiles[0].text });
    return await page.evaluate((tests) => {
      const { Game, buildWorld, Campus, map, Scene, terrainHeight } = globalThis.siming;
      const game = new Game();
      const tags = new WeakMap();
      const ways = new Map(map.buildings.map(([id, , p]) => [p, String(id)]));
      const solid = Campus.prototype.solid;
      Campus.prototype.solid = function (...args) {
        const n = game.obstacles.length;
        solid.apply(this, args);
        const item = game.obstacles[n];
        if (!item || game.obstacles.length !== n + 1) throw Error("Unexpected Campus.solid result");
        const lot = this.lot || this.outside?.lot || "";
        const caller = new Error().stack.split("\n")[2].trim().split(" ")[1].split(":")[0];
        tags.set(item, { lot, caller, base: this.base ?? terrainHeight(item.x, item.z) });
      };
      try {
        buildWorld(new Scene(), game, true);
      } finally {
        Campus.prototype.solid = solid;
      }
      const rows = game.obstacles.map((b, index) => {
        const way = ways.get(b.outline);
        const { lot, caller, base } = tags.get(b) ?? {
          lot: way ? "OSM " + way : b.height === 0.01 ? "water" : "",
          caller: "walls",
          base: terrainHeight(b.x, b.z),
        };
        const outline = b.outline ?? [
          [b.x - b.w / 2, b.z - b.d / 2],
          [b.x + b.w / 2, b.z - b.d / 2],
          [b.x + b.w / 2, b.z + b.d / 2],
          [b.x - b.w / 2, b.z + b.d / 2],
        ];
        const grades = outline.map(([x, z]) => terrainHeight(x, z));
        return { index, lot, caller, way, base, ...b, outline, lowest: Math.min(base, ...grades) };
      });
      const { gates, gatePoint, artsCourt, artsSteps, artsWalk } = globalThis.siming;
      const paths = gates.map((g) => [
        g.name,
        g.x,
        g.z,
        g.yaw,
        g.id === "apartments" ? -15 : -5,
        5,
        0,
      ]);
      paths.push(["艺术学院西台阶", artsCourt.x, artsCourt.z, artsCourt.yaw, 4, 30, artsSteps.u]);
      for (let i = 1; i < artsWalk.length; i++) {
        const a = artsWalk[i - 1],
          b = artsWalk[i],
          dx = b.x - a.x,
          dz = b.z - a.z;
        paths.push([
          "艺术学院穿楼到东区门 " + i,
          a.x,
          a.z,
          Math.atan2(dx, dz),
          0,
          Math.hypot(dx, dz),
          0,
        ]);
      }
      for (const [label, x, z, yaw, lo, hi, u] of paths) {
        const samples = [];
        for (let i = 0; i <= Math.ceil((hi - lo) * 4); i++) {
          const v = lo + ((hi - lo) * i) / Math.ceil((hi - lo) * 4);
          const point = gatePoint({ x, z, yaw }, u, v);
          samples.push([point.x, point.z]);
        }
        tests.push({ label, samples });
      }
      return {
        paths,
        rows,
        trace: tests.map((t) => t.samples.filter(([x, z]) => game.solid(x, z, 0.34)).length),
      };
    }, routes);
  } finally {
    await browser.close();
  }
}

// These axes come from the gate transforms and actual gaps between wall
// segments. Test the complete threshold with the walking disc used by Game.
const routes = [];
function walk(label, x, z, yaw, lo, hi, u = 0) {
  const samples = [];
  for (let i = 0; i <= Math.ceil((hi - lo) * 4); i++) {
    const v = lo + ((hi - lo) * i) / Math.ceil((hi - lo) * 4);
    samples.push([
      x + u * Math.cos(yaw) + v * Math.sin(yaw),
      z - u * Math.sin(yaw) + v * Math.cos(yaw),
    ]);
  }
  routes.push({ label, samples });
}
walk("海韵园门廊", 850, 494, 0, -4, 4);
walk("海韵图书馆", 884, -115, 0, 6, 16);
walk("第一餐厅东门", 820.25, -330, 0, 9, 18);
walk("第一餐厅西门", 785.75, -330, 0, 9, 18);
walk("第二餐厅", 1154, -342, 0, 9, 16);
walk("海滨餐厅", 156.8, 228.5, Math.PI - Math.atan2(7.3, 58.2), 4, 12, 1.79);
const cuts = new Map();
for (const [id, w, , line] of osm.roads) {
  const type = osm.tags[id].tunnel;
  if (type === "building_passage") {
    assert.equal(line.length, 2);
    const [[a, b], [x, z]] = line;
    const matches = layout.buildings.filter(([, , poly]) =>
      line.every((p) => poly.some((q) => q[0] === p[0] && q[1] === p[1])),
    );
    assert.equal(matches.length, 1, "Recheck mapped building passage " + id);
    const key = String(matches[0][0]);
    cuts.set(key, { id, width: w, line });
    walk("穿楼步道 " + id, a, b, Math.atan2(x - a, z - b), -1, Math.hypot(x - a, z - b) + 1);
  } else if (id === 151338217 || id === 152575078) {
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1],
        dx = line[i][0] - x,
        dz = line[i][1] - z;
      for (const side of [-3.5, 0, 3.5])
        walk(
          "隧道 " + id + " 段 " + i + " 偏移 " + side,
          x,
          z,
          Math.atan2(dx, dz),
          0,
          Math.hypot(dx, dz),
          side,
        );
    }
  }
}
assert.equal(cuts.size, 4);
const { rows, trace, paths } = await capture();
for (const path of paths) {
  walk(...path);
  assert.equal(trace[routes.length - 1], 0, path[0] + " game route blocked");
}
const labels = manifest.entries;
const layoutById = new Map(layout.buildings.map(([id, h, p]) => [String(id), { h, p }]));
const active = new Set();
const omitted = {};
const included = {};
const rooms = new Set(["海滨餐厅", "学生公寓第一餐厅", "学生公寓第二餐厅", "海韵图书馆"]);
const addedGates = ["厦大南门", "大学路校门", "海滨校门", "东区校门", "山道闸门", "海韵北区门"];
const gates = new Set([
  ...addedGates,
  "群贤校门",
  "白城校门",
  "大南校门",
  "学生公寓主入口",
  "学生公寓西门",
  "海韵园塔楼与门廊",
]);
const pieces = [];
const alterations = [];
function count(dict, key) {
  dict[key] = (dict[key] ?? 0) + 1;
}
function omit(reason) {
  count(omitted, reason);
}

// Clip against an infinite strip only for the named convex wings whose
// boundaries actually meet the passage. Each surviving side stays separate.
function split(poly, { line: [[a, b], [c, d]], width }) {
  const norm = Math.hypot(c - a, d - b);
  return [-1, 1]
    .map((sign) => {
      const distance = ([x, z]) =>
        (sign * ((d - b) * (x - a) - (c - a) * (z - b))) / norm - width / 2;
      const ring = [];
      for (const [i, p] of poly.entries()) {
        const q = poly[(i + 1) % poly.length],
          u = distance(p),
          v = distance(q);
        if (u >= 0) ring.push(p);
        if ((u > 0 && v < 0) || (v > 0 && u < 0))
          ring.push(p.map((x, k) => x + ((q[k] - x) * u) / (u - v)));
      }
      return ring;
    })
    .filter((p) => p.length >= 3);
}

for (const row of rows) {
  const { index, way, caller, height, base, lowest } = row;
  let lot = row.lot;
  let origin, role, cut;
  if (way) {
    const { h, p } = layoutById.get(way);
    assert.deepEqual(row.outline, p);
    assert.equal(height, h);
    assert.ok(!active.has(way));
    active.add(way);
    lot = manifest.mapping[way];
    assert.equal(labels[lot].source_id, way);
    origin = "data/osm/white-layout.json";
    role = "osm";
    cut = cuts.get(way);
  } else if (
    caller === "walls" &&
    height === 15 &&
    row.outline.length === 40 &&
    Math.abs(row.x + 462) < 0.05 &&
    Math.abs(row.z + 411) < 0.05
  ) {
    lot = "勤业餐厅";
    origin = "dining.ts";
    role = "estimate";
  } else if (lot === "water") {
    omit("water");
    continue;
  } else if (lot === "凌云隧道" || lot === "芙蓉隧道") {
    omit("tunnel structures");
    continue;
  } else if (
    !lot ||
    lot === "三家村及校门附属" ||
    ["Campus.lamp", "Campus.tree", "founder", "lion"].includes(caller)
  ) {
    omit("non-building / " + caller);
    continue;
  } else {
    role = rooms.has(lot) ? "interior" : gates.has(lot) ? "gate" : "estimate";
    if (lot === "海滨餐厅") origin = "haibin-dining.ts";
    else if (/^海滨(新区|周边住宅|博士后公寓)/.test(lot)) origin = "east-neighbors.ts";
    else if (rooms.has(lot)) origin = "haiyun-life.ts";
    else if (["大南校门", "白城校门", "群贤校门"].includes(lot)) origin = "entrances.ts";
    else if (addedGates.includes(lot) || caller === "barrier") origin = "campus-gates.ts";
    else if (lot.startsWith("艺术学院") && caller === "coveredHall") origin = "arts-passage.ts";
    else if (lot.startsWith("艺术学院") && caller === "artsSeafront") origin = "sea-front.ts";
    else if (lot.startsWith("艺术学院") && caller === "build") origin = "faculty-annexes.ts";
    else if (lot.startsWith("海韵周边")) origin = "haiyun-neighbors.ts";
    else if (lot.startsWith("厦门软件园")) origin = "software-park.ts";
    else if (lot.startsWith("大南校门公交")) origin = "danan-bus.ts";
    else if (lot.startsWith("外围墙")) {
      origin = "perimeter.ts";
      role = "perimeter";
    } else if (lot.startsWith("海韵") || lot.startsWith("学生公寓")) origin = "east-campus.ts";
    else if (/^(海滨东区教工住宅|艺术学院|法学院)/.test(lot)) origin = "faculties.ts";
    else if (lot === "明培体育馆" || lot === "王清明游泳馆") origin = "sports-halls.ts";
    else if (lot === "南普陀寺") {
      origin = "architecture.ts";
      cut = [...cuts.values()].find((c) => c.id === 478775349);
      assert.ok(cut);
    } else if (lot === "OSM 156122776") origin = "songen.ts";
    else if (lot === "OSM 154987228") origin = "ziqin.ts";
    else if (lot === "OSM 560033573") origin = "jiannan.ts";
    else throw Error("New game building source requires review: " + lot + " " + caller);
  }
  assert.ok(labels[lot], "unknown model lot " + lot);
  const polygons = cut ? split(row.outline, cut) : [row.outline];
  if (cut)
    alterations.push({
      lot,
      index,
      passage: cut.id,
      width_m: cut.width,
      remainingParts: polygons.length,
    });
  count(included, role);
  for (const [part, polygon] of polygons.entries()) {
    const id = way ? "way-" + way : "obstacle-" + index;
    pieces.push({
      name: id + (cut ? "-" + part : ""),
      polygon,
      extras: {
        static: true,
        collisionShape: "trimesh",
        lot,
        role,
        way: way ?? null,
        obstacleIndex: index,
        origin,
        height_m: height,
        heightSource: way ? osm.heightSources[way] : "game obstacle estimate",
        gameBase_m: base,
        foot_m: lowest - 0.32,
        roof_m: base + height,
        passage: cut?.id ?? null,
      },
    });
  }
}
const missing = layout.buildings
  .filter(([id]) => !active.has(String(id)))
  .map(([id]) => String(id));
assert.deepEqual(missing.sort(), ["1486350758", "693346280"]);
assert.ok(
  pieces.some(
    (p) =>
      p.extras.lot === manifest.mapping["1486350758"] && p.extras.origin === "faculty-annexes.ts",
  ),
);
assert.equal(layout.buildingUses["693346280"], "stadium");
assert.deepEqual(
  [...active, ...Object.keys(layout.passages), ...missing].sort(),
  Object.keys(manifest.mapping).sort(),
);
const byLot = {};
for (const { extras: r } of pieces) count(byLot, r.lot);
const uncovered = Object.keys(labels).filter((k) => !byLot[k]);

// The proxies end at the game height. The extra skirt ties each wall to the
// lowest sampled ground corner and the campus floor below the game datum.
function prism(piece) {
  const ring = piece.polygon.map(([x, z]) => new T.Vector2(x, z));
  if (T.ShapeUtils.isClockWise(ring)) ring.reverse();
  const tris = T.ShapeUtils.triangulateShape(ring, []);
  assert.equal(tris.length, ring.length - 2, piece.name + " cap");
  const points = [],
    faces = [],
    n = ring.length;
  for (const h of [piece.extras.foot_m, piece.extras.roof_m])
    for (const p of ring) points.push(p.x, h, p.y);
  for (const [a, b, c] of tris) faces.push(a, b, c, n + c, n + b, n + a);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    faces.push(i, i + n, j, j, i + n, j + n);
  }
  return [new Float32Array(points), new Uint16Array(faces)];
}

function encode() {
  const doc = {
    asset: { version: "2.0", generator: "Siming building proxies", copyright: osm.license },
    scene: 0,
    scenes: [
      {
        nodes: pieces.map((_, i) => i),
        extras: {
          units: "metres",
          axes: "east,up,south",
          layoutSHA256: white.layout,
          scope:
            "Independent static concave trimeshes, includes estimated outlines and interior fixtures.",
        },
      },
    ],
    nodes: [],
    meshes: [],
    bufferViews: [],
    accessors: [],
  };
  let offset = 0;
  const chunks = [];
  function add(data, vertices) {
    const n = doc.accessors.length,
      bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    doc.bufferViews.push({
      buffer: 0,
      byteOffset: offset,
      byteLength: bytes.length,
      target: vertices ? 34962 : 34963,
    });
    const row = {
      bufferView: n,
      componentType: vertices ? 5126 : 5123,
      count: vertices ? data.length / 3 : data.length,
      type: vertices ? "VEC3" : "SCALAR",
    };
    if (vertices) {
      const box = new T.Box3().setFromArray(data);
      row.min = box.min.toArray();
      row.max = box.max.toArray();
    }
    doc.accessors.push(row);
    const pad = Buffer.alloc((4 - (bytes.length % 4)) % 4);
    chunks.push(bytes, pad);
    offset += bytes.length + pad.length;
    return n;
  }
  for (const [i, piece] of pieces.entries()) {
    const [verts, indices] = prism(piece);
    doc.nodes.push({ name: piece.name, mesh: i, extras: piece.extras });
    doc.meshes.push({
      name: piece.name,
      primitives: [
        { mode: 4, attributes: { POSITION: add(verts, true) }, indices: add(indices, false) },
      ],
    });
  }
  doc.buffers = [{ byteLength: offset }];
  const json = Buffer.from(JSON.stringify(doc));
  const header = Buffer.alloc(20),
    bin = Buffer.alloc(8);
  const padding = Buffer.alloc((4 - (json.length % 4)) % 4, 32);
  header.write("glTF");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + json.length + padding.length + offset, 8);
  header.writeUInt32LE(json.length + padding.length, 12);
  header.write("JSON", 16);
  bin.writeUInt32LE(offset);
  bin.write("BIN", 4);
  return Buffer.concat([header, json, padding, bin, ...chunks]);
}

function obstacle(mesh, piece) {
  const g = mesh.geometry,
    attr = g.getAttribute("position"),
    indices = g.getIndex().array;
  assert.equal(mesh.name, piece.name);
  assert.ok(mesh.matrixWorld.equals(new T.Matrix4()));
  assert.equal(mesh.userData.obstacleIndex, piece.extras.obstacleIndex);
  const [expected, faces] = prism(piece);
  assert.deepEqual(attr.array, expected);
  assert.deepEqual(indices, faces);
  const edges = new Set();
  const n = attr.count;
  let signed = 0;
  const origin = new T.Vector3().fromBufferAttribute(attr, 0);
  for (let i = 0; i < indices.length; i += 3) {
    const tri = [indices[i], indices[i + 1], indices[i + 2]];
    for (const [k, id] of tri.entries()) {
      const edge = id * n + tri[(k + 1) % 3];
      assert.ok(!edges.has(edge), mesh.name + " duplicate edge");
      edges.add(edge);
    }
    const [a, b, c] = tri.map((k) => new T.Vector3().fromBufferAttribute(attr, k).sub(origin));
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    assert.ok(normal.lengthSq() > 0, mesh.name + " degenerate face");
    signed += a.dot(normal) / 6;
  }
  for (const edge of edges)
    assert.ok(edges.has((edge % n) * n + Math.floor(edge / n)), mesh.name + " open edge");
  assert.equal(n - edges.size / 2 + indices.length / 3, 2);
  const ring = Array.from({ length: n / 2 }, (_, k) => new T.Vector2(attr.getX(k), attr.getZ(k)));
  const area = T.ShapeUtils.area(ring);
  const { foot_m, roof_m } = piece.extras;
  assert.ok(
    area > 0 && Math.abs(signed / area - (roof_m - foot_m)) < 0.0001,
    mesh.name + " wrong cap orientation or volume",
  );
  const p = new T.Vector3();
  for (let i = 0; i < 3; i++) p.add(new T.Vector3().fromBufferAttribute(attr, indices[i]));
  p.divideScalar(3);
  p.y = roof_m + 1;
  const hit = new T.Raycaster(p, new T.Vector3(0, -1, 0)).intersectObject(mesh)[0];
  assert.ok(hit && Math.abs(hit.point.y - roof_m) < 0.001, mesh.name + " missing roof");
  const box = new T.Box2().setFromPoints(ring).expandByScalar(0.34);
  return {
    name: mesh.name,
    box,
    ring,
    triangles: indices.length / 3,
    foot: foot_m,
    role: piece.extras.role,
  };
}

function blocks(item, point) {
  if (!item.box.containsPoint(point)) return false;
  const { ring } = item;
  let inside = false;
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length];
    const edge = b.clone().sub(a);
    const t = T.MathUtils.clamp(point.clone().sub(a).dot(edge) / edge.lengthSq(), 0, 1);
    if (point.distanceTo(edge.multiplyScalar(t).add(a)) < 0.34) return true;
    if (
      a.y > point.y !== b.y > point.y &&
      point.x < a.x + ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y)
    )
      inside = !inside;
  }
  return inside;
}
async function verify(bytes) {
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
  scene.updateMatrixWorld(true);
  assert.equal(scene.children.length, pieces.length);
  const obstacles = scene.children.map((mesh, i) => obstacle(mesh, pieces[i]));
  const passages = routes.map(({ label, samples }, i) => {
    for (const p of samples) {
      const point = new T.Vector2(...p);
      // A fence on the mountain is above the Furong tunnel roof.
      const collision = obstacles.find(
        (b) =>
          !(label.startsWith("隧道 151338217 ") && b.role === "perimeter" && b.foot > 5) &&
          blocks(b, point),
      );
      assert.ok(!collision, label + " blocked at " + p + " by " + collision?.name);
    }
    return {
      label,
      from: samples[0],
      to: samples.at(-1),
      samples: samples.length,
      gameSolid: trace[i],
      proxyBlocked: 0,
    };
  });
  return {
    closedMeshes: obstacles.length,
    roofRayHits: obstacles.length,
    triangles: obstacles.reduce((n, b) => n + b.triangles, 0),
    walkingDisc_m: 0.34,
    maxStep_m: 0.25,
    testedPositions: passages.reduce((n, p) => n + p.samples, 0),
    passages,
  };
}

const omittedLots = {
  "OSM 693346280": "篮球场。游戏跳过 stadium 的建筑墙体。",
  演武场看台: "看台构件未注册独立建筑阻挡。",
  三家村及校门附属: "此组的灯柱、标牌、铜像和街道物件不作为楼体。",
  公交候车亭: "开放式候车设施，未注册独立楼体。",
  情人谷亭廊: "开放式亭廊，未注册独立楼体。",
  海韵园: "场地和路面分组，教学楼及门廊按各自分组记录。",
  芙蓉隧道: "门户与通道构件留给独立地形碰撞层。",
  "芙蓉隧道西口上盖 · 560033609": "上盖下方为隧道，白模已排除其封闭地面轮廓。",
  凌云隧道: "门户与通道构件留给独立地形碰撞层。",
};
assert.deepEqual(Object.keys(omittedLots).sort(), uncovered.sort());
assert.equal(
  rows.length,
  Object.values(omitted).reduce((n, v) => n + v, 0) +
    Object.values(included).reduce((n, v) => n + v, 0),
);
const check = process.argv.includes("--check");
const expected = encode();
const staging = check ? null : mkdtempSync(resolve(root, "models/.build-colliders-"));
try {
  const file = check ? resolve(root, output) : resolve(staging, "building-collision.glb");
  if (!check) writeFileSync(file, expected);
  const bytes = readFileSync(file);
  assert.ok(expected.equals(bytes), "Rebuild collision GLB");
  const verification = await verify(bytes);
  const summary = {
    output,
    sha256: sha(bytes),
    bytes: bytes.length,
    sourceSHA256: source,
    scope:
      "独立静态三角网格，单位米，坐标 X 向东、Y 向上、Z 向南。逐件使用凹形碰撞，不要整体取凸包。未替换游戏运行时。",
    provenance: [
      "离线执行 buildWorld 高画质路径，读取实际 Game.obstacles。OSM 轮廓和高度逐条对照 white-layout.json，保留 560033608 原有南移。明细 origin 的 TypeScript 文件相对 " +
        home +
        "。",
      "OSM 来源包含地图高度、楼层折算和历史或默认估高。其余高度沿用 Campus.solid 或 walls 参数，含默认值和室内家具。按建筑基准或中心游戏地面加名义高度封顶，底面比最低采样点低 0.32 米，便于接地。",
      "保留游戏中同地块重叠的轮廓和局部构件，特别是 451482426 和海韵教学实验楼第一栋。覆盖按模型分组计，不代表独立建筑数量。屋檐、飞行屋顶、动态障碍和装饰未还原。",
      "通行验证以 GLTFLoader 实读轮廓，按 0.34 米行走圆盘检查。gameSolid 为原游戏 Game.solid 阻挡的样点数，包含非建筑障碍。隧道内原游戏另行判断通行。未执行人物物理求解。",
      "4 条明确穿楼步道按项目路宽拆分，南普陀另拆相交估算框。学生公寓门厅按实际分段预留 4.8 米。艺术学院按独立教学翼、台阶护边和立柱代替封住内院的总轮廓。开口贯穿全高，无头顶碰撞。其余未记录通行的地图轮廓保持游戏行为，未保证所有视觉连廊都可通行。",
    ],
    coverage: {
      runtimeObstacles: rows.length,
      selected: included,
      omitted,
      whiteWays: manifest.osmFootprints,
      osmObstacleWays: active.size,
      osmPassages: layout.passages,
      stadium: ["693346280"],
      individualWings: ["1486350758"],
      manifestLots: Object.keys(labels).length,
      representedLots: Object.keys(byLot).length,
      omittedLots,
      byLot,
    },
    adjustments: alterations,
    verification,
    parts: pieces.map(({ name, extras }) => ({ name, ...extras })),
  };
  const body = JSON.stringify(summary, null, 2) + "\n";
  if (check) assert.ok(read(report).equals(Buffer.from(body)), "Rebuild building physics report");
  else {
    const saved = resolve(staging, "building-physics.json");
    writeFileSync(saved, body);
    renameSync(file, resolve(root, output));
    renameSync(saved, resolve(root, report));
  }
  console.log({
    bytes: bytes.length,
    wayCount: active.size,
    representedLots: Object.keys(byLot).length,
    closedMeshes: verification.closedMeshes,
    triangles: verification.triangles,
    testedPositions: verification.testedPositions,
  });
} finally {
  if (staging) rmSync(staging, { recursive: true, force: true });
}
