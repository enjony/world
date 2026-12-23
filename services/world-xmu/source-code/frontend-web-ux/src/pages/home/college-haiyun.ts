import { haiyun } from "./public-places";
import { terrainHeight } from "./relief";
import * as T from "three";
import { Campus, disk, post } from "./campus";
import { canopy } from "./plants";
import { phaseTwoColleges } from "./college-haiyun-phase-two";
import { collegeFrames } from "./college-scenes";
import {
  pave,
  entrancePlinth,
  plinth,
  placeCollege,
  doors,
  inscription,
  jade,
  steps,
} from "./college-kit";
import { windowBay } from "./living-kit";

const white = "#eeeadd",
  brick = "#ae5e48",
  steel = "#313c40",
  blue = "#14377a",
  gray = "#b7b4a9";

function administration(c: Campus, maths: boolean) {
  placeCollege(c, maths ? collegeFrames.haiyunB : collegeFrames.haiyunA);
  // Two deep reveals between three channel-section brick piers.
  c.support(0, 4.96, 11.09, 15.33, 9.92, 1.12, white);
  c.solid(0, 10.83, 15.3, 1.68, 9.92);
  for (const s of [-1, 1]) {
    const x = s * 3.37;
    c.box(x, 4.57, 11.69, 5.25, 8.1, 0.26, jade);
    c.box(x, 4.44, 12.14, 5.56, 0.58, 1.39, white);
    c.box(x, 8.94, 12.14, 5.56, 0.74, 1.39, white);
    for (let j = -2; j <= 2; j++) {
      c.box(x + j * 1.19, 6.64, 11.84, 0.096, 3.87, 0.105, steel);
      c.box(x + j * 1.19, 2.38, 11.84, 0.096, 3.72, 0.109, steel);
    }
    c.box(x, 7.62, 11.85, 5.2, 0.096, 0.11, steel);
    doors(c, x, 0.6, 11.91, 3.1, 3.08);
  }
  for (const x of [-6.75, 0, 6.75]) {
    c.support(x, 4.98, 12.14, 1.86, 9.96, 1.29, brick);
    c.support(x, 0.89, 12.17, 1.9, 1.78, 1.31, white);
    c.solid(x, 12.13, 1.91, 1.43, 9.96);
    for (const s of [-1, 1]) c.box(x + s * 0.839, 5.88, 12.85, 0.17, 8.21, 0.295, brick);
    if (c.high)
      for (let j = 0; j < 35; j++)
        c.box(x, 1.91 + j * 0.225, 12.794, 1.52, 0.018, 0.036, "#be806a");
  }
  entrancePlinth(c, 0, 12.28, 13.4, 1.5, 0.6, gray);
  steps(c, 0, 13.01, 13.5, 4);
  pave(c, 0, 16.1, 16, 6.1, "#cac1af");
  if (maths) {
    inscription(c, "厦门大学数学科学学院", 0, 6.16, 12.83, 0.52, blue);
    inscription(c, "国家天元数学东南中心", 6.75, 6.16, 12.83, 0.52, blue);
    for (let j = 0; j < 7; j++) {
      c.box(-6.75, 4.61 + j * 0.57, 12.847, 1.04, 0.48, 0.093, "#b7c1c1");
      if (c.high) c.box(-6.75, 4.56 + j * 0.57, 12.91, 0.66, 0.043, 0.035, blue);
    }
  } else {
    c.box(0, 9.44, 12.46, 15.38, 1.16, 1.22, white);
    c.sign("厦门大学社会与人类学院", 0, 9.49, 13.1, 8.93, 0.83, "transparent", steel);
  }
}

const rock = new T.Shape();
rock.moveTo(-2.59, 0.04);
rock.lineTo(-2.77, 0.86);
rock.quadraticCurveTo(-2.76, 1.24, -2.1, 1.35);
rock.lineTo(0.8, 1.72);
rock.quadraticCurveTo(2.47, 1.87, 2.71, 1.37);
rock.lineTo(2.88, 0.36);
rock.lineTo(2.61, 0);
rock.closePath();
const granite = new T.ExtrudeGeometry(rock, {
  depth: 0.71,
  bevelSize: 0.083,
  bevelThickness: 0.071,
  bevelSegments: 2,
});

