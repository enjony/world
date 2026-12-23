import { Model, Finish as F, edge, frames, ivory, pane, wall, zinc, type Paint } from "./kit";
import { offset, type Pose } from "./survey";

const enamel: Paint = [0xf2efe6, 0x908c8f],
  iron: Paint = [0x353435, 0x414048];
const recess: Paint = [0x182129, 0x303844];

// The short Furong wings end in a single, vertically stacked stair window.
// The two outer leaves are mirrored where the stair faces the opposite court.
export function stairGable(m: Model, face: Pose, width: number, side: number) {
  m.frame(face);
  const half = width / 2;
  for (const s of [-1, 1]) {
    m.box(s * (half - 0.226), 9.34, 0.147, 0.46, 18.68, 0.34, enamel);
    m.box(s * 1.248, 9.34, 0.167, 0.51, 18.68, 0.347, enamel);
    m.box(s * 0.98, 22.29, 0.08, 0.18, 7.4, 0.18, wall);
  }
  for (let j = 0; j < 7; j++) {
    const y = j * 3.73;
    // Each sill caps the exposed brick infill. The last two storeys are rendered.
    if (j < 5) m.box(0, y + 3.55, 0.18, width + 0.51, 0.289, 0.396, enamel);
    if (j === 0) {
      const outside = half - 3.01;
      m.box(-side * (half * 0.5 + 0.5), 0.088, 0.16, half - 0.99, 0.176, 0.389, edge, F.Granite);
      m.box(side * (half - outside / 2), 0.088, 0.16, outside, 0.176, 0.389, edge, F.Granite);
    }
    if (!j) continue;
    // The small vent is opposite the door to the service riser.
    if (j <= 4) {
      const x = -side * 3.45;
      m.box(x, y + 2.16, 0.074, 0.78, 0.86, 0.167, pane, F.Glass);
      m.box(x, y + 2.649, 0.165, 0.946, 0.104, 0.39, wall);
    }
    m.box(0, y + 1.83, 0.052, 1.93, 3.16, 0.12, recess, F.RecessedGlass);
    m.tier(1);
    for (const s of [-1, 1]) m.box(s * 0.921, y + 1.82, 0.155, 0.082, 3.21, 0.12, frames, F.Steel);
    m.box(0, y + 1.83, 0.146, 0.047, 3.15, 0.086, frames, F.Steel);
    m.box(0, y + 1.72, 0.174, 1.82, 0.107, 0.092, iron, F.Steel);
    m.box(0, y + 0.199, 0.157, 2.11, 0.21, 0.441, enamel);
    m.box(0, y + 1.41, 0.244, 2.059, 0.064, 0.097, iron, F.Steel);
    m.tier(2);
    for (let i = -6; i <= 6; i++)
      m.box(i * 0.137, y + 0.85, 0.244, 0.024, 1.1, 0.026, iron, F.Steel);
    m.tier(0);
  }
  // Closed entrance grille at grade with a push bar on the adjacent service door.
  // Keep hardware and sill inside the wing collider.
  m.box(0, 1.65, 0.045, 2, 3.3, 0.123, recess, F.RecessedGlass);
  m.box(0, 3.16, 0.18, 2.13, 0.53, 0.34, wall);
  m.box(0, 0.049, 0.32, 2.12, 0.098, 0.64, edge, F.Granite);
  m.tier(1);
  for (const x of [-0.97, 0, 0.97]) m.box(x, 1.48, 0.28, 0.075, 2.86, 0.089, enamel, F.Steel);
  for (const y of [0.139, 1, 2.86]) m.box(0, y, 0.251, 1.97, 0.065, 0.096, enamel, F.Steel);
  for (let i = -7; i <= 7; i++)
    if (i) m.box(i * 0.12, 1.49, 0.281, 0.031, 2.72, 0.047, enamel, F.Steel);
  const x = side * 2.36;
  m.box(x, 1.27, 0.07, 1.16, 2.54, 0.15, iron, F.Steel);
  m.box(x, 1.25, 0.157, 1.05, 2.43, 0.048, [0xafa998, 0x888685], F.Steel);
  m.box(x, 0.047, 0.22, 1.24, 0.094, 0.45, edge, F.Granite);
  m.box(x, 2.58, 0.19, 1.29, 0.11, 0.41, edge, F.Granite);
  m.tier(2);
  for (const s of [-1, 1]) m.box(x + s * 0.347, 1.07, 0.23, 0.06, 0.13, 0.12, frames, F.Steel);
  m.box(x, 1.07, 0.302, 0.81, 0.08, 0.052, zinc, F.Steel);
  for (let i = 0; i < 6; i++) m.box(x, 0.18 + i * 0.045, 0.187, 0.84, 0.021, 0.023, zinc, F.Steel);
  m.tier(0);
}

