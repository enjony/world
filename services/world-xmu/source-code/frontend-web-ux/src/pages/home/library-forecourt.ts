import { type Campus, post, round } from "./campus";
import { canopy, flowers } from "./plants";
import { library, libraryProfile } from "./library-steps";
import { Paving } from "./postcard-paving";
import { road } from "./relief";

const stone = "#c3b6a1",
  trim = "#dbcebb",
  edging = "#7a7467";

// Cut the film's 48 columns of granite pavers to the bend in the road.
// Each corner follows the terrain, even where the verge narrows to one flag.
function forecourtPaving(c: Campus) {
  const paving = new Paving();
  const path = road(300925940);
  const bend = path.length - 2;
  function kerb(u: number) {
    const x = library.x + u;
    const k = x < path[bend]![0] ? bend - 1 : bend;
    const [x0, z0] = path[k]!;
    const [x1, z1] = path[k + 1]!;
    const slope = (z1 - z0) / (x1 - x0);
    return z0 + (x - x0) * slope - 3.5 * Math.hypot(1, slope) - library.z;
  }
  const width = library.halfWidth / 24;
  const start = 12.15;
  for (let i = 0; i < 48; i++) {
    const u = (i - 24) * width;
    const v = u + width;
    const a = kerb(u),
      b = kerb(v);
    const rows = Math.max(1, Math.round((Math.min(a, b) - start) / 0.65));
    for (let j = 0; j < rows; j++) {
      const z = start + j * 0.65;
      const end = j === rows - 1;
      const left = end ? a : z + 0.65,
        right = end ? b : z + 0.65;
      const border = i < 2 || i > 45 || i === 22 || i === 25;
      const tint = border ? "#938978" : (i * 5 + j * 3) % 7 < 2 ? "#b2a38d" : stone;
      paving.quad([u, 0.018, z], [u, 0.018, left], [v, 0.018, right], [v, 0.018, z], edging);
      paving.quad(
        [u + 0.006, 0.03, z + 0.006],
        [u + 0.006, 0.03, left - 0.006],
        [v - 0.006, 0.03, right - 0.006],
        [v - 0.006, 0.03, z + 0.006],
        tint,
      );
    }
  }
  paving.finish(c);
}

function lamp(c: Campus, x: number) {
  const metal = "#284544";
  const z = 11.08;
  c.add(post, x, 0.45, z, 0.18, 0.32, 0.18, metal);
  c.add(post, x, 1.63, z, 0.083, 2.33, 0.083, metal);
  c.add(post, x, 2.8, z, 0.17, 0.13, 0.17, metal, 0, Math.PI);
  c.add(round, x, 3.03, z, 0.235, 0.315, 0.235, "#f2e7c8");
  c.add(post, x, 3.25, z, 0.252, 0.13, 0.252, metal);
}

function boxwood(c: Campus, x: number, y: number, z: number, size: number, bloom: boolean) {
  c.add(round, x, y, z, size * 0.46, size * 0.4, size * 0.46, "#456331");
  for (let i = 0; i < 3; i++) {
    const a = ((i + c.rnd() * 0.3) * Math.PI) / 3;
    c.add(canopy, x, y, z, size, size * 0.94, 1, i ? "#6c903c" : "#4d713b", a);
    if (bloom) c.add(flowers, x, y + 0.1, z, size, size, 1, "#d95677", a);
  }
}