function filmAndMaths(c: Campus) {
  placeCollege(c, collegeFrames.haiyunC);
  c.support(0, 5.68, 11.18, 24.42, 11.36, 1.11, white);
  c.solid(0, 10.87, 24.38, 1.77, 11.36);
  c.support(-3, 5.71, 11.87, 4.91, 11.42, 0.45, white);
  for (let j = 0; j < 3; j++) {
    const y = 2.09 + j * 3.7;
    c.box(-2.06, y, 12.13, 0.55, 1.75, 0.21, steel);
    for (let i = 0; i < 3; i++) {
      const u = 1.68 + i * 4.06;
      windowBay(c, u, y, 11.83, 3.62, 2.88, steel);
      if (!j) c.support(u - 2.02, y, 11.95, 0.34, 3.78, 0.57, white);
      else c.box(u - 2.02, y, 11.95, 0.34, 3.78, 0.57, white);
      if (c.high) c.box(u, y - 0.44, 11.93, 3.6, 0.074, 0.068, steel);
    }
    if (j > 0) windowBay(c, -8.91, y, 11.84, 5.28, 2.73, steel);
  }
  c.add(disk, -3.58, 7.26, 12.16, 0.46, 0.13, 0.46, blue, 0, 0, Math.PI / 2);
  c.sign("C", -3.58, 7.27, 12.24, 0.57, 0.74, "transparent", "#f6f5e2");
  doors(c, -8.82, 0.45, 11.85, 4.68, 2.96);
  c.rooftop = true;
  c.box(-8.84, 3.89, 12.61, 6.58, 0.62, 2.74, white);
  c.rooftop = false;
  c.sign("厦门大学电影学院", -8.84, 3.91, 14, 4.67, 0.51, "transparent", steel);
  steps(c, -8.82, 12.12, 5.36, 3);
  plinth(c, 4.6, 13.35, 14.39, 2.94, 1.14, "#b5a895");
  c.solid(4.6, 13.35, 14.39, 2.94, 1.14);
  c.box(4.6, 1.09, 13.35, 14.55, 0.18, 3.04, "#d9cdbd");
  c.box(4.6, 1.19, 13.36, 14.01, 0.04, 2.49, "#8d924c");
  c.add(granite, 4.29, 1.25, 13.44, 1, 1, 1, "#c5af8b");
  c.solid(4.29, 13.84, 5.61, 0.87, 3);
  c.sign("数学科学学院", 4.29, 2.14, 14.24, 4.91, 0.67, "transparent", "#962d24");
  for (const x of [-1.2, 9.14]) {
    c.add(post, x, 4.03, 13.16, 0.173, 5.91, 0.178, "#937d63");
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4;
      c.add(
        canopy,
        x + Math.sin(a) * 1.05,
        6.9 + 0.37 * Math.cos(a * 3),
        13.16 + Math.cos(a),
        3.73,
        1.51,
        1,
        "#70873b",
        a,
        0,
        0.63,
      );
    }
  }
  pave(c, -0.4, 16.43, 24.6, 4.6, "#bfb3a0");
  for (let i = 0; i < 3; i++)
    c.support(8.65, 0.17 * (3 - i), 15.04 + i * 0.58, 5.9, 0.34 * (3 - i), 0.58, "#bcb5a4");
}