// Raised metal lettering follows the curvature of each Ling Yun entrance.
// Coordinates are in a six-by-eight signwriter's grid.
const lettering: Record<string, number[][]> = {
  L: [[8, 0, 60]],
  I: [[38, 30]],
  N: [[0, 8, 60, 68]],
  G: [[67, 58, 18, 7, 1, 10, 50, 61, 64, 34]],
  Y: [
    [8, 34, 68],
    [34, 30],
  ],
  U: [[8, 1, 10, 50, 61, 68]],
  1: [
    [17, 38, 30],
    [10, 50],
  ],
  2: [[7, 18, 58, 67, 65, 0, 60]],
  4: [[50, 58, 48, 2, 62]],
  5: [[68, 8, 4, 54, 63, 61, 50, 10, 1]],
  6: [[68, 28, 6, 1, 10, 50, 61, 63, 54, 4]],
  7: [[8, 68, 20]],
  8: [[17, 28, 48, 57, 56, 14, 3, 1, 10, 50, 61, 63, 54, 16, 17]],
  9: [[0, 40, 62, 67, 58, 18, 7, 5, 14, 64]],
};
function letter(m: Model, id: string, y: number, height: number, depth: number) {
  const unit = height / 8,
    weight = height * 0.157;
  for (const run of lettering[id]!) {
    for (let i = 1; i < run.length; i++) {
      const a = run[i - 1]!,
        b = run[i]!;
      const ax = Math.floor(a / 10) - 3,
        ay = (a % 10) - 4,
        bx = Math.floor(b / 10) - 3,
        by = (b % 10) - 4;
      m.box(
        ((ax + bx) * unit) / 2,
        y + ((ay + by) * unit) / 2,
        depth / 2,
        Math.hypot(bx - ax, by - ay) * unit + weight * 0.65,
        weight,
        depth,
        iron,
        F.Steel,
        0,
        0,
        Math.atan2(by - ay, bx - ax),
      );
    }
  }
}

// The side galleries meet under the circular porch, between two solid wings.
// A transom and fixed lights continue on the return beside the entrance.
function gallery(m: Model, face: Pose, door: boolean) {
  m.frame(face);
  m.box(0, 1.73, 0.066, 5.85, 3.46, 0.084, recess, F.RecessedGlass);
  m.tier(1);
  for (const s of [-1, 1]) {
    m.box(s * 3, 1.755, 0.187, 0.31, 3.51, 0.394, wall);
    m.box(s * 1.18, 1.757, 0.144, 0.095, 3.51, 0.141, zinc, F.Steel);
    m.box(s * 2.01, 1.757, 0.144, 0.067, 3.51, 0.141, iron, F.Steel);
    m.box(s * 2.02, 0.24, 0.18, 1.71, 0.47, 0.31, edge, F.Granite);
  }
  m.box(0, 3.47, 0.183, 5.83, 0.23, 0.36, enamel);
  m.box(0, 2.59, 0.159, 5.77, 0.119, 0.14, iron, F.Steel);
  m.box(0, 1.725, 0.147, 0.065, 3.45, 0.14, iron, F.Steel);
  if (!door) {
    m.box(0, 0.24, 0.18, 2.41, 0.47, 0.31, edge, F.Granite);
    m.box(0, 1.03, 0.143, 5.75, 0.08, 0.103, frames, F.Steel);
    m.tier(0);
    return;
  }
  for (const s of [-1, 1]) {
    m.box(s * 0.581, 0.131, 0.19, 1.13, 0.256, 0.109, zinc, F.Steel);
    m.box(s * 0.581, 2.489, 0.186, 1.13, 0.118, 0.121, zinc, F.Steel);
    m.box(s * 0.581, 1.36, 0.136, 1.07, 0.049, 0.036, ivory, F.Steel);
    m.tier(2);
    m.box(s * 0.166, 1.255, 0.309, 0.05, 1.06, 0.066, ivory, F.Steel);
    for (const y of [0.826, 1.691]) m.box(s * 0.166, y, 0.202, 0.051, 0.058, 0.203, zinc, F.Steel);
    m.tier(1);
  }
  m.box(0, 2.83, 0.208, 1.28, 0.144, 0.211, iron, F.Steel);
  m.box(0, 2.801, 0.32, 1.13, 0.068, 0.052, 0xffefd6, F.Light);
  m.tier(0);
}

