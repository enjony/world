// Share the game's terrain interpolation, including the lake, graded paths and tunnel.
import { terrainHeight, grid } from "../frontend-web-ux/src/pages/home/relief.ts";
import { span } from "../frontend-web-ux/src/pages/home/geography.ts";

const survey = await Bun.file("data/osm/siming.json").json();
const hill = [],
  tracks = [],
  datum = {};
for (let j = 0; j <= grid.rows; j += 2)
  for (let i = 0; i <= grid.cols; i += 2) {
    const x = grid.x + grid.step * i,
      z = grid.z + grid.step * j;
    hill.push([x, -z, terrainHeight(x, z) - 0.14]);
  }
for (const [id, , points] of survey.buildings) {
  const { x, z } = span(points);
  datum[id] = terrainHeight(x, z);
}
for (const [id, width, bridge, points] of survey.roads) {
  if (survey.tags[id].tunnel && survey.tags[id].tunnel !== "no") continue;
  const path = [];
  for (let j = 0; j < points.length; j++) {
    const [x, z] = points[j],
      [u, v] = points[j - 1] ?? points[0];
    const steps = Math.max(1, Math.ceil(Math.hypot(x - u, z - v) / 7));
    for (let i = 1; i <= steps; i++) {
      const a = u + ((x - u) * i) / steps,
        b = v + ((z - v) * i) / steps;
      path.push([a, -b, bridge ? 7.6 : terrainHeight(a, b) + 0.12]);
    }
  }
  tracks.push([width, path]);
}
await Bun.write(
  "artifacts/rebuild/ground.json",
  JSON.stringify(
    {
      datum,
      hill,
      cols: grid.cols / 2 + 1,
      tracks,
    },
    (_, v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v),
  ),
);
