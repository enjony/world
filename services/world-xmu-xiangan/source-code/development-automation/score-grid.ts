import { centers } from "./centers";
import { expanded, summary } from "./reference-grid";
import { similarity } from "./similarity";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
const [refs, game, output, limit = "0.9"] = process.argv.slice(2);
if (!output) throw Error("Provide reference and game directories and report file");
const { PNG } = require("pngjs");
const scores: Record<string, number> = {};
const missingReferences: string[] = [];
const missingRenders: string[] = [];
let last = "",
  image;
for (const { id } of [...expanded].sort((a, b) => block(a.id).localeCompare(block(b.id)))) {
  const [, x, y] = id.split("-").map(Number);
  const file = join(refs, x + "-" + y + ".png"),
    render = join(game, block(id));
  const hasReference = existsSync(file),
    hasRender = existsSync(render);
  if (!hasReference) missingReferences.push(id);
  if (!hasRender) missingRenders.push(id);
  if (!hasReference || !hasRender) continue;
  if (last !== render) {
    image = PNG.sync.read(readFileSync(render));
    last = render;
  }
  const ref = PNG.sync.read(readFileSync(file));
  if (ref.width !== 256 || ref.height !== 256 || image.width !== 1024 || image.height !== 1024)
    throw Error(id);
  scores[id] = similarity(ref.data, image.data, (x % 4) * 256, ((y - 251257) % 4) * 256, 1024);
}
function block(id: string) {
  const [, x, y] = id.split("-").map(Number);
  return x - (x % 4) + "-" + (y - ((y - 251257) % 4)) + ".png";
}
const results = {
  threshold: Number(limit),
  scored: Object.keys(scores).length,
  ...summary(scores, Number(limit), expanded),
  mean: Object.values(scores).reduce((a, b) => a + b, 0) / Object.keys(scores).length,
};
const subset = expanded.filter((t) => centers.has(t.id));
const values = subset.map((t) => scores[t.id]).filter(Number.isFinite);
const buildings = {
  ...summary(scores, Number(limit), subset),
  mean: values.reduce((s, n) => s + n, 0) / values.length,
};
console.log(results, buildings);
await Bun.write(
  output,
  JSON.stringify({ ...results, buildings, missingReferences, missingRenders, scores }, null, 2),
);
