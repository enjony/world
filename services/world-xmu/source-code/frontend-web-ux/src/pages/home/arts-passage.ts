import { artsApproach } from "./haibin-plan";
import { GradedPaving } from "./graded-paving";
import { artsPassage as passage, artsWalk } from "./arts-plan";
import { Campus, disk } from "./campus";
const plaster = "#ebe9de",
  metal = "#6f7776",
  sill = "#bbbcb5",
  glazing = "#3b545f";

// Model the upper storeys and two piers separately. The collision proxies
// follow the piers, so the passage works for walking in both directions.
export function coveredHall(c: Campus) {
  const { u, width, height } = passage;
  for (const [start, end, v, depth, h, front] of [
    [-24.275, 19.755, -17, 32, 17.2, 3.315],
    [-8.46, 20.47, -36.51, 7.18, 15.36, -32.92],
  ] as const) {
    const floor = (h - height) / 2;
    c.box((start + end) / 2, height + floor, v, end - start, h - height, depth, plaster);
    for (const [left, right] of [
      [start, u - width / 2],
      [u + width / 2, end],
    ] as const) {
      const x = (left + right) / 2;
      c.box(x, height / 2, v, right - left, height, depth, plaster);
      const back = v - depth / 2;
      c.solid(x, (front + back) / 2, right - left, front - back, h);
    }
  }
  for (let j = 0; j < 4; j++) {
    const y = 1.91 + 3.84 * j;
    c.box(6, y + 1.85, -40.27, 29.2, 0.27, 0.75, plaster);
    for (let i = 0; i < 9; i++) {
      const x = -6.77 + i * 3.19;
      if (j === 0 && Math.abs(x - u) < 3.69) continue;
      c.box(x, y, -40.16, 2.58, 1.89, 0.132, glazing);
      c.box(x, y, -40.26, 0.079, 1.92, 0.083, metal);
      c.box(x, y - 0.99, -40.33, 2.73, 0.15, 0.48, sill);
    }
  }
  c.box(6, 15.5, -36.51, 29.49, 0.28, 7.66, sill);
  // Rounded porch aligned with the small projection in OSM way 1486350758.
  c.box(u, 3.921, -41.45, 5.26, 0.48, 3.18, plaster);
  c.add(disk, u, 3.921, -43.04, 2.63, 0.48, 2.63, plaster);
  c.add(disk, u, 4.192, -43.04, 2.68, 0.098, 2.68, sill);
  c.box(u, height + 0.093, -19.03, width, 0.186, 42.24, plaster);
  c.box(u, 0.028, -16.06, width - 0.02, 0.056, 58.73, "#bcb8ae");
  for (const side of [-1, 1]) {
    const x = u + side * (width / 2 - 0.081);
    c.add(disk, x, 1.84, -43.04, 0.157, 3.67, 0.157, plaster);
    c.solid(x, -43.04, 0.314, 0.314, 3.68);
    c.box(x, 0.36, -19.29, 0.175, 0.72, 41.49, "#8e8981");
    for (let j = 0; j < 9; j++) {
      const v = 0.33 - j * 4.88;
      c.box(x, 1.81, v, 0.17, 3.62, 0.28, "#dad4c9");
      c.box(x - side * 0.08, 1.49, v, 0.051, 0.095, 0.3, "#b89661");
      c.box(x - side * 0.42, 0.061, v - 1.41, 0.11, 0.013, 2.38, "#d1b774");
    }
  }
  for (let j = 0; j < 10; j++) {
    const v = 1.14 - j * 4.43;
    c.box(u, height - 0.057, v, 0.38, 0.094, 1.23, "#f8f2da");
    c.box(u, 0.059, v, width - 0.24, 0.008, 0.034, "#8f918d");
  }
  const path = new GradedPaving(c);
  // The outer leg is a footpath beside the drive, not another road.
  for (let i = 1; i < 3; i++) {
    const a = artsWalk[i]!,
      b = artsWalk[i + 1]!;
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    c.place((a.x + b.x) / 2, (a.z + b.z) / 2, Math.atan2(b.x - a.x, b.z - a.z));
    path.box(0, 0.018, 0, 3.89, 0.067, d + 1.85, "#bcb5a6");
    for (const side of [-1, 1]) path.box(side * 1.81, 0.075, 0, 0.19, 0.12, d - 0.22, sill);
  }
  if (!c.scene.userData.recordLot) westApproach(c, path);
  path.finish();
}

// Continue the drive through the trees, stopping the kerbs before the open
// forecourt. The road itself shares the ground paint and grass mask.
function westApproach(c: Campus, path: GradedPaving) {
  const [, width, , points] = artsApproach;
  const { seed, base } = c;
  c.base = undefined;
  for (let j = 1; j < points.length - 1; j++) {
    const [x, z] = points[j - 1]!,
      [u, v] = points[j]!;
    const d = Math.hypot(u - x, v - z);
    c.place((x + u) / 2, (z + v) / 2, Math.atan2(u - x, v - z));
    for (const side of [-1, 1]) {
      const inset = j === 1 ? 5.5 : 0;
      path.box(side * (width / 2 + 0.17), 0.05, inset / 2, 0.25, 0.15, d - inset + 0.19, "#b8b09e");
      // Offset the two rows and leave the Arts stairs in view.
      const t = side * (width / 2 + 2.24 + c.rnd());
      const at = c.project(t, side * d * 0.21);
      if (at.x < 434 && !c.game.solid(at.x, at.z, 1.4))
        c.tree(t, side * d * 0.21, false, 1.17 + c.rnd() * 0.39);
    }
  }
  c.base = base;
  c.seed = seed;
}
