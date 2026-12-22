import { terrainHeight } from "./relief";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Campus, disk } from "./campus";

// The terminal lies inside OSM way 911425804. Local +Z faces the exit to
// Siming South Road. The right-hand passenger doors are on the -X side.
const yaw = -0.392;
const black = "#17232b",
  glass = "#293e4b",
  rim = "#a8b5bd",
  white = "#f1f3ed";
const blue = "#46b4e1",
  yellow = "#ffbd24";

// The GLB supplies the coach body in game. The Blender schedule needs
// one shared profile for each shape across all four parked buses.
function profiles() {
  const body = new RoundedBoxGeometry(2.46, 2.58, 10.44, 2, 0.19).scale(
    1 / 2.46,
    1 / 2.58,
    1 / 10.44,
  );
  const cap = new RoundedBoxGeometry(2.4, 0.42, 1, 1, 0.12).scale(1 / 2.4, 1 / 0.42, 1);
  return { body, cap };
}
let coach: ReturnType<typeof profiles> | undefined;

function bus(c: Campus, paint: string, route: string) {
  const previousFinish = c.finishKey;
  c.finishKey = "vehicle";
  // Paint and glazing share the other road vehicles' daylight reflections.
  const pane = (...args: Parameters<Campus["box"]>) => {
    c.finishKey = "bus-glass";
    c.box(...args);
    c.finishKey = "vehicle";
  };
  const gold = paint === yellow,
    side = gold ? paint : white;
  const box = c.box.bind(c);
  c.solid(0, 0, 2.52, 10.42, 3.29);
  const shapes = c.scene.userData.recordLot ? (coach ??= profiles()) : undefined;
  if (shapes) {
    const { body, cap } = shapes;
    c.add(body, 0, 1.67, 0, 2.46, 2.58, 10.44, side);
    c.add(body, 0, 2.14, 0, 2.482, 1.6, 10.51, black);
    c.add(body, 0, 2.95, 0, 2.48, 0.21, 10.46, paint);
    c.add(cap, 0, 0.51, 0, 2.47, 0.32, 10.49, paint);
  }
  // Undercarriage and axle housings close the daylight gap below the skirt.
  box(0, 0.245, 0, 1.96, 0.21, 9.17, "#151c20");
  for (const z of [-2.98, 2.78]) box(0, 0.296, z, 2.27, 0.39, 0.51, "#20272a");
  box(0, 0.345, 0, 2.08, 0.22, 9.75, black);
  // Roof condenser and shallow intake over the driver.
  for (const [z, w, d] of [
    [-2.18, 1.76, 2.96],
    [3.5, 1.45, 1.01],
  ] as const) {
    if (shapes) c.add(shapes.cap, 0, 3.135, z, w, 0.25, d, paint);
    for (let i = -3; i <= 3; i++)
      box(0, 3.266, z + i * d * 0.086, w * 0.73, 0.015, 0.045, "#405564");
  }
  for (const s of [-1, 1]) {
    // The window panels leave black gaskets and a continuous belt rail.
    for (let j = 0; j < 8; j++) {
      const z = -4.41 + 1.26 * j;
      if (s === -1 && (j === 3 || j === 7)) continue;
      pane(s * 1.243, 2.124, z, 0.023, 1.317, 1.186, glass);
      box(s * 1.259, 2.572, z, 0.015, 0.18, 1.155, "#4b6370");
      box(s * 1.242, 0.994, z, 0.024, 0.465, 0.017, "#8c9ca4");
    }
    box(s * 1.238, 1.307, 0, 0.021, 0.072, 10.03, paint);
    c.sign(
      "厦门公交",
      s * 1.25,
      0.997,
      1.23,
      1.38,
      0.287,
      "transparent",
      gold ? "#a32e1e" : "#145278",
      (s * Math.PI) / 2,
    );
    for (const z of [-2.98, 2.78]) {
      const wheel = (x: number, r: number, t: number, tint: string) =>
        c.add(disk, s * x, 0.487, z, r, t, r, tint, 0, Math.PI / 2);
      wheel(1.223, 0.579, 0.052, black);
      wheel(1.196, 0.489, 0.211, "#26282a");
      wheel(1.302, 0.317, 0.045, rim);
      wheel(1.33, 0.226, 0.023, "#495867");
      wheel(1.354, 0.118, 0.05, "#9da4a7");
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        box(
          s * 1.347,
          0.487 + 0.171 * Math.sin(a),
          z + 0.171 * Math.cos(a),
          0.02,
          0.04,
          0.04,
          "#dde0d7",
        );
      }
    }
    for (const z of [-4.63, 0.89, 3.59]) box(s * 1.251, 0.72, z, 0.05, 0.066, 0.161, "#ff9221");
    box(s * 1.26, 2.66, 4.99, 0.65, 0.064, 0.084, black);
    box(s * 1.53, 2.45, 4.99, 0.177, 0.45, 0.156, black);
    box(s * 1.53, 2.45, 4.899, 0.13, 0.37, 0.032, rim);
  }
  for (const z of [-0.63, 4.36]) {
    box(-1.261, 1.569, z, 0.057, 2.47, 1.269, black);
    for (const s of [-1, 1]) {
      pane(-1.296, 1.67, z + s * 0.303, 0.027, 2.07, 0.521, glass);
      box(-1.317, 1.51, z + s * 0.131, 0.025, 0.537, 0.041, "#e6b04f");
      box(-1.317, 1.1, z + s * 0.303, 0.025, 0.052, 0.527, rim);
    }
    box(-1.31, 0.413, z, 0.104, 0.078, 1.197, rim);
  }
  // Glazed windscreen, paired wipers and recessed destination display.
  box(0, 1.919, 5.232, 2.24, 1.51, 0.108, black);
  pane(0, 1.937, 5.289, 2.12, 1.181, 0.018, glass);
  box(0, 2.39, 5.303, 2.105, 0.21, 0.006, "#405c6b");
  box(0, 2.733, 5.242, 1.96, 0.338, 0.065, "#11191d");
  if (gold) {
    box(0, 0.489, 5.236, 2.25, 0.175, 0.068, "#cc4429");
    box(0.77, 1.501, 5.308, 0.45, 0.214, 0.013, "#89b44d");
    c.sign("厦大", 0.77, 1.5, 5.317, 0.36, 0.18, "transparent", "#ffeb84");
  }
  c.sign(route, 0, 2.731, 5.279, 1.846, 0.277, "transparent", "#ffbc45");
  box(0, 0.836, 5.203, 2.33, 0.609, 0.085, paint);
  box(0, 1.151, 5.254, 2.134, 0.122, 0.104, black);
  pane(0, 2.112, -5.253, 2.131, 1.131, 0.057, glass);
  for (let i = 0; i < 6; i++) box(0, 0.713 + 0.093 * i, -5.239, 1.519, 0.048, 0.064, "#465360");
  for (const s of [-1, 1]) {
    box(s * 0.551, 1.605, 5.327, 0.035, 0.772, 0.025, black, 0, -0.67);
    box(s * 0.734, 1.866, 5.332, 0.032, 0.615, 0.03, black, 0, -0.248);
    box(s * 0.869, 0.836, 5.259, 0.502, 0.226, 0.084, black, 0, s * 0.22);
    box(s * 0.869, 0.842, 5.308, 0.39, 0.133, 0.04, "#fff4cf", 0, s * 0.22);
    box(s * 1.021, 0.922, -5.224, 0.149, 0.61, 0.089, "#bd3a2b");
    box(s * 1.021, 1.018, -5.275, 0.15, 0.085, 0.015, "#fe9832");
    box(0, 0.573, 5.261 * s, 0.482, 0.166, 0.068, "#64ac75");
  }
  c.add(disk, 0, 0.949, 5.261, 0.097, 0.064, 0.097, rim, 0, 0, Math.PI / 2);
  c.finishKey = previousFinish;
}