// Adapt the film's stone returns, boxwood urns and tall reading-room windows
// to the live grade. All dimensions are local to the library's south elevation.
export function libraryForecourt(c: Campus) {
  const { x, z, base, lower, halfWidth } = library;
  // Include the car's two contact discs. A previously valid save beside
  // the new planters should resume on clear ground, with its progress intact.
  const side = halfWidth + 2.5;
  const south = z + lower.first + 2.5;
  c.game.areas.push({
    name: "图书馆南门",
    en: "Library",
    rebuilt: true,
    outline: [
      [x - side, z - 1],
      [x + side, z - 1],
      [x + side, south],
      [x - side, south],
    ],
  });
  c.place(x, z);
  c.base = undefined;
  forecourtPaving(c);
  c.base = base;
  // Close the open underside of the arcade and the two wings down to grade.
  function footing(u: number, v: number, width: number, depth: number) {
    c.box(u, -1.99, v, width, 4, depth, "#958d80");
    c.box(u, -0.066, v, width + 0.086, 0.18, depth + 0.086, trim);
  }
  footing(0, -31, 79.97, 50.97);
  footing(-53.4, -28, 24.47, 86.97);
  footing(0, 4.43, 32.97, 10.91);
  // Dark glazing behind the main arch, above the existing glass doors.
  for (let i = -3; i <= 3; i++) {
    c.box(i * 1.04, 8.93, -0.942, 1.04, 6.95, 0.076, i % 2 ? "#24323c" : "#293a43");
    c.box(i * 1.04, 8.93, -0.861, 0.06, 6.95, 0.11, "#504a41");
    if (Math.abs(i) < 3) c.box(i * 1.04 + 0.52, 3.15, -0.706, 0.041, 0.51, 0.088, "#af8e5c");
  }
  for (const y of [7.68, 9.97]) c.box(0, y, -0.86, 7.28, 0.085, 0.12, "#504a41");
  for (const s of [-1, 1]) {
    footing(s * 23.63, -4.5, 14.43, 17.58);
    const u = s * (halfWidth + lower.halfWidth) * 0.5;
    const width = halfWidth - lower.halfWidth;
    c.box(u, -1.96, 11.06, width, 4.42, 2.36, edging);
    c.box(u, 0.25, 11.06, width + 0.06, 0.11, 2.41, trim);
    c.solid(u, 11.06, width + 0.06, 2.41, 3.2);
    lamp(c, u);
    for (let i = 0; i < 8; i++) {
      const a = u + ((i - 3.5) * width) / 8;
      c.box(a, -0.88, 12.25, width / 8 - 0.018, 2.12, 0.06, i % 3 ? stone : "#b4a48d");
      boxwood(c, a, 0.59, 10.71, 1.16, false);
      boxwood(c, a, 0.47, 11.64, 0.9, true);
    }
    // Keep a clear centre aisle from the road to the recessed doors.
    c.solid(s * 16.218, 5.52, 0.68, 8.84, 3.6);
    for (const y of [10.76, 16.73])
      for (const dx of [-2.693, -1.81, -0.904, 0.904, 1.81, 2.693])
        c.box(s * 23.63 + dx, y, 4.233, 0.049, 3.721, 0.089, "#574d40");
  }
  for (const [i, step] of libraryProfile().steps.entries()) {
    const { front, top, run, halfWidth: w } = step;
    const centre = front - run / 2;
    const low = i < lower.count;
    // The upper thirteen treads already exist in siming.glb.
    if (low) c.box(0, (top - 3) / 2, centre, 2 * w, 3 + top, run, stone);
    c.box(0, top - 0.015, front, 2 * w - 0.48, 0.038, 0.053, trim);
    for (const s of [-1, 1]) {
      const u = s * (w - 0.282);
      if (!low) {
        c.box(u, top + 0.09, centre, 0.61, 0.21, run, edging);
        c.box(u, top + 0.215, centre, 0.667, 0.071, run - 0.009, stone);
        if ([1, 6, 11].includes(i - lower.count)) {
          c.add(post, u, top + 0.47, centre, 0.31, 0.46, 0.31, "#ac5136", 0, Math.PI);
          c.add(post, u, top + 0.69, centre, 0.372, 0.08, 0.372, "#872924");
          boxwood(c, u, top + 0.95, centre, 0.96, false);
        }
      }
      for (const dx of [1.25, 4.54, 7.89, 11.14, 14.26])
        if (dx < w) c.box(s * dx, top, centre, 0.017, 0.009, run - 0.055, edging);
    }
  }
}
