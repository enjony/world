/** Export only the layers missing from the audited city-sandbox-astra whitebox.
 * Per-tile data keeps the Blender import bounded. RGB values are scene-linear.
 * The .blend keeps the original OSM ids and metric meshes fully editable.
 */
import * as T from "three";
import { mkdirSync, writeFileSync, openSync, writeSync, closeSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { anchors } from "./anchors";
import { gardenTree } from "../../frontend-web-ux/src/region/north-detail";
import { sample } from "../../frontend-web-ux/src/geography";
import { Batch } from "../../frontend-web-ux/src/mesh";
import { decode, origin, slot } from "../../frontend-web-ux/src/region/survey";
import { hiddenBuilding } from "../../frontend-web-ux/src/region/surface";
import {
  drawCell,
  drawLandmark,
  footprint,
  dispose,
} from "../../frontend-web-ux/src/region/blocks";
import { lookup } from "../../frontend-web-ux/src/region/stops";

const directory = Bun.argv[2];
if (!directory) throw Error("native.ts NEW_OUTPUT_DIR");
const source = readFileSync(resolve(import.meta.dir, "../../../data/survey/region/blocks.suz"));
const material = new T.MeshBasicMaterial();
const mode = { scale: "sandbox" as const, material, plain: material };
const output = resolve(directory);
mkdirSync(output, { recursive: true });
const fd = openSync(resolve(output, "geometry.bin"), "wx");
type Entry = {
  layer: "surface" | "bridges" | "estimated" | "landmarks" | "planting";
  name: string;
  cell: number;
  offset: number;
  vertices: number;
  faces: number;
  center: number[];
  key?: string;
};
const entries: Entry[] = [];
const digest = createHash("sha256");
let offset = 0;
function send(data: Uint8Array) {
  for (let i = 0; i < data.byteLength; ) i += writeSync(fd, data, i, data.byteLength - i);
  digest.update(data);
  offset += data.byteLength;
}
function mesh(node: T.Mesh, cell: number, layer: Entry["layer"], key?: string) {
  const g = node.geometry;
  const positions = g.getAttribute("position"),
    colors = g.getAttribute("color"),
    idx = g.getIndex();
  if (!idx || !idx.count) return;
  const [x, z] = origin(cell);
  const center = [x + 1024, -z - 1024, 0];
  const local = new Float32Array(positions.count * 3);
  const rgb = new Float32Array(colors.count * 3);
  for (let i = 0; i < positions.count; i++) {
    const u = i * 3;
    local[u] = positions.getX(i) - center[0]!;
    local[u + 1] = -positions.getZ(i) - center[1]!;
    local[u + 2] = positions.getY(i);
    rgb[u] = colors.getX(i);
    rgb[u + 1] = colors.getY(i);
    rgb[u + 2] = colors.getZ(i);
  }
  entries.push({
    layer,
    name: node.name,
    cell,
    offset,
    vertices: positions.count,
    faces: idx.count / 3,
    center,
    key,
  });
  send(new Uint8Array(local.buffer));
  send(new Uint8Array(rgb.buffer));
  send(new Uint8Array(new Uint32Array(idx.array).buffer));
}
let cells = 0,
  mapped = 0,
  skipped = 0,
  added = 0,
  omitted = 0;
try {
  for (let at = 0; at < source.byteLength; ) {
    const id = source.readUInt16LE(at);
    const n = source.readUInt32LE(at + 2);
    const cell = decode(source.subarray(at + 6, at + 6 + n), id);
    at += 6 + n;
    const extra = new Batch();
    for (const b of cell.buildings) {
      const replaced = hiddenBuilding(b, anchors);
      if (!b.estimated) {
        mapped++;
        if (replaced) skipped++;
        continue;
      }
      if (replaced) {
        omitted++;
        continue;
      }
      footprint(extra, cell, b, false);
      added++;
    }
    if (extra.count) {
      const part = extra.finish("估算建筑", material);
      mesh(part, id, "estimated");
      dispose(part);
    }
    // Omit measured buildings here. These are already present in the upstream .blend.
    const scenery = drawCell({ ...cell, buildings: [] }, anchors, mode);
    for (const child of scenery.children)
      if (child instanceof T.Mesh) mesh(child, id, child.castShadow ? "bridges" : "surface");
    dispose(scenery);
    if (++cells % 200 === 0) console.log("Cells", cells, "MB", Math.floor(offset / 1e6));
  }
  for (const site of anchors) {
    const model = drawLandmark(site, { ...mode, scale: "walk" });
    mesh(model, slot(site.x, site.z), "landmarks", site.id);
    dispose(model);
    // The interactive grove uses alpha-tested leaf cards. Preserve these
    // estimated tree positions as editable solid foliage in offline renders.
    if (site.trees?.length) {
      const trees = new Batch();
      for (const [x, z] of site.trees) {
        const seed = Math.round(x * 179 + z * 101);
        const upright = sample(seed + 13) > 0.788;
        gardenTree(trees, x, z, (0.72 + sample(seed) * 0.52) * (upright ? 8.1 : 6.4), upright);
      }
      const row = trees.finish(site.name + " · 广场绿化", material);
      mesh(row, slot(site.x, site.z), "planting");
      dispose(row);
    }
  }
} finally {
  closeSync(fd);
  material.dispose();
}
const stats = {
  cells,
  mapped,
  skipped,
  added,
  omitted,
  meshes: entries.length,
  triangles: entries.reduce((n, a) => n + a.faces, 0),
  bytes: offset,
};
if (
  cells !== 1200 ||
  mapped !== 36525 ||
  skipped !== 36 ||
  added + omitted !== 142649 ||
  anchors.length !== 13
)
  throw Error("Unreviewed assembly: " + JSON.stringify(stats));
const cameras = anchors.map((site) => ({
  id: site.id,
  name: site.name,
  district: lookup(site.id)!.district,
  x: site.x,
  z: site.z,
  spawn: site.spawn,
  radius: site.radius,
}));
writeFileSync(
  resolve(output, "scene.json"),
  JSON.stringify({
    city: "suzhou",
    axes: "ENU",
    units: "m",
    source: createHash("sha256").update(source).digest("hex"),
    geometry: digest.digest("hex"),
    stats,
    cameras,
    entries,
  }),
  { flag: "wx" },
);
console.log(stats);