function louvres(m: Model, face: Pose) {
  m.frame(face);
  m.box(0, 1.28, 0.08, 1.97, 2.56, 0.137, frames, F.Steel);
  m.box(0, 2.638, 0.18, 2.19, 0.129, 0.455, edge, F.Granite);
  m.tier(1);
  for (const x of [-0.93, 0, 0.93]) m.box(x, 1.256, 0.159, 0.097, 2.51, 0.105, zinc, F.Steel);
  for (const y of [0.076, 2.47]) m.box(0, y, 0.181, 1.93, 0.12, 0.12, edge, F.Steel);
  m.tier(2);
  for (let i = 0; i < 18; i++)
    m.box(0, 0.2 + i * 0.126, 0.171, 1.85, 0.095, 0.086, [0xb4a997, 0x99969b], F.Steel, 0, -0.34);
  for (const s of [-1, 1]) m.box(s * 0.116, 1.18, 0.244, 0.049, 0.31, 0.077, frames, F.Steel);
}

// The front court faces the main pedestrian connection in each cluster.
export function entranceCourt(id: string) {
  return id === "LY4" || id === "LY9" ? 2 : id === "LY6" ? 3 : 0;
}

export function porch(
  m: Model,
  wing: Pose,
  width: number,
  length: number,
  top: number,
  id: string,
) {
  const front = offset(wing, 0, 0, Math.PI / 4);
  const span = width * 0.5;
  const returnWall = offset(wing, span + 3.04, span);
  const facade = offset(wing, span, span + 3.04, Math.PI / 2);
  gallery(m, facade, true);
  gallery(m, returnWall, false);
  louvres(m, offset(wing, length - 2.71, span));
  louvres(m, offset(wing, span, length - 2.71, Math.PI / 2));
  const tower = offset(wing, 0, 0, -entranceCourt(id) * (Math.PI / 2));
  for (const x of [-2.17, 2.17]) louvres(m, offset(tower, x, length + 0.515));
  // The tower numbers face the lake on the right-hand returns,
  // including the blocks whose porch opens into a different courtyard.
  m.frame(offset(tower, length - (id === "LY1" ? 1.96 : 2.82), span + 0.344));
  m.tier(1);
  const number = id.slice(2);
  letter(m, number, top - 5.62, 2.24, 0.125);
  // Individual metal letters are fastened normal to the fascia.
  const name = "LINGYUN" + number;
  for (let i = 0; i < name.length; i++) {
    const a = (i - 3.5) * 0.039 + (i === 0 ? 0.006 : i < 2 ? 0 : -0.006);
    m.frame(offset(front, 14.23 * Math.sin(a), 14.23 * Math.cos(a), a));
    m.tier(1);
    letter(m, name[i]!, 5.083, 0.52, 0.125);
  }
  m.frame(front);
  m.tier(2);
  for (const x of [-2.15, 2.15]) {
    m.column(x, 4.63, 11.91, 0.36, 0.082, frames, F.Steel, "pole");
    m.column(x, 4.579, 11.91, 0.288, 0.036, 0xffefd7, F.Light, "pole");
  }
}
