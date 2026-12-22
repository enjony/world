import { map, span, type Outline } from "./geography";
import { completeGrid } from "./heightmap";
import { terrainHeight } from "./relief";

export const libraryId = 409154036;
// The graded Blender lot uses its footprint centre. The axis of the entrance
// is offset from that centre, and the road below is over two metres lower.
export const library = {
  x: -834,
  z: -448,
  get base() {
    return libraryProfile().base;
  },
  halfWidth: 16.5,
  door: 0.69,
  opening: 3.5,
  upper: { count: 13, first: 9.62 + 0.57 / 2, run: 0.51, rise: 0.158 },
  lower: { count: 12, first: 12.64, halfWidth: 10.4 },
};
const { x, z, upper, lower } = library;

// The opening gate uses a provisional height grid. Sample the library only
// after the district survey arrives, then share the profile with movement.
let profile: ReturnType<typeof measure> | undefined;
export function libraryProfile() {
  if (!completeGrid) throw Error("Library needs the district survey");
  return (profile ??= measure());
}

function measure() {
  const footprint = map.buildings.find(([id]) => id === libraryId)![2];
  const centre = span(footprint);
  const base = terrainHeight(centre.x, centre.z);
  const foot = Math.min(
    ...[-1, 0, 1].map((s) => terrainHeight(x + s * lower.halfWidth, z + lower.first)),
  );
  const run = (lower.first - upper.first) / lower.count;
  const rise = (base - foot) / lower.count;

  // Existing treads overlap by 6 cm. The front edge of the next box sets the
  // actual riser. The lower flight continues from the road to their underside.
  const steps = [
    ...Array.from({ length: lower.count }, (_, i) => ({
      front: lower.first - i * run,
      run,
      top: (i + 1 - lower.count) * rise,
      halfWidth: lower.halfWidth,
    })),
    ...Array.from({ length: upper.count }, (_, i) => ({
      front: upper.first - i * upper.run,
      run: upper.run,
      top: (i + 1) * upper.rise,
      halfWidth: library.halfWidth,
    })),
  ];
  return { base, steps };
}

export function libraryHeight(px: number, pz: number) {
  const u = Math.abs(px - x),
    v = pz - z;
  if (u > library.halfWidth || v > lower.first || v < -library.door) return;
  if (v > upper.first && u > lower.halfWidth) return;
  if (!completeGrid) return;
  const { base, steps } = libraryProfile();
  if (v < upper.first - (upper.count - 1) * upper.run - 0.57) return base + 2;
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i]!;
    if (v <= step.front) return base + step.top;
  }
}

// The mapped south wall runs across the last treads. Recess only the central
// arch to the glass doors, leaving both wings and the source map intact.
export function libraryWalls(outline: Outline): Outline {
  const left = x - library.opening,
    right = x + library.opening;
  return outline.flatMap(([u, v], i): Outline => {
    const [a, b] = outline[(i + 1) % outline.length]!;
    if (u > left || a < right || v < z) return [[u, v]];
    const wall = (t: number) => v + ((b - v) * (t - u)) / (a - u);
    return [
      [u, v],
      [left, wall(left)],
      [left, z - library.door],
      [right, z - library.door],
      [right, wall(right)],
    ];
  });
}
