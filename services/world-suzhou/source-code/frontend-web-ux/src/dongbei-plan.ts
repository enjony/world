import { closest, dongbei, lerp, sample, transform, type Point, type Vec } from "./geography";

export const zAt = (x: number) => {
  const end = dongbei.findIndex((pt) => pt[0] > x);
  if (end <= 0) return dongbei.at(end === 0 ? 0 : -1)![1];
  const [u, v] = dongbei[end - 1]!,
    [q, t] = dongbei[end]!;
  return v + ((t - v) * (x - u)) / (q - u);
};
export function footway(x: number, z: number, r: number) {
  const line: Point[] = [
    [-338.5, -1296.7],
    [-315.6, -1290.4],
    [-302.9, -1280.7],
    [-299.4, -1230.5],
    [-286, -1208.2],
    [-251.2, -1211],
    [-249.6, -1180.4],
  ];
  return (
    line.some((p, i) => i && closest(x, z, line[i - 1]!, p) < r) ||
    closest(x, z, [-486.3, -1223.5], [-462.2, -1121.3]) < r
  );
}

// Each 10 m panel is cut along X. Shop walls and tree wells rotate to
// follow the street, so their corners can reach into the adjacent panel.
const east = -208;
const inner = 5,
  outer = 10.95,
  level = 0.025;
// Keep the same perpendicular width as the shop setback. Adjacent
// panels share one endpoint even through the steep bend at x = -425.
function margin(x: number, side: number) {
  if (side < 0 && x <= -308) return outer;
  const slope = (zAt(x + 5) - zAt(x - 5)) / 10;
  return outer * Math.hypot(1, slope);
}
export const cornerHouses = Array.from({ length: 6 }, (_, i) => ({
  x: -204.6 + i * 9.71,
  z: -1196,
  angle: -0.009,
  width: 9.33,
  depth: 8,
  id: 8523 + i,
  height: 6.217 + sample(31 + i) * 1.947,
}));
export const blocks = Array.from({ length: 48 }, (_, index) => {
  const x = east - index * 10 - 5;
  const z = zAt(x),
    a = zAt(x + 5),
    b = zAt(x - 5);
  const angle = Math.atan((a - b) / 10);
  const fronts = [-1, 1].flatMap((side) => {
    const south = side === 1;
    if ((south && x > -249) || (!south && x < -309)) return [];
    const id = 1280 + index * 2 + (south ? 1 : 2);
    const depth = 6.63 + sample(id) * 1.611;
    const [hx, hz] = transform(x, z, angle, 0, (10.69 + depth / 2) * side);
    const [px, pz] = transform(x, z, angle, 0, side * 7.795);
    const shop = footway(hx, hz, 6.74)
      ? undefined
      : {
          x: hx,
          z: hz,
          angle: angle + (south ? Math.PI : 0),
          width: 9.37,
          depth,
          id,
          height: sample(id + 80) > 0.267 ? 6.22 : 3.42,
        };
    const bed = footway(px, pz, 2.43)
      ? undefined
      : {
          x: px,
          z: pz,
          angle,
          width: 2.73,
          depth: 1.38,
          id,
          size: 0.852 + sample(id + 263) * 0.458,
        };
    return [{ shop, bed, sign: index % 3 !== 2 }];
  });
  const pavings = [-1, 1].flatMap((side) => {
    if ((side === 1 && x + 5 > -239) || (side < 0 && x + 5 < -314)) return [];
    const corners: [Vec, Vec, Vec, Vec] = [
      [x + 5, level, a + side * inner],
      [x - 5, level, b + side * inner],
      [x - 5, level, b + side * margin(x - 5, side)],
      [x + 5, level, a + side * margin(x + 5, side)],
    ];
    const slope = (corners[3][2] - corners[2][2]) / 10;
    return [{ side, corners, normalScale: Math.hypot(1, slope) }];
  });
  return { x, a, b, detailed: x > -423, fronts, pavings };
});

type Footprint = { x: number; z: number; angle: number; width: number; depth: number };
function overlaps(x: number, z: number, r: number, box: Footprint, trim = 0) {
  const dx = x - box.x,
    dz = z - box.z;
  const c = Math.cos(box.angle),
    s = Math.sin(box.angle);
  const u = dx * c + dz * s,
    v = dz * c - dx * s;
  const du = Math.max(0, Math.abs(u) - box.width / 2);
  const dv = Math.max(0, v - box.depth / 2 - trim, -v - box.depth / 2);
  return du * du + dv * dv < r * r;
}

// Undefined leaves the ordinary street, garden and entry walks in charge.
// Physical obstructions explicitly block even where a path overlaps a panel.
export function avenueWalk(x: number, z: number, r: number) {
  const t = (east - x) / 10,
    index = Math.floor(t);
  const panel = blocks[index];
  if (!panel) return;
  const offset = z - lerp(panel.a, panel.b, t - index);
  if (offset < 0 && x < -314) return;
  if (Math.abs(offset) < inner) return;
  const paving = panel.pavings.find((p) => p.side === Math.sign(offset));
  if (!paving) return;
  const edge = lerp(paving.corners[3][2], paving.corners[2][2], t - index);
  if ((edge - z) * paving.side < r * paving.normalScale) return;
  if (!r) return level;
  if (index === 0 && overlaps(x, z, r, cornerHouses[0]!, 0.09)) return false;
  for (let j = Math.max(index - 1, 0); j <= Math.min(index + 1, blocks.length - 1); j++) {
    const block = blocks[j]!;
    for (const { shop, bed } of block.fronts) {
      // The widest part of each trunk fits inside its stone tree well.
      if (bed && overlaps(x, z, r, bed)) return false;
      // Projecting stone sills at shop houses, shallow panes at courtyard fronts.
      if (shop && overlaps(x, z, r, shop, block.detailed ? 0.16 : 0.058)) return false;
    }
  }
  return level;
}
