import { Campus, roof } from "./campus";
import { collegeFrames } from "./college-scenes";
import { plinth, placeCollege, doors, steps, trim, jade } from "./college-kit";
import { arcade, windowBay } from "./living-kit";

const limestone = "#e6dfd1",
  brick = "#9d4a38",
  shadow = "#30404a",
  cap = "#c05d3a";

// The original combined Jiageng lot only built the three towers at the head
// of the stairs. Its outermost northern footprint belongs to Baoxin Liying.
// Face the short end towards the lake, with the rear wall 55 m inland.
function management(c: Campus) {
  placeCollege(c, collegeFrames.jiageng1);
  const length = 55.24,
    height = 25.84,
    pitch = 3.68;
  const z = -length / 2;
  c.box(0, height / 2, z, 20.71, height, length, limestone);
  c.solid(0, z, 20.71, length, height + 3.66);
  plinth(c, 0, z, 20.93, length + 0.21, 0.74, "#a69a8c");
  c.rooftop = true;
  c.box(0, height + 0.12, z, 21.87, 0.29, length + 0.81, trim);
  c.add(roof, 0, height + 1.86, z, 10.97, 3.5, length / 2 + 0.51, cap);
  c.box(0, height + 3.63, z, 7.21, 0.19, length * 0.35, brick);
  c.rooftop = false;
  for (const s of [-1, 1]) {
    // Finely divided windows on the long walls, interrupted by a high
    // glazed stair core. The corner gables rise above the clay eaves.
    c.place(...collegeFrames.jiageng1);
    const side = c.project(s * 10.35, z);
    c.place(side.x, side.z, collegeFrames.jiageng1[2] + (s * Math.PI) / 2);
    for (let i = -6; i <= 6; i++) {
      const x = i * 4.16;
      if (!i) continue;
      for (let j = 0; j < 7; j++) {
        const y = 2.05 + j * pitch;
        c.box(x, y, 0.095, 2.51, 2.05, 0.19, shadow);
        c.box(x, y - 1.06, 0.21, 2.76, 0.18, 0.45, trim);
        c.box(x, y, 0.22, 0.085, 2.07, 0.079, "#c1ae95");
        if (c.high) c.box(x, y + 0.49, 0.22, 2.52, 0.084, 0.079, "#b5aea0");
      }
    }
    c.support(0, 13.65, 0.13, 5.28, 27.31, 0.57, brick);
    c.box(0, 13.58, 0.449, 3.56, 25.72, 0.135, jade);
    for (let j = 0; j < 7; j++) c.box(0, 3.58 + j * pitch, 0.51, 3.68, 0.44, 0.25, limestone);
    for (const t of [-1, 1]) c.box(t * 0.74, 13.42, 0.54, 0.105, 25.79, 0.12, trim);

    c.place(...collegeFrames.jiageng1);
    const end = c.project(0, s > 0 ? 0 : -length);
    c.place(end.x, end.z, collegeFrames.jiageng1[2] + (s > 0 ? 0 : Math.PI));
    c.rooftop = true;
    c.box(0, 14.29, 0.24, 9.63, 28.58, 0.63, brick);
    for (const t of [-1, 1]) {
      c.box(t * 7.26, 13.42, 0.19, 5.36, 26.84, 1.21, limestone);
      c.box(t * 7.26, 26.92, 0.22, 5.85, 0.29, 1.54, trim);
      for (let j = 0; j < 3; j++)
        c.box(t * (1.03 + j * 1.61), 29.02 - j * 0.78, -0.49, 1.68, 3.32, 2.24, brick);
    }
    c.rooftop = false;
    for (const t of [-1, 1]) {
      for (let j = 0; j < 7; j++)
        windowBay(c, t * 7.26, 2.22 + j * pitch, 0.885, 1.17, 1.93, "#bead93");
      c.support(t * 4.09, 14, 0.71, 0.39, 27.96, 0.36, trim);
    }
    arcade(c, 0, 0.41, 1.16, 7.21, 26.78, brick, true);
    for (let i = -2; i <= 2; i++) c.box(i * 1.06, 13.4, 0.82, 0.087, 24.81, 0.13, trim);
    for (let j = 0; j < 6; j++) c.box(0, 3.72 + j * pitch, 0.85, 6.6, 0.54, 0.22, limestone);
  }
}

function lakeEntrance(c: Campus, key: "jiageng1" | "jiageng2" | "jiageng4", name: string) {
  placeCollege(c, collegeFrames[key]);
  const z = key === "jiageng1" ? 1.05 : 1.34;
  c.support(0, 1.91, z, 6.35, 3.82, 0.46, shadow);
  c.solid(0, (z + 0.28) / 2, 6.38, z + 0.28, 3.82);
  for (const s of [-1, 1]) {
    doors(c, s * 1.27, 0.45, z + 0.24, 2.23, 2.96);
    c.support(s * 3.08, 2.05, z + 0.53, 0.46, 4.1, 1.38, limestone);
    c.support(s * 3.08, 0.48, z + 0.63, 0.68, 0.96, 1.48, "#b2997f");
    c.solid(s * 3.08, z + 0.55, 0.57, 1.39, 4.1);
  }
  c.rooftop = true;
  c.box(0, 3.97, z + 0.61, 7.55, 0.85, 1.93, limestone);
  c.box(0, 4.44, z + 0.62, 7.87, 0.22, 2.06, trim);
  c.rooftop = false;
  c.sign(name, 0, 3.99, z + 1.59, 5.31, 0.74, "transparent", "#715328");
  steps(c, 0, z + 0.52, 6.24, 3);
}

function zhongMingxuan(c: Campus) {
  placeCollege(c, collegeFrames.jiageng5);
  c.rooftop = true;
  c.box(0, 8.25, 0.74, 8.55, 16.5, 1.71, brick);
  for (let i = -2; i <= 2; i++)
    c.box(i * 1.58, 17.41 - Math.abs(i) * 0.78, 0.65, 1.6, 2.88, 1.81, brick);
  c.rooftop = false;
  for (const s of [-1, 1]) {
    c.support(s * 4.15, 7.92, 1.58, 0.41, 15.84, 0.43, trim);
    c.box(s * 8.23, 7.58, 0.49, 0.74, 15.16, 1.63, limestone);
  }
  c.solid(0, 0.81, 8.55, 1.78, 17);
  arcade(c, 0, 0.35, 2.2, 6.45, 14.88, brick, true, 0.89);
  for (let j = 0; j < 3; j++) c.box(0, 3.77 + 3.56 * j, 1.88, 6.08, 0.44, 0.29, limestone);
  for (const t of [-1, 1]) c.box(t * 1.34, 7.33, 1.84, 0.093, 13.19, 0.14, trim);
  doors(c, 0, 0.45, 1.99, 3.71, 3.16);
  c.rooftop = true;
  c.box(0, 3.97, 2.33, 6.04, 0.83, 1.35, trim);
  c.rooftop = false;
  c.sign("钟 铭 选 楼", 0, 4, 3.02, 4.72, 0.76, "transparent", "#6c492a");
  steps(c, 0, 2.23, 5.76, 3);
}

export function jiagengColleges(c: Campus) {
  management(c);
  lakeEntrance(c, "jiageng1", "保 欣 丽 英 楼");
  lakeEntrance(c, "jiageng2", "成 枫 楼");
  lakeEntrance(c, "jiageng4", "祖 营 楼");
  zhongMingxuan(c);
}
