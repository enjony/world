import { levelHaiyunSports } from "./haiyun-sports-grade";
import { levelGallery } from "./golf-grade";
import survey from "./initial-survey";

export const grid = survey.grid;
export const waterLevels: Readonly<Record<number, number>> = survey.water;
export const furongLevel = survey.water["177695044"];
export const lakeLevel = survey.water["152570681"];
export const tunnelFloor = survey.tunnel;
export const steppedPaths = new Set(survey.steps);
export const fieldLevel = survey.stand;

// One centimetre-quantized grid serves physics and both graphics tiers. The
// offline exporter differences adjacent columns and then adjacent rows.
// Decode in integer space to avoid any accumulation of floating-point error.
export function unpack(cm: string) {
  const bytes = atob(cm);
  const stride = grid.cols + 1;
  const height = new Int32Array(stride * (grid.rows + 1));
  let offset = 0;
  function read() {
    let n = 0,
      shift = 0;
    for (;;) {
      const byte = bytes.charCodeAt(offset++);
      if (!Number.isFinite(byte) || shift > 28) throw Error("地形数据损坏");
      n |= (byte & 127) << shift;
      if (!(byte & 128)) return n;
      shift += 7;
    }
  }
  let i = 0;
  while (offset < bytes.length) {
    const code = read();
    if (!code) i += read() + 1;
    else height[i++] = (code >>> 1) ^ -(code & 1);
  }
  if (i !== height.length) throw Error("地形网格尺寸不符");
  for (let k = 0; k < height.length; k++) {
    height[k] = height[k]! + (k < stride ? 0 : height[k - stride]!);
  }
  for (let k = 0; k < height.length; k++) if (k % stride) height[k] = height[k]! + height[k - 1]!;
  return Float32Array.from(height, (cm) => cm / 100);
}
export const gridHeights = unpack(survey.cm);

export let completeGrid = !import.meta.env?.PROD;
function levelFields() {
  levelGallery(gridHeights, grid);
  levelHaiyunSports(gridHeights, grid);
}
if (completeGrid) levelFields();
export async function loadGround() {
  if (completeGrid) return;
  const full = await import("../../../../../data/survey/terrain/ground.json");
  gridHeights.set(unpack(full.default.cm));
  levelFields();
  completeGrid = true;
}
