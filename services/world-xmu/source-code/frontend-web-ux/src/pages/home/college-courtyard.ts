import * as T from "three";
import { Campus, disk, post } from "./campus";
import { arcade } from "./living-kit";
import { pave, plinth, placeCollege } from "./college-kit";
import { collegeFrames } from "./college-scenes";

// The site model in blender/architecture_school.py is not part of the playable
// siming.glb. Match its seven wings, two courts and 2025 aerial reference here.
// Keep the openings at the north edge of the covered courtyard walkable.
type Wing = readonly [west: number, east: number, north: number, south: number];
const wings: readonly Wing[] = [
  [-29, -6, 2, 11],
  [-6, 6, 2, 13],
  [6, 31, 2, 11],
  [-29, -18, -45, 2],
  [-18, 14, -25, -16],
  [-3, 3, -16, 2],
  [25, 31, -16, 2],
];
const wall = "#e4decf",
  light = "#f6f0df",
  glass = "#315465",
  bronze = "#696056";
const floor = 3.65,
  eave = 0.28 + 5 * floor;
const angle = collegeFrames.architecture[2];

// Closed rings give the clay roofs a long ridge; the central membrane
// rises towards a small peak in four increasingly steep pitches.
function loft(rings: readonly [x: number, y: number, z: number][]) {
  const surface = new T.BufferGeometry();
  const points: number[] = [];
  for (const [x, y, z] of rings)
    for (const [u, v] of [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ] as const)
      points.push(x * u, y, z * v);
  const end = points.length / 3 - 4;
  const faces = [0, 2, 1, 0, 3, 2, end, end + 1, end + 2, end, end + 2, end + 3];
  for (let k = 0; k < end; k += 4)
    for (let j = 0; j < 4; j++) {
      const a = k + j,
        b = k + ((j + 1) % 4);
      faces.push(a, b, b + 4, a, b + 4, a + 4);
    }
  surface.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  surface.setIndex(faces);
  const flat = surface.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}
const tile = loft([
  [1, 0, 1],
  [0.68, 1, 0.018],
]);
const fabric = loft([
  [1, -0.19, 1],
  [1, 0, 1],
  [0.57, 0.49, 0.57],
  [0.21, 1.1, 0.21],
  [0.027, 2.22, 0.027],
]);

function structure(c: Campus) {
  placeCollege(c, collegeFrames.architecture);
  for (const [i, [left, right, back, front]] of wings.entries()) {
    const x = (left + right) / 2,
      z = (back + front) / 2,
      w = right - left,
      d = front - back;
    c.box(x, eave / 2, z, w, eave, d, wall);
    c.solid(x, z, w, d, eave + 2.4);
    plinth(c, x, z, w + 0.18, d + 0.18, 0.325, "#ac9c87");
    c.rooftop = true;
    c.box(x, eave + 0.08, z, w + 0.57, 0.22, d + 0.57, light);
    if (i === 5) {
      c.rooftop = false;
      continue;
    }
    const turn = d > w ? Math.PI / 2 : 0;
    const length = Math.max(w, d) + 0.82,
      width = Math.min(w, d) + 0.84;
    const rise = Math.min(2.45, width * 0.227);
    c.add(tile, x, eave + 0.18, z, length / 2, rise, width / 2, "#bf6143", turn);
    c.box(x, eave + rise + 0.23, z, length * 0.69, 0.18, 0.33, "#95452f", turn);
    c.rooftop = false;
    if (c.high)
      for (const s of [-1, 1])
        for (let j = 1; j < 10; j++) {
          const t = 0.1 * j,
            side = (s * (1 - t * 0.982) * width) / 2;
          c.box(
            x + (turn ? side : 0),
            eave + 0.206 + t * rise,
            z + (turn ? 0 : side),
            length * (1 - 0.32 * t),
            0.065,
            0.12,
            "#af5032",
            turn,
          );
        }
  }
}

