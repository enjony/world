export const groveName = "南光林间石阶";

// OSM 154987224, ends of the east wall (-512.8,-72) and (-516.5,-89.4).
// All entrance pieces share the same local frame and two terracotta treads.
export const canteen = {
  x: -514.65,
  z: -80.7,
  yaw: Math.atan2(17.4, -3.7),
  width: Math.hypot(17.4, 3.7),
  base: 9.95,
  rise: 0.132,
  landing: 1.91,
  bottom: 2.32,
  half: 3.7,
  rampStart: -7.6,
  rampBase: 10.01,
};
const c = Math.cos(canteen.yaw),
  s = Math.sin(canteen.yaw);
export function canteenSurface(x: number, z: number, ground: number) {
  const dx = x - canteen.x,
    dz = z - canteen.z;
  if (Math.abs(dx) > 5 || Math.abs(dz) > 9) return ground;
  const u = dx * c - dz * s,
    v = dx * s + dz * c;
  const { base, rise, landing, bottom, half, rampStart, rampBase } = canteen;
  if (v < 0 || v > bottom) return ground;
  if (Math.abs(u) <= half) return Math.max(ground, base + (v <= landing ? 2 : 1) * rise);
  if (u >= rampStart && u < -half && v <= landing) {
    const t = (u - rampStart) / (-half - rampStart);
    return Math.max(ground, rampBase + t * (base + 2 * rise - rampBase));
  }
  return ground;
}
