import { survey, type Point } from "./geography";
import { eastWalk, greenway, westApproach } from "./waterfront";

function path(points: Point[]) {
  return "M" + points.map(([x, z]) => x + " " + z).join("L");
}

function outline(points: Point[]) {
  return path(points) + "Z";
}

export function islandDrawing(plan: typeof import("./park-paths")) {
  const { pond, pier, routes, footprints, gallery } = plan;
  return `<path d="${outline(pond)}" stroke="#709c90" stroke-width="1.15" fill="#8cb7ad"/>
    <path d="${outline(pier)}" stroke="#967356" stroke-width=".5" fill="#ebd09d"/>
    <g stroke="#fff2ca" fill="none">${streetLines(routes)}</g>
    <path d="${outline(gallery) + footprints.map(([, , line]) => outline(line)).join("")}" fill="#bd7252" stroke="#814b38" stroke-width=".55"/>`;
}

// Group the locally supplied side streets by width instead of creating
// hundreds of SVG elements. Their coordinates stay in the same metre grid.
export function streetLines(streets: [number, number, Point[]][]) {
  const groups = new Map<number, string[]>();
  for (const [, width, points] of streets) {
    const parts = groups.get(width) ?? [];
    parts.push(path(points));
    groups.set(width, parts);
  }
  return Array.from(
    groups,
    ([width, parts]) => `<path stroke-width="${width}" d="${parts.join("")}"/>`,
  ).join("");
}

