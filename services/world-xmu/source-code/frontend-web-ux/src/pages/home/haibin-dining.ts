import { diningFrame, diningSteps } from "./haibin-plan";
import { terrainHeight } from "./relief";
import { Campus, disk, post, ridge } from "./campus";
import { canopy, flowers } from "./plants";

// OSM node 3196499328. The long elevation follows the service road. Its
// setback leaves room for the steps and avoids the bend on the west side.
const { x, z, heading } = diningFrame;
const ivory = "#f4f0de",
  aluminium = "#8b949c",
  steel = "#626968",
  glass = "#34505b",
  trim = "#ece6d7";
const oak = "#d6a778",
  honey = "#f2cc9d",
  lacquer = "#84422b";
const sides = [-1, 1];

function shell(c: Campus) {
  c.box(0, 0.014, 0, 25.4, 0.339, 15.8, "#d6cfc1");
  c.box(0, 6.11, 0, 25.4, 4.02, 15.8, ivory);
  c.box(0, 8.16, 0, 26.14, 0.28, 16.66, trim);
  c.box(0, 8.345, 0, 25.78, 0.09, 16.23, steel);
  c.box(-1, 8.92, -2.64, 6.18, 1.18, 4.02, ivory);
  c.box(-1, 9.55, -2.64, 6.61, 0.16, 4.45, trim);
  for (const s of sides) {
    c.box(s * 12.55, 2.06, 0, 0.3, 4.12, 15.78, ivory);
    c.solid(s * 12.55, 0, 0.3, 15.8, 8.34);
    c.box(s * 12.68, 4.06, 0, 0.37, 0.19, 15.78, trim);
    for (let j = -2; j <= 2; j++) {
      c.box(s * 12.75, 6.44, j * 2.88, 2.31, 1.66, 0.149, glass, Math.PI / 2);
      if (s === 1) c.box(12.74, 2.64, j * 2.88, 2.31, 1.78, 0.14, glass, Math.PI / 2);
    }
    // Continuous concrete sill and lintel around the two wings.
    for (const y of [1.49, 3.87]) {
      const h = y === 1.49 ? 1.63 : 0.47;
      if (s === 1) for (const u of sides) c.box(u * 8.273, y, 7.76, 8.31, h, 0.28, ivory);
      else c.box(0, y, -7.76, 24.81, h, 0.28, ivory);
    }
    for (let j = -3; j <= 3; j++) {
      const u = 3.39 * j;
      c.box(u, 6.43, s * 7.936, 3.04, 1.64, 0.205, glass);
      c.box(u, 6.43, s * 8.051, 0.058, 1.68, 0.068, ivory);
      c.box(u - 1.68, 6.12, s * 7.981, 0.19, 3.93, 0.193, trim);
    }
  }
  c.solid(0, -7.77, 25.26, 0.31, 8.34);
  c.box(0, 0.69, -7.76, 24.84, 1.07, 0.28, ivory);
  for (let j = -3; j <= 3; j++) {
    const u = j * 3.53;
    c.box(u, 2.33, -7.764, 3.46, 2.49, 0.143, "#749599");
    c.box(u - 1.69, 2.45, -7.76, 0.188, 2.87, 0.33, ivory);
    for (let i = -1; i <= 1; i++) c.box(u + i * 0.823, 2.49, -7.76, 0.044, 2.68, 0.22, steel);
    c.box(u, 3.19, -7.76, 3.42, 0.068, 0.25, steel);
  }
  // The street windows have exterior steel security grilles and condenser stacks.
  for (const side of sides) {
    c.solid(side * 8.26, 7.76, 8.31, 0.31, 8.34);
    c.box(side * 8.26, 0.58, 7.76, 8.31, 1.16, 0.28, ivory);
    for (let j = 0; j < 3; j++) {
      const u = side * (5.5 + 2.762 * j);
      c.box(u, 2.59, 7.84, 2.56, 2.11, 0.22, glass);
      for (let k = -7; k <= 7; k++)
        c.box(u + k * 0.169, 2.59, 8.013, 0.021, 2.12, 0.036, aluminium);
      for (const y of [1.56, 2.37, 3.62]) c.box(u, y, 8.023, 2.54, 0.032, 0.067, aluminium);
    }
    c.add(post, side * 8.89, 4.1, 8.082, 0.072, 8.2, 0.072, aluminium);
    for (let j = 0; j < 2; j++) {
      const px = side * 10.16,
        py = 0.57 + j * 0.705;
      c.box(px, py, 8.296, 1.119, 0.686, 0.586, "#d9d6cb");
      c.add(disk, px + 0.134, py, 8.61, 0.262, 0.054, 0.262, steel, 0, 0, Math.PI / 2);
      for (let k = -3; k <= 3; k++)
        c.box(px + 0.134 + k * 0.064, py, 8.64, 0.011, 0.495, 0.018, aluminium);
    }
  }
}

