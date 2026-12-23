import { Campus, disk, post, ridge } from "./campus";
import { canopy, flowers } from "./plants";
import { poolEntry } from "./landmark-stairs";
import { artsSteps } from "./arts-plan";
import { collegeFrames } from "./college-scenes";
import { placeCollege, doors, entrancePlinth } from "./college-kit";

const ivory = "#e9e9de",
  metal = "#34434a",
  gold = "#bb8743";
function arts(c: Campus) {
  placeCollege(c, collegeFrames.arts);
  const { u, first, width, count, run, rise } = artsSteps;
  // The inscription returns over the studio stair. Stay outside the
  // walking line and the existing two portal columns.
  c.rooftop = true;
  c.box(u, 10.02, 5.74, 7.15, 0.35, 0.79, ivory);
  c.rooftop = false;
  c.sign("ART COLLEGE OF XIAMEN UNIVERSITY", u, 9.99, 6.153, 5.92, 0.319, "transparent", metal);
  for (const s of [-1, 1]) {
    c.box(u + s * 3.21, 7.29, 6.11, 0.123, 3.77, 0.084, "#bdb8ae");
    c.box(u + s * 3.21, 5.58, 5.75, 0.718, 0.59, 0.88, "#beb7a9");
    for (let i = 0; i < 7; i++) {
      const x = u + s * (width / 2 - 0.42),
        step = count - 1 - i,
        z = first - step * run;
      const y = (step + 1) * rise;
      c.add(post, x, y + 0.145, z, 0.173, 0.29, 0.182, "#994926");
      c.add(canopy, x, y + 0.346, z, 0.61, 0.58, 1, "#788841", 0.62 * i);
      c.add(flowers, x, y + 0.468, z, 0.64, 0.45, 1, i % 2 ? "#c14441" : "#c76595", 0.62 * i);
    }
  }
}

function law(c: Campus) {
  placeCollege(c, collegeFrames.law);
  // At the earlier faculty building the glass doors meet the top landing.
  for (const s of [-1, 1]) {
    doors(c, s * 1.17, 3.78, 2.26, 2.06, 3.21);
    c.box(s * 2.06, 4.27, 3.26, 0.46, 1.02, 0.49, "#947c5b");
    c.add(ridge, s * 2.06, 4.99, 3.26, 0.41, 0.48, 0.41, "#60834b");
  }
  c.add(disk, 0, 7.75, 4.425, 0.358, 0.059, 0.358, "#9b6c26", 0, 0, Math.PI / 2);
  for (let j = -3; j <= 3; j++) c.box(j * 0.79, 7.22, 3.23, 0.037, 0.166, 2.01, metal);

  // The new wing has its own entrance, with English lettering and lanterns.
  placeCollege(c, collegeFrames.lawEast);
  // The court here is level. A single low sill covers both door leaves.
  entrancePlinth(c, 0, 2.16, 7.88, 2.28, 0.115, "#9b503e");
  for (const s of [-1, 1]) {
    doors(c, s * 1.19, 0.099, 0.812, 2.18, 2.99);
    c.add(disk, s * 2.73, 2.82, 2.63, 0.337, 0.085, 0.337, gold);
    c.add(post, s * 2.73, 2.278, 2.63, 0.077, 0.19, 0.077, "#a73320");
    for (let j = 0; j < 5; j++)
      c.box(s * 2.01, 3.209, 0.77 + j * 0.91, 0.91, 0.036, 0.18, "#fff7e2");
  }
}

function swimming(c: Campus) {
  placeCollege(c, collegeFrames.pool);
  const { sill, glass } = poolEntry;
  c.support(0, 2.01, 11.67, 9.86, 3.99, 0.16, metal);
  for (const s of [-1, 1]) {
    doors(c, s * 1.748, sill, glass, 3.25, 3.43 - sill);
    c.box(s * 4.19, (sill + 3.47) / 2, 11.79, 1.12, 3.47 - sill, 0.12, "#406072");
    c.box(s * 4.19, 2.21, 11.92, 1.27, 0.096, 0.12, ivory);
  }
  for (let i = -4; i <= 4; i++) c.box(i * 1.061, 3.75, 11.79, 0.924, 0.495, 0.14, "#5a7885");
  c.box(0, 0.011, 15.48, 12.49, 0.049, 4.73, "#c0b6aa");
  for (let i = -4; i <= 4; i++) c.box(i * 1.31, 0.041, 15.48, 0.025, 0.012, 4.72, "#a09583");
}

export function coastalColleges(c: Campus) {
  arts(c);
  law(c);
  swimming(c);
}