function platform(c: Campus) {
  const b = c.box.bind(c);
  b(-7.69, 0.081, -1.74, 3.64, 0.156, 12.5, "#ded6bf");
  b(-7.69, 0.169, -1.74, 3.42, 0.035, 12.29, "#af6141");
  b(-6.24, 0.195, -1.74, 0.183, 0.018, 12.12, "#e5b44a");
  for (let i = -3; i <= 3; i++) b(-7.68, 0.191, -1.74 + i * 1.48, 3.37, 0.009, 0.016, "#764c3c");
  // Curved silver name board above the timetable, facing the boarding bay.
  const x = -8.89;
  for (const z of [-5.69, -2.7, 0.29, 3.28]) {
    b(x, 1.511, z, 0.123, 2.65, 0.123, "#6f8189");
    b(-7.953, 2.82, z, 2.23, 0.121, 0.114, "#62767e", 0, 0.06);
    c.solid(x, z, 0.14, 0.14, 2.88);
  }
  for (let i = 0; i < 5; i++)
    b(
      -8.99 + i * 0.528,
      2.971 + i * 0.034,
      -1.203,
      0.538,
      0.084,
      9.89,
      i % 2 ? "#b4c1bc" : "#c2cbc4",
      0,
      0.064,
    );
  b(x, 1.461, 1.783, 0.101, 1.65, 2.911, "#576775");
  b(x + 0.062, 1.461, 1.783, 0.03, 1.506, 2.765, white);
  for (let i = 0; i < 4; i++) {
    const z = 0.79 + i * 0.672;
    b(x + 0.086, 2.01, z, 0.024, 0.169, 0.619, i % 2 ? "#298bb3" : "#386998");
    b(x + 0.088, 1.391, z, 0.018, 0.033, 0.545, "#b35738");
    for (let j = -2; j <= 2; j++) b(x + 0.087, 1.39, z + j * 0.105, 0.025, 0.49, 0.017, "#a1aab3");
  }
  for (let i = -7; i <= 7; i++) {
    const h = 0.553 - 0.173 * (i / 7) ** 2;
    b(x, 2.296 + h / 2, 1.78 + 0.182 * i, 0.123, h, 0.188, "#dae2e3");
  }
  c.sign(
    "厦大南门（南普陀）站",
    x + 0.07,
    2.599,
    1.78,
    2.355,
    0.291,
    "transparent",
    "#114985",
    Math.PI / 2,
  );
  c.sign(
    "XIA DA NAN MEN (NAN PU TUO) ZHAN",
    x + 0.072,
    2.401,
    1.78,
    2.018,
    0.136,
    "transparent",
    "#143d71",
    Math.PI / 2,
  );
  b(-8.51, 0.601, -3.001, 0.59, 0.119, 4.13, "#906442");
  b(-8.773, 0.859, -3.001, 0.094, 0.364, 4.13, "#906442");
  for (const z of [-4.76, -1.24]) b(-8.51, 0.38, z, 0.436, 0.358, 0.136, rim);
  c.solid(-8.51, -3, 0.603, 4.13, 0.901);
}
function barriers(c: Campus) {
  const b = c.box.bind(c);
  for (const z of [-6.43, 6.87]) {
    for (let i = 0; i < 6; i++) {
      const px = 3.82 + i * 1.79;
      b(px, 0.517, z, 0.073, 0.995, 0.073, white);
      b(px, 0.867, z, 0.083, 0.128, 0.083, "#db4d30");
      b(px, 0.091, z, 0.29, 0.144, 0.318, "#646c71");
    }
    for (const y of [0.224, 0.961]) b(8.29, y, z, 8.97, 0.055, 0.046, white);
    for (let j = 1; j < 40; j++) b(3.82 + j * 0.224, 0.589, z, 0.029, 0.713, 0.032, white);
  }
}