function porch(c: Campus) {
  const clad = "#727e88";
  c.box(-0.83, 3.871, 9.12, 14.96, 0.518, 3.73, clad);
  // Six slightly bowed panels carry the four gilded characters.
  for (let i = 0; i < 6; i++) {
    const u = (i - 2.5) * 1.31,
      front = 11.08 - 0.014 * u * u;
    const a = Math.atan(0.028 * u);
    c.box(u, 4.319, front - 0.28, 1.304, 1.344, 0.56, aluminium, a);
    if (i > 0 && i < 5)
      c.sign("海滨餐厅"[i - 1]!, u, 4.328, front + 0.021, 1.26, 1.28, "transparent", "#d3ad53", a);
  }
  for (let i = -4; i <= 4; i++)
    c.add(disk, i * 1.034, 3.603, 9.614, 0.117, 0.024, 0.117, "#fff7cf");
  for (const u of [-4, -0.147, 3.742]) {
    c.box(u, 1.908, 8.16, 0.568, 3.48, 0.616, clad);
    for (let k = 0; k < 4; k++) c.box(u, 0.952 + 0.739 * k, 8.473, 0.565, 0.021, 0.017, steel);
    c.solid(u, 8.15, 0.567, 0.61, 8.3);
  }
  c.box(-2.08, 0.754, 8.09, 3.29, 1.132, 0.49, clad);
  c.box(-2.08, 1.822, 8.091, 3.29, 1.021, 0.22, "#41545b");
  for (const s of sides) c.box(-2.08 + s * 0.55, 1.822, 8.239, 0.037, 1.025, 0.12, aluminium);
  c.box(-2.08, 2.894, 8.096, 3.29, 1.119, 0.49, "#e0bc72");
  c.add(disk, -2.08, 3.082, 8.375, 0.264, 0.073, 0.264, "#a52d1f", 0, 0, Math.PI / 2);
  c.sign("海滨餐厅", -2.08, 2.559, 8.361, 1.457, 0.234, "transparent", "#483932");
  c.solid(-2.08, 8.08, 3.334, 0.512, 8.35);
  c.box(1.79, 3.023, 8.05, 3.342, 1.123, 0.436, "#cdbd9e");
  for (let i = 0; i < 12; i++) c.box(1.79, 2.52 + i * 0.088, 8.279, 3.34, 0.017, 0.023, "#a29781");
  for (const s of sides) {
    const u = 1.79 + s * 1.379;
    c.box(u, 1.313, 8.152, 0.537, 2.294, 0.146, "#473d32");
    c.box(u - s * 0.265, 1.313, 8.249, 0.053, 2.294, 0.069, "#baa063");
    c.solid(u, 8.15, 0.537, 0.155, 2.49);
  }
  c.box(-4.942, 1.531, 8.585, 1.073, 2.694, 0.445, clad);
  c.sign("海滨小卖部", -4.942, 2.582, 8.822, 0.992, 0.24, "#94261a", "#ffedcf");
  c.box(-4.942, 1.564, 8.821, 0.922, 1.731, 0.029, "#d3c189");
  c.solid(-4.942, 8.585, 1.073, 0.445, 2.89);
  // Stepped paving narrows downhill. Keep the threshold close to the character's floor.
  c.box(-0.44, 0.09, 8.896, 10.79, 0.176, 2.07, "#b48472");
  const { count, first, run, top, drop, right, width, taper } = diningSteps;
  for (let j = 0; j < count; j++) {
    const w = width - j * taper,
      u = right - w * 0.5,
      v = first + j * run,
      y = top - j * drop;
    c.box(u, y - 0.057, v, w, 0.114, run, "#995b4b");
    c.box(u, y - 0.021, v + 0.159, w, 0.031, 0.036, "#d9bbaa");
  }
  for (let j = 0; j < 4; j++)
    c.add(post, 3.118, 0.621 - j * 0.035, 9.027 + j * 0.792, 0.028, 0.91, 0.028, aluminium);
  for (const y of [0.67, 1.084])
    c.box(3.118, y - 0.055, 10.214, 0.056, 0.057, 2.451, aluminium, 0, 0, 0.046);
  c.solid(3.118, 10.214, 0.06, 2.45, 1.1);
  c.box(8.814, 0.153, 10.022, 7.69, 0.427, 3.167, "#9a8875");
  c.box(8.814, 0.38, 10.022, 7.51, 0.066, 3.05, "#827755");
  c.solid(8.814, 10.022, 7.69, 3.17, 0.41);
}

