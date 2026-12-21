import { Campus, disk, ridge, roof } from "./campus";
import { gates, gatePoint, type Gate } from "./gates";
import { terrainHeight } from "./relief";

const sides = [-1, 1];
const granite = "#c6b9a8",
  pale = "#ede6d9",
  bronze = "#ba914c",
  iron = "#313435",
  glass = "#49616a",
  charcoal = "#383639";
function pier(c: Campus, u: number, h: number, w = 0.76) {
  c.box(u, h / 2, 0, w, h, w, granite);
  c.box(u, 0.21, 0, w + 0.14, 0.42, w + 0.14, "#95877b");
  for (const f of [0.33, 0.66, 0.91]) c.box(u, h * f, 0, w + 0.014, 0.025, w + 0.014, "#938b81");
  c.box(u, h + 0.09, 0, w + 0.18, 0.18, w + 0.18, pale);
  c.solid(u, 0, w + 0.12, w + 0.12, h + 0.18);
}
function fence(c: Campus, x: number, w: number, h: number) {
  c.box(x, 0.245, 0, w, 0.49, 0.45, granite);
  c.box(x, 0.515, 0, w, 0.086, 0.55, pale);
  for (const y of [0.67, h - 0.21]) c.box(x, y, 0, w, 0.081, 0.08, iron);
  const n = Math.ceil(w / 0.195);
  for (let i = 0; i < n; i++)
    c.box(x + w * ((i + 0.5) / n - 0.5), (h + 0.52) / 2, 0, 0.046, h - 0.52, 0.046, iron);
  c.solid(x, 0, w, 0.5, h);
}
// The photographed gates are shut. Swing the leaves into the compound so
// visitors can pass between them; the stationary hinges remain at the gate line.
function wroughtIron(c: Campus, g: Gate, half: number, h: number, opening: number) {
  for (const side of sides) {
    const hinge = gatePoint(g, side * half, 0);
    c.place(hinge.x, hinge.z, g.yaw - side * opening);
    const n = Math.ceil(half / 0.168),
      step = half / n;
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        x = -side * t * half,
        top = h * (0.81 + 0.19 * (1 - Math.cos(Math.PI * t)) * 0.5);
      c.box(x, (0.16 + top) / 2, 0, j === 0 || j === n ? 0.115 : 0.041, top - 0.16, 0.065, iron);
      c.add(roof, x, top + 0.078, 0, 0.05, 0.156, 0.05, j % 3 === 0 ? bronze : iron);
      if (j === n) continue;
      const slope = (-side * Math.PI * 0.095 * h * Math.sin(t * Math.PI)) / half;
      for (const y of [top - 0.2, top - 0.39, 0.62, 0.26]) {
        c.box(
          x - side * step * 0.5,
          y,
          0,
          step + 0.022,
          0.06,
          0.09,
          y === top - 0.39 || y === 0.62 ? bronze : iron,
          0,
          y > 0.7 ? slope : 0,
        );
      }
    }
    c.solid((-side * half) / 2, 0, half, 0.16, h);
  }
  c.place(g.x, g.z, g.yaw);
}
function lodge(c: Campus, x: number, w: number, d: number, z: number, wall: string, tiled = false) {
  c.box(x, 1.42, z, w, 2.84, d, wall);
  c.solid(x, z, w, d, 3.14);
  c.box(x, 0.22, z, w + 0.12, 0.44, d + 0.12, "#767672");
  for (const s of sides) {
    c.box(x, 1.71, z + (s * d) / 2, w - 0.36, 1.36, 0.096, glass);
    c.box(x + (s * w) / 2, 1.71, z, 0.096, 1.36, d - 0.36, glass);
    for (let k = -1; k <= 1; k++) {
      c.box(x + k * (w - 0.32) * 0.28, 1.71, z + s * (d / 2 + 0.06), 0.056, 1.42, 0.058, pale);
      c.box(x + s * (w / 2 + 0.06), 1.71, z + k * (d - 0.32) * 0.28, 0.058, 1.42, 0.056, pale);
    }
    for (const y of [1.02, 2.14, 2.41]) {
      c.box(x, y, z + s * (d / 2 + 0.063), w - 0.26, 0.063, 0.064, pale);
      c.box(x + s * (w / 2 + 0.063), y, z, 0.064, 0.063, d - 0.26, pale);
    }
  }
  c.box(x, 2.94, z, w + 0.78, 0.24, d + 0.78, pale);
  c.box(x, 3.11, z, w + 0.81, 0.1, d + 0.81, "#6a7376");
  if (tiled) c.add(roof, x, 3.6, z, (w + 0.95) / 2, 0.95, (d + 0.95) / 2, "#ad5c43");
}
function barrier(c: Campus, x: number, z: number, paint = "#c94134", length = 3.2) {
  c.box(x, 0.61, z, 0.38, 1.22, 0.42, iron);
  c.box(x, 0.81, z + 0.22, 0.28, 0.6, 0.037, "#bdbfc2");
  c.box(x, 0.98, z + 0.25, 0.21, 0.083, 0.04, "#659e79");
  c.solid(x, z, 0.44, 0.47, 1.24);
  const a = Math.sign(x) * 0.13;
  for (let j = 0; j < 12; j++) {
    const t = (length * (j + 0.5)) / 12;
    c.box(
      x - Math.sin(a) * t,
      1.07 + t * Math.cos(a),
      z - 0.27,
      0.125,
      length / 12 + 0.002,
      0.096,
      j % 2 ? paint : pale,
      0,
      a,
    );
  }
}
function south(c: Campus, g: Gate) {
  // Twin four-column porticoes, granite name stone and oval fountain.
  c.box(0, 0.047, 4.2, 46, 0.14, 22.4, "#d6ccbb");
  for (let j = -15; j <= 15; j++) c.box(1.45 * j, 0.121, 4.2, 0.023, 0.009, 22.32, "#ad9e8b");
  for (const side of sides) {
    const x = 17.15 * side;
    for (let i = 0; i < 4; i++) {
      const u = x + (i - 1.5) * 2.44;
      c.add(disk, u, 2.58, 0, 0.44, 5.12, 0.44, granite);
      c.solid(u, 0, 0.9, 0.9, 5.25);
      for (const [h, r] of [
        [0.29, 0.54],
        [4.89, 0.49],
        [5.05, 0.54],
      ] as const)
        c.add(disk, u, h, 0, r, 0.19, r, pale);
    }
    c.box(x, 5.28, 0, 10.76, 0.36, 6.9, granite);
    c.box(x, 5.51, 0, 11.06, 0.13, 7.15, pale);
    c.box(x, 5.6, 0, 9.65, 0.065, 6.36, "#948d80");
    c.box(x, 5.68, 0, 8.74, 0.13, 5.54, granite);
    c.box(x, 1.77, -0.86, 7.55, 3.54, 0.38, glass);
    c.solid(x, -0.86, 7.55, 0.38, 3.54);
    pier(c, side * 12.09, 3.96, 0.54);
    fence(c, side * 8.32, 7.22, 3.19);
    pier(c, side * 4.1, 3.61, 0.36);
  }
  wroughtIron(c, g, 3.83, 3.96, 1.16);
  for (const [y, r, h, col] of [
    [0.18, 5.42, 0.28, granite],
    [0.38, 5.13, 0.24, pale],
    [0.516, 4.92, 0.054, "#4c7678"],
  ] as const)
    c.add(disk, 0, y, 11.6, r, h, r * 0.56, col);
  c.box(0, 1.204, 11.6, 7.45, 1.39, 1.32, charcoal);
  c.sign("厦 门 大 学", 0, 1.216, 12.274, 6.23, 1.012, "transparent", "#e3c086");
  c.solid(0, 11.6, 7.5, 2.62, 1.93);
  for (let j = 0; j < 20; j++) {
    const a = (j * Math.PI) / 10,
      x = 4.37 * Math.cos(a),
      z = 11.6 + 2.21 * Math.sin(a);
    c.add(ridge, x, 0.655, z, 0.058, 0.193, 0.058, "#f5fcfc");
    c.add(ridge, x, 0.546, z, 0.196, 0.047, 0.196, "#b6d6dd");
  }
}
function east(c: Campus) {
  // Along the right-hand retaining wall, the lower masonry has a diamond grid.
  lodge(c, -6.83, 3.11, 3.75, -1.15, pale, true);
  lodge(c, 3.76, 1.65, 2.23, -0.71, "#899598");
  for (const s of sides) pier(c, 5.19 * s, 3.76, 0.55);
  c.box(6.39, 1.46, -7.42, 0.46, 2.92, 14.86, "#89796c");
  c.solid(6.39, -7.42, 0.46, 14.86, 2.92);
  for (let j = 0; j < 12; j++)
    for (const s of sides)
      for (let k = 0; k < 2; k++)
        c.box(6.12, 0.67 + k * 1.31, -0.94 - j * 1.17, 0.087, 0.105, 1.76, granite, 0, 0, s * 0.84);
  c.box(6.39, 3.05, -7.43, 0.65, 0.25, 14.9, "#c3b9a9");
  barrier(c, 2.28, 0.8);
  c.add(disk, 2.31, 2.84, 0.93, 0.415, 0.059, 0.415, "#b52f27", 0, 0, Math.PI / 2);
  c.add(disk, 2.31, 2.84, 0.97, 0.345, 0.046, 0.345, pale, 0, 0, Math.PI / 2);
  c.sign("5", 2.31, 2.84, 1.012, 0.49, 0.57, "transparent", iron);
  c.box(2.31, 1.63, 0.93, 0.07, 2.41, 0.07, iron);
  // A shallow shade sail over the entrance as seen in the recent close-ups.
  for (let j = -10; j <= 10; j++) {
    const u = j * 0.49;
    c.box(u, 3.68 + 0.016 * u * u, -0.31, 0.498, 0.068, 2.7, "#39453c", 0, 0.032 * u);
  }
}
function otherGate(c: Campus, g: Gate) {
  switch (g.id) {
    case "south":
      return south(c, g);
    case "dongqu":
      return east(c);
    case "daxue":
      lodge(c, -4.63, 2.28, 2.85, -1.02, pale);
      // The tiled check-in portico wraps the east side of the drive.
      c.box(9.22, 1.88, -6.3, 3.94, 3.76, 10.42, pale);
      c.solid(9.22, -6.3, 3.94, 10.42, 3.76);
      c.box(7.18, 1.81, -6.3, 0.16, 2.97, 9.68, glass);
      c.box(7.95, 3.88, -6.3, 7.11, 0.35, 11.7, pale);
      c.add(roof, 7.95, 4.49, -6.3, 3.67, 0.94, 5.97, "#ab5a45");
      for (let j = 0; j < 5; j++) {
        const z = -1.52 - j * 2.39;
        c.add(disk, 5.01, 1.9, z, 0.247, 3.8, 0.247, pale);
        c.solid(5.01, z, 0.5, 0.5, 3.8);
        c.box(7.06, 1.81, z, 0.18, 3.04, 0.17, pale);
      }
      for (const s of sides) {
        c.box(3.54 * s, 0.79, -5, 0.46, 1.58, 9.9, granite);
        c.solid(3.54 * s, -5, 0.46, 9.9, 1.58);
        c.box(3.54 * s, 1.62, -5, 0.52, 0.106, 9.97, pale);
        for (let j = 0; j < 20; j++)
          c.box(3.54 * s, 2.13, -0.28 - j * 0.494, 0.061, 1.05, 0.061, iron);
        c.box(3.54 * s, 2.65, -5, 0.082, 0.087, 9.97, iron);
      }
      barrier(c, 2.63, 0.15, "#455998", 2.82);
      c.box(-2.69, 1.28, 0.61, 0.96, 2.56, 0.18, "#40454e");
      c.sign("P", -2.69, 1.98, 0.718, 0.77, 0.85, "transparent", "#edc551");
      c.solid(-2.69, 0.61, 0.96, 0.18, 2.56);
      return;
    case "haibin":
      lodge(c, -6.54, 3.03, 3.26, -0.53, "#ac6553", true);
      for (const side of sides) {
        pier(c, side * 4.72, 3.01);
        fence(c, side * 10.21, 4.15, 2.09);
        pier(c, side * 12.3, 2.22, 0.52);
        barrier(c, side * 3.96, 0.74, "#b84933", 2.97);
      }
      fence(c, 6.52, 3.2, 2.09);
      return;
    case "north":
      lodge(c, 7.76, 2.66, 3.37, -1.19, granite);
      for (const s of sides) {
        pier(c, s * 3.95, 3.61);
        pier(c, s * 6.22, 3.24, 0.57);
        fence(c, s * 10.56, 3.3, 2.61);
      }
      c.sign("入 口", 6.22, 2.16, 0.32, 0.55, 0.33, "#a6382b", pale);
      wroughtIron(c, g, 3.48, 3.56, 1.22);
      for (let j = -2; j <= 2; j++)
        for (const s of sides)
          c.box(j * 1.26, 0.125, 4.31, 0.065, 0.014, 5.77, "#d8ad4b", s * 0.73);
      return;
    case "hill":
      lodge(c, -4.71, 2.73, 2.91, -1.91, pale);

      for (const s of sides) {
        pier(c, s * 2.42, 2.17, 0.48);
        fence(c, s * 4.34, 3.36, 1.78);
      }
      wroughtIron(c, g, 2.13, 1.89, 1.27);
      return;
    case "haiyun":
      barrier(c, 3.12, 0.84, "#daa73c", 3.24);
      barrier(c, -5.77, 0.84, "#daa73c", 3.24);
  }
}
export function campusGates(c: Campus) {
  const old = c.base;
  for (const gate of gates) {
    if (["danan", "baicheng", "qunxian", "apartments", "apartments-west"].includes(gate.id))
      continue;
    c.lot = gate.id === "haiyun" ? "海韵园塔楼与门廊" : gate.name;
    c.place(gate.x, gate.z, gate.yaw);
    c.base = terrainHeight(gate.x, gate.z);
    otherGate(c, gate);
  }
  c.base = old;
  c.place();
  c.lot = "";
}
