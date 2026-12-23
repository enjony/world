import { type Outline, map } from "./geography";
import { terrainHeight } from "./relief";

// Use the same façade schedule in the model, the grade pass and both game
// quality tiers. Opposite edges of a rectangular footprint can both qualify.
export function bayWidth(id: number) {
  const use = map.buildingUses[id];
  return use === "apartments" || use === "residential"
    ? 3.21
    : use === "university"
      ? 4.31
      : 3.4 + (id % 4) * 0.13;
}
// Short modelled residences have no entrance in the exported kit. Edge
// numbers refer to the unfiltered OSM rings. Prefer a clear bay near a path
// with a gentle crossfall. Do not put steps on a tiny monument or a turret.
const compact: Record<number, number> = {
  156166983: 3,
  164548749: 7,
  164548750: 0,
  560033575: 3,
  560033578: 0,
  560033579: 0,
  560033581: 1,
  560033583: 1,
  560033584: 1,
  560033610: 0,
  560033611: 0,
  560033663: 6,
  560033664: 7,
  560033665: 3,
  560035878: 3,
  560035889: 0,
};
const college: Record<number, number> = {
  155906967: 2,
  156122793: 0,
  560033572: 4,
  560033574: 5,
  560033656: 1,
};
export function frontagePlan(outline: Outline, pitch: number, id?: number) {
  const small = id !== undefined ? compact[id] : undefined;
  const edges = [...outline, outline[0]!];
  const winding = outline.reduce(
    (sum, [x, z], i) => sum + x * edges[i + 1]![1] - z * edges[i + 1]![0],
    0,
  );
  const faces = outline.map(([a, b], i) => {
    const [u, v] = edges[i + 1]!;
    const width = Math.hypot(u - a, v - b);
    const yaw = Math.atan2(b - v, u - a) + (winding > 0 ? Math.PI : 0);
    const bays = Math.max(1, Math.floor(width / pitch));
    const door = bays % 2 ? 0 : (width / bays) * 0.5;
    return { x: (a + u) / 2, z: (b + v) / 2, width, yaw, bays, door, small: i === small };
  });
  const longest = Math.max(...faces.map((f) => f.width));
  return faces
    .filter((f) => f.width >= 12 || f.small)
    .map((f, index) => ({ ...f, index, entry: f.width > 14 && f.width >= longest - 0.01 }));
}
export function porchLevel(face: ReturnType<typeof frontagePlan>[number]) {
  const { x, z, door, yaw } = face,
    co = Math.cos(yaw),
    si = Math.sin(yaw);
  const grade = (v: number) => terrainHeight(x + door * co + v * si, z - door * si + v * co);
  return Math.max(grade(2.65), grade(1.1) - 0.11, grade(3.75) - 0.16);
}

// Five long walls already have a larger, labelled college portico. For four
// staggered neighbours use a free bay on the same lot. Keep the exported
// façade schedule separate so the Blender survey can still find old parts.
export function publicPorch(id: number, face: ReturnType<typeof frontagePlan>[number]) {
  const { index, entry, door, bays, width } = face;
  // Off the playable shore, retain the original scenery without foot physics.
  if (id === 1289670438 || id === 560033648) return;
  if (face.small) return 0;
  if (college[id] === index) return;
  // Keep the approach away from the grade change at the Furong Tunnel.
  if (id === 560033608 && (index === 3 || index === 0)) return index === 0 ? door : undefined;
  if (id === 560033571 || id === 1213243560) return index === 0 ? door : undefined;
  if (!entry) return;
  if (id === 552771905 && index === 3) return door + (3 * width) / bays;
  if (id === 560033659 && index === 1) return door - width / bays;
  return door;
}
