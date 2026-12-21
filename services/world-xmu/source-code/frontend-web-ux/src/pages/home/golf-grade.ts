// Arc fitted to the roof in the public overhead image. The contour gives
// horizontal position only. Tie the estimated tee level to the end of the
// reservoir drive and blend it back into the sampled valley on both sides.
export const gallery = { x: -77.6, z: -734.4, radius: 69, start: -0.055, end: 0.745, floor: 52 };

export function levelGallery(
  heights: Float32Array,
  grid: { x: number; z: number; step: number; cols: number },
) {
  const { x, z, start, end, radius, floor } = gallery;
  // All terrain vertices within the deck and a complete triangle beyond
  // its lip must be level. Change the shared grid once, before GPU upload.
  const stride = grid.cols + 1;
  for (
    let j = Math.floor((z - grid.z) / grid.step);
    j <= Math.ceil((z + 101 - grid.z) / grid.step);
    j++
  ) {
    const dz = grid.z + j * grid.step - z;
    for (
      let i = Math.floor((x - 37 - grid.x) / grid.step);
      i <= Math.ceil((x + 82 - grid.x) / grid.step);
      i++
    ) {
      const dx = grid.x + i * grid.step - x;
      const a = Math.max(start, Math.min(end, Math.atan2(dx, dz)));
      const distance = Math.hypot(dx - radius * Math.sin(a), dz - radius * Math.cos(a));
      if (distance >= 30) continue;
      const t = Math.max(0, (distance - 11) / 19);
      const k = j * stride + i;
      heights[k] = floor + (heights[k]! - floor) * t * t * (3 - 2 * t);
    }
  }
}