let cached: string | undefined;
export function baseDrawing() {
  if (cached) return cached;
  const {
    shore,
    west,
    island,
    avenue,
    jiefang,
    wuyi,
    pozi,
    taiping,
    xihu,
    southLanes,
    northLanes,
    eastRamp,
    islandRamp,
    pavilion,
    northGallery,
    southGallery,
    gate,
    square,
    round,
    northSteps,
    southSteps,
  } = survey;
  const eastLand = outline([...shore, [4500, shore.at(-1)![1]], [4500, shore[0]![1]]]);
  const westLand = outline([...west, [-4500, west.at(-1)![1]], [-4500, west[0]![1]]]);
  const banks = path(west) + path(shore);
  const roads = path(avenue) + path(jiefang.slice(1)) + path(wuyi) + path(xihu.slice(1));
  const lanes = path(pozi) + path(taiping) + path(jiefang.slice(0, 2)) + path(xihu.slice(0, 2));
  // Follow the same short eastern continuation to Wuyi Avenue as the walkable deck.
  const decks = path([...southLanes, wuyi[0]!]) + path([wuyi[0]!, ...northLanes]);
  const ramps = path(eastRamp) + path(islandRamp);
  const galleries =
    outline(northGallery) + outline(southGallery) + outline(square) + outline(round);
  // Both banks end at the edge of the survey. Fade the basemap at their
  // cut lines rather than drawing a fictitious channel across the city.
  cached = `<defs>
    <linearGradient id="cs-limit" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ede3cc" stop-opacity="0"/>
      <stop offset="1" stop-color="#ede3cc"/>
    </linearGradient>
    <pattern id="cs-paper" patternUnits="userSpaceOnUse" width="18" height="18" patternTransform="rotate(34)">
      <path stroke="#a7906560" stroke-width=".3" d="M0 0V18M9 0V18"/>
    </pattern>
    <pattern id="cs-flow" patternUnits="userSpaceOnUse" width="44" height="18" patternTransform="rotate(7)">
      <path fill="none" stroke="#ffffff50" stroke-width=".53" d="M0 6q5-3 11 0t11 0t11 0t11 0M6 13q5-3 11 0t11 0"/>
    </pattern>
    <pattern id="cs-groves" patternUnits="userSpaceOnUse" width="43" height="39" patternTransform="rotate(21)">
      <g fill="#79936e" opacity=".46">
        <circle cx="10" cy="9" r="6"/><circle cx="19" cy="13" r="5"/><circle cx="30" cy="31" r="6"/>
      </g>
      <g fill="#d6dba5"><circle cx="9" cy="7" r="4.6"/><circle cx="27" cy="30" r="5"/></g>
    </pattern>
    <pattern id="cs-trees" href="#cs-groves" patternTransform="scale(.32) rotate(24)"/>
    <clipPath id="cs-land"><path d="${eastLand + westLand}"/></clipPath>
    <clipPath id="cs-island"><path d="${outline(island)}"/></clipPath>
  </defs>
  <path d="M-4500 -4500H4500V4500H-4500Z" fill="url(#cs-flow)"/>
  <g fill="none" stroke-linejoin="round">
    <path d="${banks + outline(island)}" stroke="#cee2cf" stroke-width="43" opacity=".36"/>
    <path d="${banks + outline(island)}" stroke="#e9ead2" stroke-width="15" opacity=".51"/>
  </g>
  <path d="${eastLand + westLand}" fill="#e9dec3"/>
  <path d="${eastLand + westLand}" fill="url(#cs-paper)"/>
  <path d="${banks}" fill="none" stroke="#bdc69f" stroke-width="58" clip-path="url(#cs-land)"/>
  <path d="${banks}" fill="none" stroke="url(#cs-trees)" stroke-width="44" clip-path="url(#cs-land)"/>
  <path d="${banks}" fill="none" stroke="#748d7c" stroke-width="1.4"/>
  <path d="${outline(island)}" fill="#b2c79e" stroke="#789174" stroke-width="2.8"/>
  <path d="${outline(island)}" fill="url(#cs-groves)"/>
  <path d="${outline(island)}" stroke="#e8dfb0" opacity=".75" stroke-width="15" fill="none" clip-path="url(#cs-island)"/>
  <g stroke-linejoin="round" stroke-linecap="round" fill="none">
    <g class="map-streets" clip-path="url(#cs-land)" stroke="#fff8e6"></g>
    <path d="${path(westApproach)}" stroke="#c6ac86" stroke-width="21"/>
    <path d="${path(westApproach)}" stroke="#fff9e8" stroke-width="17"/>
    <path d="${path(eastWalk)}" stroke="#fff1bf" stroke-width="6"/>
    <g clip-path="url(#cs-island)">
      <path d="${path(greenway)}" stroke="#fff3c8" stroke-width="6"/>
      <g class="map-park"></g>
    </g>
    <path d="${roads}" stroke="#c6ac86" stroke-width="15"/>
    <path d="${roads}" stroke="#fff9e8" stroke-width="13.2"/>
    <path d="${roads}" stroke="#d2b58c" stroke-width=".68"/>
    <path d="${lanes}" stroke="#b17e53" stroke-width="9.5"/>
    <path d="${lanes}" stroke="#f6d495" stroke-width="7"/>
    <path d="${lanes}" stroke="#fff7db" stroke-width="1.75" stroke-dasharray="4 5"/>
    <path d="${decks + ramps}" stroke="#45534c55" stroke-width="13" transform="translate(2 4)"/>
    <path d="${decks}" stroke="#564a3a" stroke-width="11"/>
    <path d="${decks}" stroke="#ffeac1" stroke-width="8.8"/>
    <path d="${decks}" stroke="#b98c50" stroke-width="1.4" stroke-dasharray="9 4"/>
    <path d="${ramps}" stroke="#804f32" stroke-width="8"/>
    <path d="${ramps}" stroke="#f7ce82" stroke-width="5.5"/>
  </g>
  <g stroke-linejoin="round">
    <path d="${outline(pavilion) + galleries}" fill="#51372755" transform="translate(1.05 1.5)"/>
    <path d="${outline(northSteps) + outline(southSteps)}" stroke="#9c8161" stroke-width=".22" fill="#fbebc9"/>
    <path d="${galleries + outline(gate)}" fill="#bf6843" stroke="#763c2c" stroke-width=".52"/>
    <path d="${outline(pavilion)}" fill="#a33e25" stroke="#763c2c" stroke-width=".64"/>
    <path d="M-14.1 -17.5L-5.3 -7.6L5.7 -7.3L14.8 -16.9M-14.8 16.9L-5.7 7.1L5.3 7.4L14.1 17.5M-5.3 -7.6L-5.7 7.1M5.7 -7.3L5.3 7.4" fill="none" stroke="#f5bf75" stroke-width=".57"/>
    <path d="M0 -8V8" stroke="#f8d994" stroke-width="1.2"/>
  </g>
  <g fill="#ede3cc">
    <rect x="-4500" y="420" width="9000" height="150" fill="url(#cs-limit)"/>
    <rect x="-4500" y="570" width="9000" height="4000"/>
    <rect x="-4500" y="2340" width="9000" height="170" fill="url(#cs-limit)" transform="scale(1 -1)"/>
    <rect x="-4500" y="-4510" width="9000" height="2000"/>
  </g>`;
  return cached;
}
