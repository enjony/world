// Tests run against a built release. Use its actual content hashes so a
// failure can target one response while the other pieces continue normally.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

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
export const buildingParts = shifts.reduce((count, row) => {
  for (let i = 0; i < row.length; i += 2) {
    if (row[i + 1] !== null) count += row[i];
  }
  return count;
}, 0);