function diningRoom(c: Campus) {
  c.box(0, 4.041, 0, 24.79, 0.129, 15.22, "#4a4137");
  for (let i = -32; i <= 32; i++) {
    c.box(0, 3.927, i * 0.23, 24.81, 0.139, 0.081, oak);
    if (i % 8 === 0)
      for (let j = -3; j <= 3; j++) c.box(j * 3.46, 3.83, i * 0.23, 1.94, 0.067, 0.126, "#fff9eb");
  }
  for (let i = -4; i <= 4; i++) {
    c.box(i * 2.54, 3.72, 0, 0.063, 0.071, 15.24, trim);
    for (let j = -3; j <= 3; j++) {
      const u = i * 2.54,
        v = j * 2.096;
      c.add(post, u, 3.601, v, 0.013, 0.21, 0.013, "#d8c9a9");
      c.add(ridge, u, 3.34, v, 0.171, 0.169, 0.171, (j + i) % 2 ? "#d32821" : "#dca74c");
    }
  }
  // Serving bays face the aisle, beside the street-side kiosk.
  c.box(-6.61, 0.821, 6.2, 10.42, 1.292, 1.803, oak);
  c.box(-6.61, 1.486, 6.2, 10.46, 0.092, 1.937, "#39322b");
  c.box(-6.61, 2.976, 6.2, 10.42, 1.141, 1.823, honey);
  for (let i = 0; i < 5; i++) {
    const u = -11.746 + i * 2.554;
    c.box(u, 2.037, 5.619, 0.14, 1.12, 0.47, lacquer);
    c.box(u, 2.326, 5.347, 2.519, 0.128, 0.115, "#443934");
    c.sign(
      ["面食", "汤品", "小吃", "大众菜", "饮品"][i]!,
      u,
      2.904,
      5.273,
      1.87,
      0.48,
      "#b27644",
      "#fff0ce",
      Math.PI,
    );
  }
  c.solid(-6.61, 6.2, 10.42, 1.85, 3.5);
  c.box(-12.25, 2.322, -0.34, 0.21, 2.018, 5.57, "#28282a");
  c.box(-12.134, 2.322, -0.34, 0.039, 1.889, 5.39, "#46587c");
  c.sign(
    "厦门大学   海滨餐厅",
    -12.104,
    2.41,
    -0.34,
    4.431,
    0.588,
    "transparent",
    "#d9dfec",
    Math.PI / 2,
  );
  for (const v of [-4.32, 1.594]) {
    for (const u of [-9.01, -6.34, -3.67, -1, 1.67, 4.34]) {
      c.box(u, 0.963, v, 0.831, 0.062, 3.876, honey);
      for (const s of sides) {
        c.box(u, 0.564, v + s * 1.617, 0.697, 0.76, 0.123, oak);
        const px = u + s * 0.692;
        c.box(px, 0.658, v, 0.397, 0.12, 3.78, "#cc7745");
        for (const n of sides) c.box(px, 0.391, v + n * 1.597, 0.333, 0.435, 0.11, oak);
      }
      c.solid(u, v, 1.804, 3.89, 1);
    }
    for (const u of [-10.851, -5.024, 3.004]) {
      c.box(u, 0.804, v, 0.387, 1.239, 3.956, oak);
      c.solid(u, v, 0.416, 3.956, 1.47);
      for (let i = -3; i <= 3; i++) {
        c.box(u, 1.481, v + i * 0.552, 0.285, 0.167, 0.31, "#5c5149");
        for (let n = 0; n < 3; n++)
          c.add(canopy, u, 1.667, v + i * 0.552, 0.596, 0.514, 1, "#578447", n * 1.047);
        if (i % 3 === 0)
          c.add(flowers, u, 1.774, v + i * 0.552, 0.43, 0.411, 1, "#e0766e", Math.PI / 2);
      }
    }
  }
}

export function haibinDining(c: Campus) {
  c.place(x, z, heading);
  c.lot = "海滨餐厅";
  c.base = terrainHeight(x, z) + diningFrame.base;
  shell(c);
  porch(c);
  diningRoom(c);
  c.lot = "";
  const seed = c.seed;
  c.tree(7.681, 10.13, false, 1.24);
  c.tree(5.807, 10.6, true, 0.412);
  c.seed = seed;
  c.base = undefined;
  c.place();
}
