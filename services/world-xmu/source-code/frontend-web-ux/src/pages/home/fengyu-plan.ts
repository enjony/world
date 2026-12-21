// Local +x follows the long axis of the observed OSM footprint.
// Negative z faces the access path, positive z the uphill planting.
export const hall = { x: -456, z: -40.1, yaw: Math.atan2(11.5, 33.3), inset: 3.42 };
const cos = Math.cos(hall.yaw),
  sin = Math.sin(hall.yaw);
export const hallPoint = (u: number, v: number): [number, number] => [
  hall.x + u * cos + v * sin,
  hall.z - u * sin + v * cos,
];

export const hallFlights = [
  { u: 0, side: -1, width: 13.35, top: 12.69, landing: 1.27, count: 6, rise: 0.165 },
  { u: -11.55, side: 1, width: 2.97, top: 16.14, landing: 1.28, count: 3, rise: 0.145 },
  { u: 11.55, side: 1, width: 2.97, top: 15.59, landing: 1.28, count: 3, rise: 0.145 },
];
export const wallFace = 9.22,
  tread = 0.39;
export function hallSurface(x: number, z: number, ground: number) {
  const dx = x - hall.x,
    dz = z - hall.z;
  if (Math.abs(dx) > 22 || Math.abs(dz) > 21) return ground;
  const u = dx * cos - dz * sin,
    v = dx * sin + dz * cos;
  for (const f of hallFlights) {
    if (Math.abs(u - f.u) > f.width / 2) continue;
    const s = v * f.side - wallFace;
    if (s < 0) continue;
    const i = Math.max(0, Math.floor((s - f.landing) / tread) + 1);
    if (i < f.count) return Math.max(ground, f.top - i * f.rise);
  }
  return ground;
}
export function hallForecourt(x: number, z: number) {
  const dx = x - hall.x,
    dz = z - hall.z;
  if (Math.abs(dx) > 25 || Math.abs(dz) > 25) return false;
  const u = dx * cos - dz * sin,
    v = dx * sin + dz * cos;
  return Math.abs(u) < 19 && v < 0 && v > -20;
}
