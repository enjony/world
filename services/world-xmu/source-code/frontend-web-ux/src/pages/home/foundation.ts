import { grid, terrainHeight } from "./relief";
import { bank } from "./kindergarten-bank";

// Along a straight edge the terrain is piecewise linear. Visit every
// triangle boundary, including the NE–SW diagonals between grid vertices.
// Checking only the centre and corners misses dips under long facades.
export function edgeLow(x: number, z: number, tx: number, tz: number) {
  const dx = tx - x,
    dz = tz - z;
  let low = Math.min(terrainHeight(x, z), terrainHeight(tx, tz));
  function sample(t: number) {
    low = Math.min(low, terrainHeight(x + t * dx, z + t * dz));
  }
  function crossings(start: number, delta: number) {
    const lo = Math.min(start, start + delta);
    const hi = Math.max(start, start + delta);
    for (let k = (Math.floor(lo / grid.step) + 1) * grid.step; k < hi; k += grid.step)
      sample((k - start) / delta);
  }
  crossings(x - grid.x, dx);
  crossings(z - grid.z, dz);
  crossings(x + z - grid.x - grid.z, dx + dz);
  // The kindergarten's terraces and stair cuts have sub-grid break lines.
  if (
    Math.min(x, tx) < bank.east &&
    Math.max(x, tx) > bank.west &&
    Math.min(z, tz) < bank.south &&
    Math.max(z, tz) > bank.north
  ) {
    const count = Math.ceil(Math.hypot(dx, dz) / 0.1);
    for (let i = 1; i < count; i++) sample(i / count);
  }
  return low;
}

// The two horizontal half-vectors come directly from the scaled instance
// matrix. Keep yaw and the real centre of each wing, including shifted lots.
export function supportLevel(x: number, z: number, wx: number, wz: number, dx: number, dz: number) {
  const ax = x - wx - dx,
    az = z - wz - dz,
    bx = x + wx - dx,
    bz = z + wz - dz;
  const cx = x + wx + dx,
    cz = z + wz + dz,
    ex = x - wx + dx,
    ez = z - wz + dz;
  return Math.min(
    terrainHeight(x, z),
    edgeLow(ax, az, bx, bz),
    edgeLow(bx, bz, cx, cz),
    edgeLow(cx, cz, ex, ez),
    edgeLow(ex, ez, ax, az),
  );
}

export function footingLevel(x: number, z: number, width: number, depth: number, yaw: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return (
    supportLevel(x, z, (c * width) / 2, (-s * width) / 2, (s * depth) / 2, (c * depth) / 2) - 0.16
  );
}