export function dananBus(c: Campus) {
  const previous = [c.ox, c.oz, c.axis] as const;
  const oldLot = c.lot,
    base = c.base,
    finish = c.finishKey;
  c.lot = "大南校门公交场站";
  c.finishKey = "";
  c.place(-757, -542, yaw);
  const floor = terrainHeight(-757, -542);
  c.base = floor;
  c.box(-2.35, 0.001, -0.419, 39.3, 0.076, 38.92, "#717678");
  c.base = floor + 0.04;
  function markings(lines: number[], u: number) {
    for (const x of lines) {
      c.box(x, 0.009, -0.886, 0.11, 0.016, 11.89, "#e2c071");
      c.box(x + 0.393, 0.012, 5.06, 0.898, 0.014, 0.124, "#e2c071");
    }
    c.box(u, 0.01, 8.66, 0.234, 0.013, 3.8, "#eceadb");
    for (const side of [-1, 1])
      c.box(u + side * 0.292, 0.011, 10.02, 0.213, 0.014, 1.29, "#eceadb", -side * 0.496);
  }
  markings([1.441, 4.964, 8.487, 12.01], 3.204);
  c.finishKey = "bus-platform";
  barriers(c);
  // In the boarding photograph the three arches are behind the yellow bus
  // on the right. Its passenger doors face the island on the north side.
  const stop = c.project(-6.68, 2.67);
  c.place(stop.x, stop.z, yaw - Math.PI / 2);
  markings([-5.61, -2.082], -3.85);
  platform(c);
  const bays = [
    [-5.5, -1.18, -Math.PI / 2, yellow, "D520  厦大（南普陀）"],
    [3.204, -0.293, 0, blue, "1  厦大（南普陀）"],
    [-0.7, -17.68, -Math.PI / 2, blue, "1  火车站南广场"],
  ] as const;
  for (const [x, z, a, color, label] of bays) {
    c.place(-757, -542, yaw);
    const p = c.project(x, z);
    c.place(p.x, p.z, yaw + a);
    bus(c, color, label);
  }
  c.base = terrainHeight(-915, -582.44) + 0.002;
  c.place(-915.0, -582.44, -1.997);
  bus(c, "#67b649", "厦大（南普陀）");
  c.place(...previous);
  c.base = base;
  c.lot = oldLot;
  c.finishKey = finish;
}
