// Siming b390034. Roofs visible in the aerial reference run slightly north
// of east. The reading room occupies the rounded end of the west wing.
export const teachingSite = [1117, -304, Math.PI / 26] as const;
export const branch = { x: 1084, z: -282 };
export const referenceBranch = { x: 884, z: -115 };
export const teachingAliases = [
  "海韵学生公寓分馆",
  "原信息工程分馆",
  "曾厝垵教学楼",
  "曾厝垵学生公寓分馆",
  "海韵学生公寓教学楼",
];
const [x, z, a] = teachingSite,
  c = Math.cos(a),
  s = Math.sin(a);
export function teachingPoint(u: number, v: number) {
  return { x: x + u * c + v * s, z: z - u * s + v * c };
}
export function nearTeaching(x0: number, z0: number) {
  if (Math.abs(x0 - 1154) < 20 && Math.abs(z0 + 342) < 14) return true;
  if (x0 < 1056 || x0 > 1173 || z0 < -326 || z0 > -259) return false;
  const u = (x0 - x) * c - (z0 - z) * s,
    v = (x0 - x) * s + (z0 - z) * c;
  return (
    (u > -51 && u < 50 && v > -18 && v < 17) ||
    Math.hypot(x0 - branch.x, z0 - branch.z) < 16 ||
    (Math.abs(u) < 12 && v < 39 && v >= 17)
  );
}
