// The paving from the atrium to the street shares the terrain triangles.
// All dimensions below are in metres in the frame of OSM 560033614.
export const furongHall = { x: -270.1, z: -145.3, yaw: 0.346 };
export const courtLip = 30.65;
export function levelFurongCourt(
  heights: Float32Array,
  grid: { x: number; z: number; step: number; cols: number },
) {
  const { x, z, yaw } = furongHall,
    c = Math.cos(yaw),
    s = Math.sin(yaw);
  for (
    let j = Math.floor((-144 - grid.z) / grid.step);
    j <= Math.ceil((-102 - grid.z) / grid.step);
    j++
  ) {
    const dz = grid.z + j * grid.step - z;
    for (
      let i = Math.floor((-296 - grid.x) / grid.step);
      i <= Math.ceil((-222 - grid.x) / grid.step);
      i++
    ) {
      const dx = grid.x + i * grid.step - x;
      const u = dx * c - dz * s,
        v = dx * s + dz * c;
      // The centre line of way 151338238 runs from (-24.85,42.39)
      // to (57.82,51.03). Protect the full triangle strip at the road.
      const edge = 44.985 + 0.10461 * u - 4.6;
      const blend = Math.min(1, (u + 24) / 11, (27 - u) / 9, (v - 17) / 10, (edge - v) / 2);
      if (blend <= 0) continue;
      // Follow the crossfall along the street. Start the apron just beyond
      // the threshold to allow for interpolation across the 4 m grid.
      const street = 14.23 + 0.091 * u;
      const t = Math.min(1, (edge - v) / (edge - courtLip - 1.5));
      const y = street + (16.105 - street) * t;
      const k = j * (grid.cols + 1) + i;
      heights[k] = heights[k]! + (y - heights[k]!) * blend * blend * (3 - 2 * blend);
    }
  }
}
