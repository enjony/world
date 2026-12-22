import park from "../../../data/survey/park.json" with { type: "json" };
import type { Point } from "./geography";

type Ring = Point[];
type Route = [number, number, Ring];
// The western service lane begins under the landing's end rail in the survey.
// Keep its bearing and the source controls, trim the visible path to clear it.
export const routes = (park.paths as Route[]).map(([id, width, line]): Route => {
  if (id !== 1304683695) return [id, width, line];
  const [x, z] = line[0]!,
    [u, v] = line[1]!;
  const trim = 1.55 / Math.hypot(u - x, v - z);
  return [id, width, [[x + (u - x) * trim, z + (v - z) * trim], ...line.slice(1)]];
});
export const pond = park.pond as Ring,
  pier = park.pier as Ring,
  wood = park.wood as Ring;
export const gallery = park.gallery as Ring;
export const footprints = park.buildings as [number, number, Ring][];
