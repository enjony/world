import { across, down, height, resolution, smooth, width, xMin, zMin, type Land } from "./land";

// Elevations across a 12 km square after a small coastal datum adjustment.
// Keep this outside the playable domain so changes cannot shift a step.
export const regionSide = 251,
  spacing = 48;
const radius = (regionSide - 1) / 2;
const xMax = xMin + width * resolution,
  zMax = zMin + height * resolution;
const localStep = (width * resolution) / across;
export function reliefGrid(bytes: ArrayBuffer) {
  if (bytes.byteLength !== regionSide * regionSide) throw Error("Truncated regional elevation");
  const values = new Uint8Array(bytes);
  const posts = new Float32Array(values.length);
  for (let i = 0; i < values.length; i++) {
    const v = values[i]!;
    // Low relief on the developed plain is largely buildings in the source.
    const m = v > 64 ? 64 + (v - 64) * 3 : v;
    posts[i] = v === 0 ? -13 : m - 12 - 5 * smooth((m - 8) / 13) * (1 - smooth((m - 23) / 33));
  }
  return posts;
}

// Omit the centre. Where a 48 m cell meets a 6 m campus edge, include all
// seven intervening posts. The two meshes then share the exact boundary.
export function regionalMesh(land: Land, bytes: ArrayBuffer) {
  const field = reliefGrid(bytes);
  const poses: number[] = [],
    faces: number[] = [];
  function vertex(x: number, y: number, z: number) {
    const id = poses.length / 3;
    poses.push(x, y, z);
    return id;
  }
  for (let j = -radius; j <= radius; j++)
    for (let i = -radius; i <= radius; i++) {
      const x = i * spacing,
        z = j * spacing;
      const cx = Math.max(xMin, Math.min(xMax, x)),
        cz = Math.max(zMin, Math.min(zMax, z));
      const d = Math.max(Math.abs(cx - x), Math.abs(cz - z));
      const edge =
        land.heights[
          Math.round((cz - zMin) / ((height * resolution) / down)) * (across + 1) +
            Math.round((cx - xMin) / localStep)
        ]!;
      const y = field[poses.length / 3]!;
      vertex(x, edge + (y - edge) * smooth(d / 285), z);
    }
  for (let j = -radius; j < radius; j++)
    for (let i = -radius; i < radius; i++) {
      const x = i * spacing,
        z = j * spacing;
      const alignedX = x >= xMin && x < xMax,
        alignedZ = z >= zMin && z < zMax;
      if (alignedX && alignedZ) continue;
      const a = (j + radius) * regionSide + i + radius,
        b = a + regionSide;
      // Index the face with a positive Y normal, then split its inner edge.
      const edge = alignedX
        ? z === zMax
          ? 3
          : z === zMin - spacing
            ? 1
            : -1
        : alignedZ
          ? x === xMax
            ? 0
            : x === xMin - spacing
              ? 2
              : -1
          : -1;
      if (edge < 0) {
        faces.push(a, b, a + 1, b, b + 1, a + 1);
        continue;
      }
      const corners = [a, b, b + 1, a + 1];
      const start = corners[edge]!,
        end = corners[(edge + 1) % 4]!,
        c = corners[(edge + 2) % 4]!,
        d = corners[(edge + 3) % 4]!;
      let last = start;
      const steps = spacing / localStep;
      for (let n = 1; n < steps; n++) {
        const u = poses[3 * start]! + ((poses[3 * end]! - poses[3 * start]!) * n) / steps;
        const v =
          poses[3 * start + 2]! + ((poses[3 * end + 2]! - poses[3 * start + 2]!) * n) / steps;
        const y = land.heights[((v - zMin) / localStep) * (across + 1) + (u - xMin) / localStep]!;
        const cur = vertex(u, y, v);
        faces.push(last, cur, d);
        last = cur;
      }
      faces.push(last, end, d, d, end, c);
    }
  // Ground outlying structures against the rendered triangles. This query
  // is only used outside the border cells that needed extra edge splits.
  function ground(x: number, z: number) {
    const a = x / spacing + radius,
      b = z / spacing + radius;
    const i = Math.floor(a),
      j = Math.floor(b);
    const tx = a - i,
      tz = b - j;
    const h = (ix: number, iz: number) => poses[((j + iz) * regionSide + i + ix) * 3 + 1]!;
    return tx + tz <= 1
      ? h(0, 0) * (1 - tx - tz) + h(1, 0) * tx + h(0, 1) * tz
      : h(1, 1) * (tx + tz - 1) + h(0, 1) * (1 - tx) + h(1, 0) * (1 - tz);
  }
  return { positions: new Float32Array(poses), indices: new Uint16Array(faces), ground };
}
