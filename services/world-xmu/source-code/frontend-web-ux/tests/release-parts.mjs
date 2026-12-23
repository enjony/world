// Tests run against a built release. Use its actual content hashes so a
// failure can target one response while the other pieces continue normally.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { decompress } from "fzstd";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const output = resolve(root, process.env.BUILD_OUTPUT_ROOT ?? "dist");
const { paths, site } = JSON.parse(readFileSync(resolve(output, "models.json"), "utf8"));
export const modelParts = (name) =>
  name === "campus-site" ? site.files : paths["/assets/" + name + ".bin"].files;
export const detailFile = new RegExp(modelParts("siming-detail")[0].replace(".", "\\.") + "$");

// Match the actual survey. A null elevation run is replaced by procedural
// geometry, so it is absent from the two rendered Blender layers.
const { shifts } = JSON.parse(
  readFileSync(resolve(root, "data/survey/terrain/buildings.json"), "utf8"),
);
function countParts(count, row) {
  for (let i = 0; i < row.length; i += 2) {
    if (row[i + 1] !== null) count += row[i];
  }
  return count;
}
export const buildingParts = shifts.reduce(countParts, 0);

// Gate batches can include distant wings. A new doorway in one of those
// wings changes the instance count even when the startup radius is unchanged.
// Only the binary accessor data is conditioned, so the GLB JSON is readable.
const parts = modelParts("siming-gate").map((p) =>
  readFileSync(resolve(output, "client", "." + p)),
);
const glb = Buffer.from(decompress(Buffer.concat(parts)));
assert.equal(glb.toString("ascii", 0, 4), "glTF");
const { nodes } = JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12)));
const groups = new Set();
export const gateParts = nodes.reduce((count, { extras }) => {
  const id = extras.surveyGroup;
  assert.ok(Number.isInteger(id) && shifts[id] && !groups.has(id), "Invalid gate batch " + id);
  groups.add(id);
  assert.deepEqual(extras.shifts, shifts[id], "Stale gate elevations for group " + id);
  return countParts(count, shifts[id]);
}, 0);
assert.ok(gateParts > 0 && gateParts < buildingParts / 4);
