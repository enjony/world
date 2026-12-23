// The campus map puts the fan-shaped wing on Furong Road. The great stair
// faces the opposite bank of the plaza, west-northwest. Its centre line is
// about four metres north of the old mesh centre. See not-code/stairs.md.
// Distances from the edge of the portico to each nosing, top to bottom.
// Two runs of fifteen meet at a broad tread. One additional step carries
// the grating where the stair meets the square. See the photo notes.
const run = 0.305,
  lip = 51.9;
const nosings = Array.from(
  { length: 31 },
  (_, j) => (j + 1) * run + (j >= 15 ? 1.2 : 0) + (j === 30 ? 0.27 : 0),
);
export const science = {
  x: -700.44,
  z: -154.78,
  yaw: -Math.PI / 2 - 0.4,
  door: 44.19,
  lip,
  nosings,
  run,
  front: lip + nosings.at(-1)!,
  bands: [5.26, 7.29] as const,
  half: 13.95,
  risers: nosings.length,
  rise: 0.15,
  apron: 8.16,
  start: 68,
};
export const southStair = {
  x: -702,
  z: -151.1,
  yaw: -0.4,
  u: 15.47,
  door: 31.3,
  lip: 34.55,
  front: 42.9,
  start: 45.4,
};

// Local measurements of the near edges of drives 152570698 and 152570675.
// In each frame the road crosses the forecourt at a slight angle. Planting,
// paving and kerb breaks all use the same four corners.
function court(
  frame: { x: number; z: number; yaw: number },
  left: number,
  right: number,
  back: number,
  intercept: number,
  slope: number,
) {
  const { x, z, yaw } = frame,
    c = Math.cos(yaw),
    s = Math.sin(yaw);
  const point = (u: number, v: number): [number, number] => [x + u * c + v * s, z - u * s + v * c];
  const edge = (u: number) => intercept + slope * u;
  return [
    point(left, back),
    point(left, edge(left)),
    point(right, edge(right)),
    point(right, back),
  ];
}
export const westSquare = court(science, -18.8, 18.8, 51.8, 74.16, -0.0135);
export const southSquare = court(southStair, 10.22, 20.72, 39, 50.43, -0.32325);

// Flatten the foot of the great stair only. Otherwise the survey crossfall
// swallows the last two risers on the lake side. Blend back into the walks
// before the campus carriageway, on the shared rendering/physics grid.
export function levelScienceSquare(
  heights: Float32Array,
  grid: { x: number; z: number; step: number; cols: number },
) {
  const { x, z, yaw, front } = science;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const i0 = Math.round((x + front * s - grid.x) / grid.step);
  const j0 = Math.round((z + front * c - grid.z) / grid.step);
  const span = Math.ceil(30 / grid.step);
  for (let j = j0 - span; j <= j0 + span; j++) {
    const dz = grid.z + j * grid.step - z;
    for (let i = i0 - span; i <= i0 + span; i++) {
      const dx = grid.x + i * grid.step - x;
      const u = dx * c - dz * s,
        v = dx * s + dz * c - front;
      const blend = Math.min(1, (25 - Math.abs(u)) / 6, (11 - Math.abs(v)) / 6);
      if (blend <= 0) continue;
      const k = j * (grid.cols + 1) + i;
      heights[k] = heights[k]! + (science.apron - heights[k]!) * blend * blend * (3 - 2 * blend);
    }
  }
}