// Each interval follows an exposed face. The two open courts remain separate,
// with no borrowed windows on the adjoining party walls.
const faces: readonly (readonly [x: number, z: number, turn: number, width: number])[] = [
  [-17.5, 11, 0, 23],
  [0, 13, 0, 12],
  [18.5, 11, 0, 25],
  [-23.5, -45, 2, 11],
  [-2, -25, 2, 32],
  [28, -16, 2, 6],
  [-29, -17, -1, 56],
  [-18, -35, 1, 20],
  [-18, -7, 1, 18],
  [-3, -7, -1, 18],
  [3, -7, 1, 18],
  [-10.5, -16, 0, 15],
  [-10.5, 2, 2, 15],
  [14, -20.5, 1, 9],
  [8.5, -16, 0, 11],
  [14, 2, 2, 22],
  [25, -7, -1, 18],
  [31, 6.5, 1, 9],
  [31, -7, 1, 18],
];
function walls(c: Campus) {
  for (const [x, z, turn, w] of faces) {
    c.place(...collegeFrames.architecture);
    const at = c.project(x, z);
    c.place(at.x, at.z, angle + (turn * Math.PI) / 2);
    const end = x === 31;
    for (let j = 0; j < 5; j++) {
      const level = 0.28 + j * floor;
      const bays = end
        ? w === 9
          ? j === 0 || j === 4
            ? 3
            : 2
          : j === 4
            ? 6
            : 4
        : Math.round(w / 3.9);
      const pitch = w / bays;
      c.box(0, level + 3.51, 0.035, w, 0.125, 0.091, light);
      for (let k = 0; k < bays; k++) {
        const u = (k + 0.5) * pitch - w / 2;
        const width = end
          ? w === 18 && j === 4
            ? pitch * 0.82
            : 1.09
          : Math.min(1.96, pitch * 0.55);
        c.box(u, level + 1.8, 0.03, width, 2.1, 0.09, glass);
        c.box(u, level + 0.76, 0.11, width + 0.32, 0.135, 0.29, light);
        c.box(u, level + 1.8, 0.095, 0.071, 2.09, 0.065, light);
        if (c.high) {
          c.box(u, level + 2.36, 0.106, width, 0.08, 0.055, light);
          c.box(u, level + 2.88, 0.073, width + 0.27, 0.14, 0.18, light);
        }
      }
    }
    if (!end) continue;
    for (const s of [-1, 1]) {
      c.box(s * 1.99, eave + 1.6, 0.2, 4.7, 0.28, 0.64, light, 0, -s * 0.516);
      c.box(s * 4, eave / 2, 0.111, 0.225, eave, 0.195, "#c7bda7");
    }
    for (let i = 0; i < 12; i++)
      c.box(0, eave + 0.1 + i * 0.214, 0, 8 - i * 0.665, 0.23, 0.32, wall);
    c.add(disk, 0, eave + 1.06, 0.18, 0.55, 0.113, 0.55, "#b79e7d", 0, 0, Math.PI / 2);
    c.add(disk, 0, eave + 1.06, 0.25, 0.419, 0.066, 0.419, "#645651", 0, 0, Math.PI / 2);
  }
}

