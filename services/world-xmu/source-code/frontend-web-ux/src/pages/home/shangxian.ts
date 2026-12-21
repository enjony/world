// Jiannan's entrance is the local origin. The pitch centre lies 8 m to its right.
// 厦门大学基建处《建南楼群（上篇）》 records 25 seating tiers.
// https://jjc.xmu.edu.cn/info/1018/53831.htm
// Two treads per tier, widths and total rise are estimates from photographs.
export const hall = { x: -728.2, z: 25.93, yaw: -0.194 };
const rows = 25;
export const stand = {
  left: -95,
  right: 111,
  rows,
  steps: rows * 2,
  top: 7.92,
  landing: 6.25,
  run: 21.6,
  approach: 8,
  endRun: 6,
};
export const podium = { halfWidth: 3, steps: 16 };
const cosine = Math.cos(hall.yaw);
const sine = Math.sin(hall.yaw);
export const bend = (x: number) => 0.0105 * Math.max(0, Math.abs(x - 8) - 53) ** 2;

// Keep the boundaries, step counts and podium shared with the exported stonework.
export const bays = [
  { a: stand.left - stand.endRun, b: stand.left, kind: "end" },
  { a: stand.left, b: -72, kind: "seats" },
  { a: -72, b: -69, kind: "stairs" },
  { a: -69, b: -5, kind: "seats" },
  { a: -5, b: -podium.halfWidth, kind: "stairs" },
  { a: -podium.halfWidth, b: podium.halfWidth, kind: "podium" },
  { a: podium.halfWidth, b: 5, kind: "stairs" },
  { a: 5, b: 85, kind: "seats" },
  { a: 85, b: 88, kind: "stairs" },
  { a: 88, b: stand.right, kind: "seats" },
  { a: stand.right, b: stand.right + stand.endRun, kind: "end" },
] as const;
type Kind = (typeof bays)[number]["kind"];
// The two brick walks break the seat rows into three groups. Each walk
// widens one tier and its corresponding tread, preserving the total run.
// Distances count up from the track, including the base of the dais.
function profile(perRow: 1 | 2) {
  const pitch = stand.run / (stand.rows + 2);
  const count = stand.rows * perRow;
  let distance = 0;
  return Array.from({ length: count }, (_, i) => {
    const tier = (i + 1) / perRow;
    const wide = tier === 8 || tier === 17;
    const depth = pitch / perRow + (wide ? pitch : 0);
    distance += depth;
    return {
      distance,
      depth,
      wide,
      back: stand.landing + stand.run - distance,
      height: (stand.top * (i + 1)) / count,
    };
  });
}
export const seats = profile(1);
const stairs = profile(2);
export const courses = (kind: Kind) => (kind === "stairs" || kind === "podium" ? stairs : seats);
export const daisLevel = stairs[podium.steps - 1]!;
export const edge = (across: number) => Math.max(stand.left, Math.min(stand.right, across));
export const taper = (across: number) =>
  Math.max(0, 1 - Math.abs(across - edge(across)) / stand.endRun);

export function standHeight(x: number, z: number) {
  const dx = x - hall.x,
    dz = z - hall.z;
  const across = dx * cosine - dz * sine;
  const scale = taper(across);
  if (scale <= 0) return 0;
  const along = dx * sine + dz * cosine - bend(edge(across));
  const distance = stand.landing + stand.run - along;
  if (distance <= 1e-9 || along <= -stand.approach) return 0;
  if (along <= stand.landing) return stand.top * scale * Math.min(1, 1 + along / stand.approach);
  const { kind } = bays.find(({ b }) => across <= b)!;
  // Choose the lower tread on a riser, allowing for the world rotation's roundoff.
  const tread = courses(kind).find((item) => distance <= item.distance + 1e-9)!;
  return scale * (kind === "podium" ? Math.max(tread.height, daisLevel.height) : tread.height);
}
