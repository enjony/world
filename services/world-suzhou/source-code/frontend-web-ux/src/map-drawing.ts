import {
  bridges,
  dongbei,
  entryWay,
  findPlace,
  houses,
  museumGate,
  profile,
  sample,
  tea,
  transform,
  type Point,
} from "./geography";
import { courtyard, museumBuildings } from "./museum-plan";
import { halls, outline, paths, ponds } from "./park";
import roofs from "../../../data/survey/roofs.json" with { type: "json" };

// This layer contains only the same local survey used by the game. No map
// tiles, remote fonts or scene renderer are needed to browse /map.
function path(points: Point[]) {
  return "M" + points.map(([x, z]) => x.toFixed(2) + " " + z.toFixed(2)).join("L");
}

function footprint(x: number, z: number, w: number, d: number, a: number) {
  return (
    path([
      transform(x, z, a, -w / 2, -d / 2),
      transform(x, z, a, w / 2, -d / 2),
      transform(x, z, a, w / 2, d / 2),
      transform(x, z, a, -w / 2, d / 2),
    ]) + "Z"
  );
}

function leaves(x: number, z: number, i: number, r: number) {
  return `<circle cx="${x.toFixed(1)}" cy="${z.toFixed(1)}" r="${r.toFixed(1)}" opacity="${(0.36 + 0.45 * sample(i)).toFixed(2)}"/>`;
}

let drawing: string | undefined;
export function survey() {
  if (drawing) return drawing;
  const river =
    path([
      ...profile.map(([z, w]): Point => [w, z]),
      ...profile.map(([z, , e]): Point => [e, z]).reverse(),
    ]) + "Z";
  const lane = path(profile.map(([z, , , x]) => [x, z]));
  const road =
    path([[-213.4, -1149.7], [-214.2, -1164.4], ...dongbei.slice().reverse()]) + path(entryWay);
  const stop = findPlace("museum")!;
  const approach = path([
    [stop.x, stop.z],
    [museumGate.x, museumGate.z],
    transform(museumGate.x, museumGate.z, museumGate.angle, 0, -17),
  ]);
  const museum = museumBuildings.map(([, ring]) => path(ring) + "Z").join("");
  const water = ponds.map((loops) => loops.map((loop) => path(loop) + "Z").join("")).join("");
  const routes = (bridge: boolean) =>
    paths
      .filter(([, b]) => Boolean(b) === bridge)
      .map(([, , line]) => path(line))
      .join("");
  const roofsNear = [...houses, tea, ...halls]
    .map((h) => footprint(h.x, h.z, h.width, h.depth, h.angle))
    .join("");
  const ridges = [...houses, tea, ...halls]
    .map((h) =>
      path([
        transform(h.x, h.z, h.angle, -h.width / 2, 0),
        transform(h.x, h.z, h.angle, h.width / 2, 0),
      ]),
    )
    .join("");
  const spans = bridges.map((b) => footprint(b.x, b.z, b.length, b.width, b.axis)).join("");
  const distant = (roofs as [number, number, number, number, number, number][])
    .map(([, x, z, w, d, a]) => footprint(x, z, w, d, a))
    .join("");
  const canopies = profile
    .map(([z, west, east], i) =>
      leaves(i % 3 ? east + 0.68 : west - 0.63, z, i, 1.37 + 1.06 * sample(z)),
    )
    .join("");
  const shrubs = Array.from({ length: 350 }, (_, i) =>
    leaves(
      -671 + sample(i + 918) * 354,
      -1375 + sample(i + 614) * 250,
      i,
      1.5 + sample(i + 406) * 5,
    ),
  ).join("");
  drawing = `<defs>
   <pattern id="sz-ripple" width="8" height="4" patternUnits="userSpaceOnUse">
    <path d="M0 0q2 1 4 0t4 0M3 2q1.5 .75 3 0" stroke="#cee4d8" stroke-width=".28" fill="none"/>
   </pattern>
   <clipPath id="sz-outline"><path d="${path(outline)}Z"/></clipPath>
  </defs>
  <path fill="#dbddbf" stroke="#a1af8d" stroke-width=".5" d="${path(outline)}Z"/>
  <g fill="#a3b88d" clip-path="url(#sz-outline)">${shrubs}</g>
  <path fill="#d9d2bd" stroke="#c7bda5" stroke-width=".49" d="${distant}"/>
  <path fill="none" stroke="#dad2bb" stroke-width="34" d="${lane}"/>
  <path fill="#7bb6ac" stroke="#518c85" stroke-width=".66" fill-rule="evenodd" d="${river + water}"/>
  <path fill="url(#sz-ripple)" opacity=".48" fill-rule="evenodd" d="${river + water}"/>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
   <path stroke="#fffced" stroke-width="6" d="${lane + road}"/>
   <path stroke="#fffced" stroke-width="1.9" d="${routes(false)}"/>
   <path stroke="#d6a864" stroke-width="1.5" stroke-dasharray="1 3.4" d="${lane + road}"/>
   <path stroke="#ac7d54" stroke-width="2.55" d="${routes(true)}"/>
   <path stroke="#fff1ce" stroke-width="1.79" d="${routes(true)}"/>
  </g>
  <path fill="#849791" stroke="#657b74" stroke-width=".41" d="${roofsNear}"/>
  <path fill="none" stroke="#b9c2aa" stroke-width=".56" d="${ridges}"/>
  <path fill="#fffced" stroke="#c7bda5" stroke-width=".35" d="${path(courtyard)}Z"/>
  <path id="sz-museum" fill="#b6c4bd" stroke="#526f69" stroke-width=".56" stroke-linejoin="round" d="${museum}"/>
  <path fill="none" stroke="#fffced" stroke-width="2.6" d="${approach}"/>
  <path fill="none" stroke="#bc8b50" stroke-width="1.25" stroke-dasharray="1 2.4" d="${approach}"/>
  <g fill="#719a69" stroke="#63865b" stroke-width=".18">${canopies}</g>
  <path fill="#fff1ce" stroke="#a47c53" stroke-width=".58" d="${spans}"/>`;
  return drawing;
}
