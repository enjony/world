import type { Outline, Pair } from "./geography";

// Contains modified Copernicus Sentinel data (2025–2026). Representative
// waterline in east/south metres. See not-code/baicheng-coast.md for the
// 19 observations, uncertainty and the retained OSM tie points.
export const baichengCoast: Outline = [
  [-503.5, 274],
  [-490, 287],
  [-465, 288],
  [-425, 289],
  [-375, 290],
  [-325, 291],
  [-300, 292],
  [-280, 295],
  [-260, 303],
  [-240, 309],
  [-220, 312],
  [-200, 316],
  [-180, 322],
  [-160, 328],
  [-140, 338],
  [-129, 345],
  [-118, 372],
  [-95, 384],
  [-72, 397],
  [-45, 408],
  [-29, 425],
  [-22, 452],
  [-19, 484],
  [-16, 511],
  [-7, 529],
  [8, 547],
  [28, 563],
  [39.1, 573.7],
  [55.2, 582.9],
  [66.9, 618.7],
];

// Keep the original source rings intact. The terrain fitter, game, sand
// paint, minimap and ocean must agree on exactly the same seaward edge.
export function coastalOutlines(land: Outline, sand: Outline[]) {
  const locate = (ring: Outline, [x, z]: Pair) => ring.findIndex(([u, v]) => x === u && z === v);
  const west = baichengCoast[0]!;
  const east = baichengCoast.at(-1)!;
  const start = locate(land, west);
  const end = locate(land, east);
  const beach = sand.find((ring) => locate(ring, east) === 0 && locate(ring, west) > 0);
  if (start < 0 || end <= start || !beach) throw Error("白城沙滩端点与底图不符");
  const backshore = beach.slice(0, locate(beach, west) + 1);
  const corrected = [...backshore, ...baichengCoast.slice(1, -1)];
  return {
    land: [...land.slice(0, start), ...baichengCoast, ...land.slice(end + 1)],
    sand: sand.map((ring) => (ring === beach ? corrected : ring)),
  };
}

// Observation promenade along the water side of the sand.
export const beachPromenade: Outline = [
  [-517, 268],
  [-484, 255],
  [-437, 243],
  [-377, 244],
  [-322, 253],
  [-256, 273],
  [-205, 288],
  [-138, 317],
  [-87, 347],
  [-62, 363],
];
