import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { coastalOutlines } from "./src/pages/home/baicheng-coast";
import { shoreline } from "./src/pages/home/shoreline";

const read = (file: string) => readFileSync(fileURLToPath(new URL(file, import.meta.url)), "utf8");
export const mapFiles = ["osm-siming.json", "siming-20261221.json"];
export function mapFile(name: string) {
  if (name === mapFiles[0]) return read("../../data/osm/siming.json");
  const base = JSON.parse(read("src/pages/home/siming.json"));
  const layout = JSON.parse(read("../../data/osm/white-layout.json"));
  return JSON.stringify({
    ...base,
    ...layout,
    ...coastalOutlines(base.land, base.sand),
    coastlineAttribution: "Contains modified Copernicus Sentinel data (2025–2026)",
    water: base.water.map(shoreline),
  });
}
