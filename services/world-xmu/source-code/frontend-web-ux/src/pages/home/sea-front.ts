import { Campus, disk } from "./campus";
import { artsFront } from "./arts-plan";

const white = "#f5f4ef",
  frames = "#303f53",
  glazing = "#2c465e",
  trim = "#dcdedb";
// The road-facing facade has one tall slit at the western corner. The
// inscription sits on the curved head wall above the four-storey ribbon.
// Keep this elevation independent of the entrance under the western gallery.
export function artsSeafront(c: Campus) {
  const prior = c.finishKey;
  c.finishKey = "arts";
  c.place(artsFront.x, artsFront.z, artsFront.yaw);
  const bow = (x: number) => 1.19 + 0.062 * x + 1.53 * Math.cos((x + 10) * 0.125);
  const tilt = (x: number) => Math.atan(0.19125 * Math.sin((x + 10) * 0.125) - 0.062);
  c.box(0, 8.48, -3.22, 43.1, 16.96, 5.32, white);
  c.solid(0, -2.21, 43.1, 7.28, 17.1);
  for (let j = 0; j < 34; j++) {
    const x = -20.9 + j * 1.26;
    const west = j < 23,
      z = west ? bow(x) : 0.092 * x,
      a = west ? tilt(x) : -0.092;
    const h = west ? 20.3 + 0.041 * (7 - x) - 0.007 * Math.max(0, x - 1) ** 2 : 16.96;
    c.box(x, 6.88, z - 0.86, 1.305, 13.76, 1.78, glazing, a);
    for (let i = 0; i < 4; i++) {
      const y = i * 3.52;
      c.box(x, y + 0.52, z + 0.13, 1.301, 1.07, 0.54, white, a);
      c.box(x, y + 2.28, z + 0.12, 0.072, 2.51, 0.1, frames, a);
      c.box(x, y + 2.81, z + 0.14, 1.31, 0.074, 0.109, frames, a);
    }
    if (west) {
      c.box(x, (h + 13.65) / 2, z - 0.14, 1.314, h - 13.65, 1.24, white, a);
      c.box(x, h, z - 0.14, 1.328, 0.081, 1.31, trim, a);
    } else {
      c.box(x, 14.77, z - 0.28, 1.306, 3.66, 0.64, glazing);
      c.box(x, 16.69, z + 0.19, 1.3, 0.78, 1.63, white);
    }
  }
  // Deep fins, stacked vertical glazing and a white stair head at the shoulder.
  for (const x of [-20.05, -15.69]) {
    const z = bow(x) + 0.33;
    c.box(x, 10.14, z - 1.24, 2.73, 20.28, 3.37, white, tilt(x));
  }
  c.box(-17.89, 10.25, 2.26, 1.66, 19.18, 0.24, glazing);
  for (let j = 0; j < 6; j++) c.box(-17.89, j * 3.53 + 0.57, 2.48, 1.78, 0.59, 0.37, white);
  c.box(-17.89, 20.22, 2.43, 1.9, 1.65, 0.37, white);
  c.box(3.74, 19.38, -1.5, 3.41, 4.18, 3.74, white);
  c.box(2.16, 20.23, 0.33, 0.47, 2.87, 0.64, trim);
  // Column capitals meet the soffit. Upper terrace turns the south-east corner.
  for (const [x, y, r] of [
    [-7.86, 13.74, 0.49],
    [6.95, 13.68, 0.37],
    [16.53, 16.71, 0.48],
  ] as const) {
    const z = x < 0 ? 2.87 : 1.82;
    c.add(disk, x, y / 2, z, r, y, r, white);
    c.solid(x, z, r * 2, r * 2, y);
  }
  for (let i = 0; i < 3; i++) {
    const y = 6.09 + i * 3.79,
      w = i === 2 ? 26.55 : 28.2;
    c.box(7.98, y, 1.31, w, 0.56, 5.12, white);
    c.box(7.98, y + 0.37, 3.72, w, 0.46, 0.32, white);
    for (let j = 0; j < 4; j++) c.box(7.98, y + 0.69 + j * 0.198, 3.71, w, 0.028, 0.038, frames);
    for (let j = -9; j <= 9; j++)
      c.box(7.98 + j * 1.43, y + 0.938, 3.72, 0.036, 0.79, 0.048, frames);
    for (const x of [-3.71, 11.66, 19.64]) c.box(x, y + 0.65, 1.36, 1.21, 0.86, 0.77, "#c7cbc6");
  }
  for (const x of [7.91, 14.61, 21.07]) c.box(x, 15.36, 2.74, 0.53, 3.68, 0.66, white);
  c.box(14.21, 17.02, 1.73, 14.45, 0.98, 3.88, white);
  // Match each character to the tangent of the south parapet.
  [..."厦门大学艺术学院"].forEach((ch, i) => {
    const x = -13.26 + i * 1.949;
    c.sign(ch, x, 18.21 - x * 0.021, bow(x) + 0.571, 1.92, 2.23, "transparent", "#46484a", tilt(x));
  });
  // Reading of the small signature in 01 and 06 is tentative.
  [..."李岚清"].forEach((ch, i) => {
    const x = 0.29 + i * 0.82;
    c.sign(ch, x, 16.4, bow(x) + 0.576, 0.765, 0.99, "transparent", "#494545", tilt(x));
  });
  c.finishKey = prior;
  c.box(2.61, 16.37, bow(2.61) + 0.56, 0.419, 0.619, 0.113, "#634740", tilt(2.61));
}
