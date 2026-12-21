import { terrainHeight } from "./relief";
import { type Kerb } from "./transit-path";
import { type Obstacle } from "./game";
import { type Pair } from "./geography";

export function beside(p: Kerb, u: number, v: number) {
  return { x: p.x + u * p.dx - v * p.dz, z: p.z + u * p.dz + v * p.dx };
}

export function platformBase(p: Kerb) {
  const half = p.flag ? 0.665 : 4.19;
  const h = (u: number, v: number) => {
    const q = beside(p, u, v);
    return terrainHeight(q.x, q.z);
  };
  const slope = (h(half, 0) - h(-half, 0)) / (2 * half);
  let y = p.y;
  // A kerb can straddle several ground triangles. Check the perimeter
  // and interior of the apron, away from the centre and corner samples.
  for (let i = -16; i <= 16; i++)
    for (let j = -5; j <= 5; j++) {
      const u = (half * i) / 16;
      y = Math.max(y, h(u, ((p.flag ? 0.28 : 1.28) * j) / 5) - slope * u);
    }
  return { y: y + 0.035, slope };
}

// Leave the open front, both ends and the space under the canopy walkable.
// Solid objects and meshes use the same local frame as the Blender kit.
export function furniture(p: Kerb): Obstacle[] {
  const parts: Obstacle[] = [];
  function solid(u: number, v: number, w: number, d: number, height: number) {
    const outline: Pair[] = [];
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      const q = beside(p, u + (a * w) / 2, v + (b * d) / 2);
      outline.push([q.x, q.z]);
    }
    const dx = Math.abs(p.dx),
      dz = Math.abs(p.dz);
    parts.push({ ...beside(p, u, v), w: w * dx + d * dz, d: d * dx + w * dz, height, outline });
  }
  if (p.flag) solid(0, 0, 1.04, 0.29, 2.97);
  else {
    for (const x of [-2.35, 2.35]) solid(x, 0.67, 2.46, 0.72, 2.3);
    solid(0, 0.9, 1.25, 0.28, 2.32);
  }
  return parts;
}

// Face the readable side of the timetable while staying clear of the lane.
export function waitingPoint(p: Kerb, side = 1) {
  const point = beside(p, (p.flag ? 1.6 : 3.85) * side, p.flag ? -1.25 : -1.42);
  const target = beside(p, -side * 0.48, p.flag ? -0.71 : -0.34);
  return { point, yaw: Math.atan2(target.x - point.x, point.z - target.z) };
}