// The physics entrance bows out in six bays. The louvres, columns and
// cornices follow one radius so the side view shows depth between blades.
function physics(c: Campus) {
  placeCollege(c, collegeFrames.physics);
  const x = 5.1,
    radius = 15.37,
    sweep = 0.145,
    centre = 13.72 - radius;
  c.support(x, 9.33, 9.67, 16.17, 18.66, 0.75, white);
  c.solid(x, 9.69, 16.17, 0.76, 18.66);
  for (let j = -3; j <= 3; j++) {
    const u = x + j * 2.54;
    c.support(u, 9.42, 10.21, 0.64, 18.74, 0.58, brick);
    if (j < 3)
      for (let k = 0; k < 3; k++) windowBay(c, u + 1.27, 9.46 + 3.72 * k, 10.12, 1.96, 2.2, steel);
  }
  c.box(x, 4.32, 10.61, 12.36, 6.89, 0.51, steel);
  c.solid(x, 10.61, 12.34, 0.5, 7.8);
  doors(c, x, 0.9, 10.86, 4.06, 3.19);
  entrancePlinth(c, x, 12.62, 14.15, 3.68, 0.94, gray);
  steps(c, x, 14.44, 14.21, 6);
  const bay = 2 * radius * Math.tan(sweep / 2);
  for (let j = -3; j <= 3; j++) {
    const a = j * sweep;
    const u = x + radius * Math.sin(a),
      z = centre + radius * Math.cos(a);
    c.add(disk, u, 2.76, z, 0.276, 3.68, 0.276, white);
    c.solid(u, z, 0.54, 0.54, 4.61);
    c.box(u, 5.92, z, 0.154, 2.38, 0.31, white, a);
    if (j === 3) continue;
    const heading = a + sweep / 2;
    const panel = (
      y: number,
      w: number,
      h: number,
      d: number,
      offset: number,
      color: string,
      pitch = 0,
    ) => {
      const r = radius + offset;
      c.box(
        x + r * Math.sin(heading),
        y,
        centre + r * Math.cos(heading),
        w,
        h,
        d,
        color,
        heading,
        0,
        pitch,
      );
    };
    panel(4.53, bay + 0.11, 0.41, 0.88, 0.026, white);
    panel(5.94, bay, 2.51, 0.26, -0.23, jade);
    c.rooftop = true;
    panel(7.56, bay + 0.09, 0.99, 0.69, 0, white);
    c.rooftop = false;
    for (let k = 0; k < 8; k++)
      panel(4.92 + k * 0.277, bay - 0.05, 0.114, 0.356, 0.104, white, 0.17);
    for (let k = 0; k < 3; k++) panel(3.71 + k * 0.227, bay, 0.091, 0.29, -0.129, white, 0.17);
  }
  c.rooftop = true;
  c.box(x, 7.63, 13.83, 8.82, 1.18, 0.62, white);
  c.rooftop = false;
  c.sign("厦门大学物理科学与技术学院", x, 7.86, 14.16, 7.96, 0.67, "transparent", "#aa762a");
  c.sign(
    "COLLEGE OF PHYSICAL SCIENCE AND TECHNOLOGY",
    x,
    7.36,
    14.16,
    7.92,
    0.348,
    "transparent",
    "#8f6325",
  );
}

function laboratories(c: Campus) {
  // The first research building is the N–S west wing. Its east side faces
  // a narrow lane, separate from both the teaching and experimental blocks.
  placeCollege(c, collegeFrames.research);
  c.box(0, 9.38, 8.74, 16.98, 18.67, 0.65, white);
  c.solid(0, 8.81, 16.93, 0.66, 18.67);
  for (let j = 0; j < 5; j++) {
    for (let k = -2; k <= 2; k++) {
      if (k === 0 && !j) continue;
      windowBay(c, k * 3.24, 2.08 + 3.72 * j, 9.16, 2.89, 2.4, steel);
    }
    c.box(0, 3.52 + j * 3.72, 9.53, 17.24, 0.164, 1.88, white);
  }
  for (const s of [-1, 1]) c.box(s * 2.06, 9.41, 9.53, 0.39, 18.82, 1.58, white);
  // The lane is over a metre above the model origin on this hillside.
  // Set the sill and canopy from the approach, keeping upper windows fixed.
  const lane = c.project(0, 10.73);
  c.base = terrainHeight(lane.x, lane.z);
  doors(c, 0, 0.45, 9.25, 3.1, 2.89);
  steps(c, 0, 9.52, 4.17, 3);
  c.rooftop = true;
  c.box(0, 3.71, 10.11, 5.29, 0.74, 2.27, white);
  c.rooftop = false;
  c.sign("科研一号楼", 0, 3.75, 11.262, 3.45, 0.66, "transparent", steel);

  // Keep the south canopy and sign. The graded public wing supplies
  // the doors, windows and treads. The old closed doors crossed them.
  placeCollege(c, collegeFrames.teaching);
  c.base = haiyun.floor;
  c.rooftop = true;
  c.box(0, 3.27, 21.59, 14.01, 0.62, 3.11, white);
  c.rooftop = false;
  c.box(0, 3.27, 19.59, 14.01, 0.62, 1.15, white);
  for (const x of [-4.1, 0, 4.1]) c.box(x, 2.925, 21.05, 2.93, 0.077, 0.39, "#fff4c9");
  c.sign("海 韵 教 学 楼", 0, 3.27, 23.17, 6.87, 0.576, "transparent", "#916542");
}

export function haiyunColleges(c: Campus) {
  administration(c, false);
  administration(c, true);
  filmAndMaths(c);
  physics(c);
  laboratories(c);
  phaseTwoColleges(c);
}
