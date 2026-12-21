// bun source-code/terrain/slopes.mjs [output.geojson]
// Regenerate the road register from the same source as the in-game slope map.
import { resolve } from "node:path";
import { surveySlopes, uphill } from "../frontend-web-ux/src/pages/home/slope-survey.ts";
import { stops } from "../backend-service/landmarks.ts";
import { distance } from "../frontend-web-ux/src/pages/home/game.ts";

const slopes = surveySlopes();
const csv = [
  "part,id,area,nearby_landmark,kind,access,from_m,to_m,from_x,from_z,to_x,to_z,from_y,to_y,length_m,rise_m,grade_pct,peak_abs_pct",
];
const features = [];
const round = (n) => Number(n.toFixed(2));
for (const slope of slopes) {
  const { id, part, steps, points, rise, length, peak, small } = slope;
  const a = points[0],
    b = points.at(-1),
    mid = points[Math.floor(points.length / 2)];
  const name = stops.reduce((s, t) => (distance(t, mid) < distance(s, mid) ? t : s)).name;
  const kind = steps ? "stairs" : small ? "small" : peak >= 3 ? "grade" : "gentle";
  csv.push(
    [
      part,
      id,
      slope.area,
      name,
      kind,
      slope.walkOnly ? "walk" : "drive",
      ...[a.s, b.s, a.x, a.z, b.x, b.z, a.y, b.y, length, rise, (100 * rise) / length, peak].map(
        round,
      ),
    ].join(","),
  );
  if (process.argv[2]) {
    // GeoJSON altitude is ellipsoidal. Store game heights separately.
    const coords = points.map((p) => [
      Number((118.1 + p.x / 101390).toFixed(7)),
      Number((24.437 - p.z / 110760).toFixed(7)),
    ]);
    features.push({
      type: "Feature",
      geometry: { type: "LineString", coordinates: coords },
      properties: {
        part,
        id,
        area: slope.area,
        kind,
        access: slope.walkOnly ? "walk" : "drive",
        near: name,
        start_m: round(a.s),
        end_m: round(b.s),
        length_m: round(length),
        rise_m: round(rise),
        peak_pct: round(peak),
        uphill_from: uphill(slope).foot === a ? "start" : "end",
        heights_m: points.map((p) => round(p.y)),
        grade_pct: slope.grades.map(round),
      },
    });
  }
}
const dest = resolve(import.meta.dir, "../../data/survey/terrain/slopes.csv");
await Bun.write(dest, csv.join("\n") + "\n");
if (process.argv[2])
  await Bun.write(
    process.argv[2],
    JSON.stringify({
      type: "FeatureCollection",
      name: "Siming game estimates · © OpenStreetMap contributors",
      features,
    }) + "\n",
  );
for (const [group, rows] of Object.entries({
  surface: slopes,
  grades: slopes.filter((s) => s.peak >= 3 && !s.steps),
  stairs: slopes.filter((s) => s.steps),
  small: slopes.filter((s) => s.small),
  campus: slopes.filter((s) => s.area !== "周边"),
  campusSmall: slopes.filter((s) => s.area !== "周边" && s.small),
})) {
  console.log(
    group,
    new Set(rows.map((s) => s.part)).size,
    "road parts,",
    rows.length,
    "runs,",
    round(rows.reduce((n, s) => n + s.length, 0)),
    "m",
  );
}
