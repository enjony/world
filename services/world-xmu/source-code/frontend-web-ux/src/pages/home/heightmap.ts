import { levelScienceSquare } from "./science-plan";
import { levelFurongCourt } from "./furong-court";
import { levelHaiyunSports } from "./haiyun-sports-grade";
import { levelGallery } from "./golf-grade";
import survey from "./initial-survey";
import { groundDeltas, type SurveyGrid } from "./ground-transfer";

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
export function unpack(cm: string, predictor?: string | null) {
  const height = groundDeltas({ grid, cm, predictor });
  const stride = grid.cols + 1;
  for (let k = stride; k < height.length; k++) height[k] = height[k]! + height[k - stride]!;
  // Each column difference is consumed exactly once. Reuse its four bytes
  // for the final height and keep the running sum in integer centimetres.
  const result = new Float32Array(height.buffer);
  for (let row = 0; row < height.length; row += stride) {
    let sum = 0;
    for (let k = row; k < row + stride; k++) {
      sum += height[k]!;
      result[k] = sum / 100;
    }
  }
  return result;
}
export const gridHeights = unpack(survey.cm, (survey as SurveyGrid).predictor);

export let completeGrid = !import.meta.env?.PROD;
function levelFields() {
  levelFurongCourt(gridHeights, grid);
  levelScienceSquare(gridHeights, grid);
  levelGallery(gridHeights, grid);
  levelHaiyunSports(gridHeights, grid);
}
if (completeGrid) levelFields();
export async function loadGround() {
  if (completeGrid) return;
  const { default: full }: { default: SurveyGrid } = await import(
    "../../../../../data/survey/terrain/ground.json"
  );
  gridHeights.set(unpack(full.cm, full.predictor));
  levelFields();
  completeGrid = true;
}