function atrium(c: Campus) {
  c.place(...collegeFrames.architecture);
  c.support(14, -0.061, -7, 22, 0.182, 18, "#8b5436");
  if (c.high)
    for (let i = 0; i < 48; i++) c.box(14, 0.034, 1.8 - i * 0.373, 21.94, 0.014, 0.022, "#593e2b");
  // Recessed lintel above the portal. Leave a 2.6 m passage, no collision
  // proxy for the soffit and no step across the route into the courtyard.
  for (const s of [-1, 1]) {
    const x = 19.5 + s * 3.42;
    c.support(x, 1.62, -16, 4.16, 3.24, 0.5, wall);
    c.solid(x, -16, 4.16, 0.5, eave);
  }
  arcade(c, 19.5, 0, -15.66, 2.68, 3.44, wall, false, 0.53);
  c.box(19.5, 10.98, -16, 11, 15.19, 0.17, "#567879");
  for (let i = 0; i <= 4; i++) c.box(14.08 + i * 2.709, 10.95, -16, 0.19, 15.12, 0.44, light);
  for (let j = 0; j <= 10; j++) c.box(19.5, 3.46 + j * 1.51, -16, 11.04, 0.146, 0.48, light);
  for (let j = 0; j <= 12; j++) c.box(14.06 + j * 0.907, 11, -16.51, 0.11, 15.2, 0.78, wall);
  for (let level = 1; level < 5; level++) {
    const y = 0.28 + level * floor;
    c.box(4.24, y, -7, 2.48, 0.23, 18, light);
    for (let i = 0; i < 10; i++) c.box(5.4, y + 0.58, 1.85 - i * 1.95, 0.09, 1.09, 0.09, bronze);
    for (let j = 0; j < 5; j++) c.box(5.4, y + 0.29 + j * 0.21, -7, 0.085, 0.062, 18, bronze);
  }
  const canopy = eave + 2.74;
  c.rooftop = true;
  c.add(fabric, 14, canopy, -7, 11.41, 1, 9.65, "#fffbe9");
  c.rooftop = false;
  for (const z of [-15.9, 1.9]) {
    for (let i = 0; i < 6; i++)
      for (const s of [-1, 1])
        c.box(4.95 + i * 3.62 + s * 0.84, eave + 1.3, z, 0.17, 3.34, 0.17, light, 0, s * 0.53);
    c.box(14, canopy - 0.22, z, 21.99, 0.28, 0.28, "#dbd6c3");
  }
  c.box(22.77, 2.15, -15.7, 2.96, 0.59, 0.12, "#945833");
  c.sign("厦门大学建筑与土木工程学院", 22.77, 2.15, -15.62, 2.86, 0.28, "transparent", "#ffe4b5");
}
// The aerial shows a narrow apron, parking bays and trees outside the
// northeast corner. Join the north portal to the edge of the existing road.
function forecourt(c: Campus) {
  c.place(...collegeFrames.architecture);
  c.base = undefined;
  const paving = "#b7b1a2";
  pave(c, 19.5, -38.55, 4.66, 21, paving);
  pave(c, 22.56, -22.03, 17.12, 12.12, paving);
  pave(c, 37.59, -9.31, 12.94, 47.64, "#93918a");
  pave(c, -1.44, 14.58, 65.12, 7.16, paving);
  pave(c, 0, 32.56, 3.08, 28.8, paving);
  for (let k = 0; k < 13; k++) {
    const z = -25.21 + k * 2.84;
    c.box(40.61, 0.083, z, 5.13, 0.018, 0.11, light);
    c.box(43.24, 0.083, z + 1.42, 0.11, 0.018, 2.84, light);
  }
  for (const u of [-1, 1]) {
    c.box(19.5 + u * 2.3, 0.053, -38.42, 0.13, 0.079, 20.82, light);
    for (let j = 0; j < 5; j++) {
      const x = u * (9.45 + j * 7.46);
      c.add(post, x, 1.81, 24.61, 0.204, 3.68, 0.21, "#715241");
      c.solid(x, 24.61, 0.43, 0.43, 3.68);
      c.crown(x, 24.61, 1.27 + 0.13 * Math.cos(j), 3.68);
    }
  }
  for (let j = 0; j < 7; j++) {
    const z = -32.91 + j * 7.84;
    c.support(-34.5, 1.71, z, 0.23, 3.46, 0.24, "#715241", 0, post);
    c.solid(-34.5, z, 0.47, 0.47, 3.46);
    c.crown(-34.5, z, 1.33, 3.46);
  }
}
export function architectureCourts(c: Campus) {
  structure(c);
  walls(c);
  atrium(c);
  forecourt(c);
}
