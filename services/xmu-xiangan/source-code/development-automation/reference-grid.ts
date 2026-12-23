export const grid = Array.from({ length: 576 }, (_, i) => {
  const x = 435184 + (i % 24),
    y = 251257 + Math.floor(i / 24);
  return { id: `19-${x}-${y}`, url: `https://map.xmu.edu.cn/map?lyrs=last&x=${x}&y=${y}&z=19` };
});
export const expanded = [
  ...grid,
  ...Array.from({ length: 160 }, (_, i) => {
    const x = 435208 + (i % 8),
      y = 251257 + Math.floor(i / 8);
    return {
      id: "19-" + x + "-" + y,
      url: "https://map.xmu.edu.cn/map?lyrs=last&x=" + x + "&y=" + y + "&z=19",
    };
  }),
];
export function summary(scores: Record<string, number>, threshold = 0.9, tiles = grid) {
  if (!(threshold > 0 && threshold <= 1)) throw Error("Invalid threshold");
  let passed = 0,
    missing = 0;
  for (const { id } of tiles) {
    const s = scores[id];
    if (!(Number.isFinite(s) && s >= 0 && s <= 1)) missing++;
    else if (s >= threshold) passed++;
  }
  return { passed, missing, failed: tiles.length - passed - missing, total: tiles.length };
}
if (import.meta.main) console.log(JSON.stringify(expanded, null, 2));
