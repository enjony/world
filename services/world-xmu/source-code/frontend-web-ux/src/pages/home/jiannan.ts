import * as T from "three";
import { Campus, disk, post } from "./campus";
import { leaf } from "./plants";
import { fieldLevel } from "./heightmap";
import { bays, bend, courses, daisLevel, edge, hall, podium, stand, taper } from "./shangxian";

// Street and elevated views in not-code/references/siming/core/jiannan-*.
// The 41 m front steps back into wider side bays. Keep the arcade open at
// ground level. The building collision polygon ends behind the four columns.
const limestone = "#d7c6aa";
const trim = "#eee3cf";
const granite = "#aca292";
const shadow = "#615248";
const frame = "#66342a";
const shutter = "#983e32";
const bronze = "#263336";
const tile = "#326b59";
const arch = new T.CylinderGeometry(1, 1, 1, 32).rotateX(Math.PI / 2);
const shaft = new T.CylinderGeometry(0.85, 1, 1, 24);

// The facing in 上弦场/02 projects between the two lower flights. The top
// joins the centre stairs, with curbs on the three exposed edges.
function dais(c: Campus) {
  const { landing, run, top } = stand;
  const w = podium.halfWidth * 2;
  const { distance: depth, height: h } = daisLevel;
  const front = landing + run;
  const mid = front - depth / 2;
  c.box(0, (h - 0.14) / 2, mid, w, h - 0.14, depth, limestone);
  c.box(0, h - 0.07, mid, w + 0.12, 0.14, depth + 0.06, trim);
  c.box(0, h + 0.09, front, w + 0.14, 0.18, 0.2, granite);
  c.solid(0, front + 0.075, w + 0.2, 0.37, h + 0.18);
  for (const side of [-1, 1]) {
    const x = side * podium.halfWidth;
    c.box(x, h + 0.09, mid, 0.16, 0.18, depth, granite);
    c.solid(x, mid, 0.16, depth, h + 0.18);
    for (const dx of [0.2, 1.02]) {
      const u = x - side * dx;
      c.box(u, 0.96, front + 0.09, 0.22, 1.84, 0.22, trim);
      c.box(u, 1.78, front + 0.1, 0.32, 0.14, 0.33, granite);
      c.box(u, 0.14, front + 0.1, 0.35, 0.28, 0.34, granite);
    }
    // Pale stone strings and short newels set off the wide centre flight.
    c.box(
      side * 5,
      top / 2 + 0.14,
      landing + run / 2,
      0.21,
      0.36,
      Math.hypot(top, run),
      trim,
      0,
      0,
      Math.atan2(top, run),
    );
    for (let i = 0; i <= 3; i++) {
      const y = (top * i) / 3;
      c.box(side * 5, y + 0.26, front - (run * i) / 3, 0.35, 0.52, 0.35, limestone);
    }
  }
  c.box(0, 0.11, front + 0.07, w, 0.22, 0.2, granite);
  c.box(0, 1.84, front + 0.09, w + 0.14, 0.11, 0.21, trim);
  c.box(0, 2.2, front + 0.06, 1.87, 0.61, 0.14, granite);
  c.box(0, 2.2, front + 0.14, 1.72, 0.49, 0.05, shadow);
  c.sign("上 弦 场", 0, 2.2, front + 0.17, 1.7, 0.48, shadow, "#dec181");
  c.add(arch, 0, 1.01, front + 0.08, 0.69, 0.69, 0.19, granite);
  c.add(arch, 0, 1.01, front + 0.18, 0.61, 0.61, 0.07, trim);
  c.add(arch, 0, 1.01, front + 0.22, 0.47, 0.47, 0.04, limestone);
}

// Sweep every course, including the sloping returns at the two ends, through
// the same arc as the player's foot placement. Reuse each profile down the bay.
function bleachers(c: Campus) {
  const { landing, top, approach } = stand;
  dais(c);
  for (const { a, b, kind } of bays) {
    const rows = courses(kind);
    const aisle = rows.length === stand.steps;
    const center = (a + b) / 2;
    const strip = (d: number, back = false) => {
      const corner = back && kind === "end";
      const divisions = corner ? 12 : bend(a) || bend(b) ? Math.ceil(b - a) : 1;
      const g = new T.BoxGeometry(b - a, 1, d, divisions, 1, corner ? 16 : 1);
      const positions = g.getAttribute("position");
      for (let j = 0; j < positions.count; j++) {
        const x = center + positions.getX(j);
        const z = positions.getZ(j);
        const slope = back ? 0.5 + z / d : 1;
        positions.setY(j, (0.5 + positions.getY(j)) * taper(x) * slope - 0.5);
        positions.setZ(j, z + bend(edge(x)));
      }
      g.computeVertexNormals();
      return g;
    };
    const regular = strip(rows[0]!.depth);
    const walk = strip(rows.find(({ wide }) => wide)!.depth);
    const lip = strip(0.025);
    c.add(strip(approach, true), center, top / 2, -approach / 2, 1, top, 1, "#afaa9e");
    c.add(strip(landing), center, top / 2, landing / 2, 1, top, 1, "#b6ab99");
    for (const [j, { back, height: h, depth, wide }] of rows.entries()) {
      if (kind === "podium" && j < podium.steps) continue;
      const z = back + depth / 2;
      const tone = aisle ? "#cfc4b2" : j % 4 === 2 ? "#b0a79c" : "#c2b7a7";
      c.add(wide ? walk : regular, center, h / 2, z, 1, h, 1, tone);
      if (kind !== "end")
        c.add(
          lip,
          center,
          h - 0.029,
          z + depth / 2 + 0.006,
          1,
          0.046,
          1,
          aisle ? "#e3d8c6" : "#d6cdbb",
        );
    }
    if (kind !== "seats") continue;
    const rail = landing - 0.34;
    const n = Math.ceil((b - a) / 3.4);
    for (let i = 0; i <= n; i++) {
      const x = a + ((b - a) * i) / n;
      c.box(x, top + 0.46, bend(x) + rail, 0.24, 0.92, 0.24, trim);
      if (i === n) break;
      const next = x + (b - a) / n;
      const du = next - x,
        dv = bend(next) - bend(x);
      for (const y of [0.29, 0.84])
        c.box(
          x + du / 2,
          top + y,
          rail + bend(x) + dv / 2,
          Math.hypot(du, dv),
          0.108,
          0.14,
          limestone,
          -Math.atan2(dv, du),
        );
    }
    // Short fan palms below the white balustrade. Avoid consuming the global
    // random stream that controls planting and collisions along saved routes.
    const count = Math.floor((b - a) / 3.52);
    for (let j = 0; j < count; j++) {
      const x = a + ((b - a) * (j + 0.5)) / count;
      // Bow the central row towards the rail to clear the portico and
      // columns. Both the game leaves and the Blender crowns use this stem.
      const offset = Math.max(0, Math.min(1, (21 - Math.abs(x)) / 6));
      const z = bend(x) + 3.05 + 1.8 * offset;
      const h = 2.9 + 0.62 * Math.sin(x);
      c.add(post, x, top + h / 2, z, 0.165, h, 0.165, "#785c44");
      for (let k = 0; k < 12; k++) {
        const yaw = j * 0.4 + 2.4 * k;
        c.add(
          leaf,
          x,
          top + h,
          z,
          0.87,
          1.23,
          0.7 + 0.06 * Math.sin(k),
          k % 2 ? "#648344" : "#415f38",
          yaw,
          0,
          (k % 4) * 0.24 - 0.15,
        );
      }
    }
  }
}

// A curved, hipped clay-tile shell. Both roof faces, fascia and ridge use
// the same profile so the lifted corners remain solid from below.
function roof(
  c: Campus,
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number,
  rise: number,
  color: string,
) {
  const shell = new T.BoxGeometry(2, 1, 2, 36, 1, 14);
  const v = shell.getAttribute("position");
  const lift = (u: number, t: number) =>
    rise * Math.max(0, Math.min(1 - Math.abs(t), (1 - Math.abs(u)) * 3)) ** 1.42 +
    1.02 * Math.abs(u) ** 6 * (0.23 + 0.77 * Math.abs(t) ** 3);
  for (let i = 0; i < v.count; i++) {
    const u = v.getX(i),
      t = v.getZ(i);
    // The upper gallery breaks through the two lower roof levels.
    // Recess the central front fascia into the wall, preserving a clear balcony.
    if (color === tile && t > 0) {
      const inset = Math.min(1, Math.max(0, (width * 0.5 * Math.abs(u) - 5.9) * -2 + 3));
      v.setZ(i, t * (1 - inset * 0.53));
    }
    v.setY(i, lift(u, t) + v.getY(i) * 0.3);
  }
  shell.computeVertexNormals();
  c.add(shell, x, y, z, width / 2, 1, depth / 2, color);
  c.add(shell, x, y - 0.29, z, width / 2 - 0.12, 1, depth / 2 - 0.11, frame);
  const count = 16;
  for (const side of [-1, 1]) {
    for (let j = 0; j < count; j++) {
      const u = (2 * j) / count - 1,
        vv = u + 2 / count;
      const l = lift(u, 1),
        r = lift(vv, 1);
      const axis = Math.atan2(r - l, width / count);
      if (color === tile && side === 1 && (Math.abs(u + vv) * width) / 4 < 7.9) continue;
      c.box(
        x + ((u + vv) * width) / 4,
        y + (l + r) / 2 + 0.036,
        z + side * depth * 0.5,
        Math.hypot(width / count, r - l) + 0.03,
        0.14,
        0.16,
        "#697761",
        0,
        axis,
      );
    }
    for (let j = 0; j < 9; j++) {
      const x0 = x + side * width * (0.268 + j * 0.009);
      const h = (j / 8) ** 3;
      c.box(
        x0,
        y + rise + 0.25 + h * 0.56,
        z,
        width * 0.012 + 0.062,
        0.32,
        0.44,
        "#beb499",
        0,
        side * h * 0.67,
      );
    }
    for (const end of [-1, 1]) {
      const u = x + side * (width / 2 - 0.2),
        front = z + end * (depth / 2 - 0.2);
      c.add(post, u, y + 1.47, front, 0.13, 1.37, 0.13, "#c5b697", 0, -side * 0.31);
      c.box(
        u - side * 0.48,
        y + 0.52,
        front - end * 0.18,
        1.56,
        0.19,
        0.32,
        "#67352d",
        0,
        side * 0.59,
      );
    }
  }
  c.box(x, y + rise + 0.21, z, width * 0.54, 0.35, 0.49, "#bcb29b");
}

function windows(c: Campus, x: number, y: number, z: number) {
  c.box(x, y, z, 1.6, 2.73, 0.24, shadow);
  c.box(x, y - 0.18, z + 0.13, 1.38, 2.18, 0.13, shutter);
  c.box(x, y + 0.99, z + 0.13, 1.38, 0.33, 0.11, bronze);
  for (const side of [-1, 1]) {
    c.box(x + side * 0.84, y, z + 0.1, 0.16, 2.82, 0.29, trim);
    c.box(x, y + side * 1.39, z + 0.15, 2.04, 0.16, 0.51, limestone);
    if (c.high) c.box(x + side * 0.29, y + 1, z + 0.21, 0.056, 0.36, 0.071, frame);
  }
  c.box(x, y - 0.18, z + 0.205, 0.055, 2.21, 0.049, frame);
  if (c.high)
    for (let i = 0; i < 7; i++)
      c.box(x, y - 1 + i * 0.266, z + 0.211, 1.3, 0.057, 0.057, "#77322b");
}

// The hall drawings use a 3.48 m entrance datum. Align it with the landing.
const lift = stand.top - 3.48;

function entrance(c: Campus) {
  // Four fluted Ionic columns, three recessed fanlights and circular vents.
  for (const x of [-6.6, -2.2, 2.2, 6.6]) {
    c.solid(x, 1.63, 1.29, 1.29, 11.99 + lift);
    c.box(x, 4.21, 1.63, 1.27, 1.48, 1.27, limestone);
    c.box(x, 4.91, 1.63, 1.52, 0.2, 1.52, trim);
    c.add(shaft, x, 8.42, 1.63, 0.477, 6.96, 0.477, trim);
    for (const y of [5.12, 11.72]) c.add(disk, x, y, 1.63, 0.58, 0.22, 0.58, limestone);
    if (c.high)
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        c.add(
          shaft,
          x + 0.44 * Math.cos(a),
          8.45,
          1.63 + 0.44 * Math.sin(a),
          0.028,
          6.11,
          0.028,
          "#bbab94",
        );
      }
    c.box(x, 11.93, 1.63, 1.34, 0.21, 1.34, trim);
    for (const side of [-1, 1]) {
      c.add(arch, x + side * 0.46, 11.77, 2.21, 0.17, 0.17, 0.23, limestone);
      c.add(arch, x + side * 0.46, 11.77, 2.34, 0.079, 0.079, 0.06, granite);
    }
  }
  for (const x of [-4.4, 0, 4.4]) {
    const r = x === 0 ? 1.14 : 0.98;
    const spring = 6.44;
    c.add(arch, x, spring, 0.09, r + 0.23, r + 0.23, 0.41, granite);
    c.add(arch, x, spring, 0.27, r, r, 0.14, bronze);
    c.add(arch, x, spring, 0.34, r - 0.11, r - 0.11, 0.08, "#54636b");
    c.box(x, 4.96, 0.27, 2 * r, 2.97, 0.37, "#1d272c");
    c.box(x, 4.94, 0.48, 0.065, 2.91, 0.062, shadow);
    for (const side of [-1, 1]) {
      c.box(x + side * (r + 0.12), 4.96, 0.107, 0.24, 2.97, 0.41, granite);
      c.box(x + side * 0.147, 4.85, 0.523, 0.051, 0.58, 0.08, "#967955");
    }
    for (let i = -3; i <= 3; i++) {
      const a = (i * Math.PI) / 8;
      c.box(
        x + 0.48 * r * Math.sin(a),
        spring + 0.48 * r * Math.cos(a),
        0.395,
        0.04,
        0.97 * r,
        0.051,
        bronze,
        0,
        -a,
      );
    }
    c.box(x, spring + r + 0.18, 0.265, 0.39, 0.33, 0.3, shadow);
    if (x !== 0) c.box(x, 9.64, 0.13, 1.42, 1.42, 0.25, granite, 0, Math.PI / 4);
    c.add(arch, x, 9.64, 0.24, 0.66, 0.66, 0.33, shadow);
    c.add(arch, x, 9.64, 0.394, 0.47, 0.47, 0.15, "#395058");
    for (const angle of [-0.72, 0.72]) c.box(x, 9.64, 0.49, 0.064, 0.91, 0.064, bronze, 0, angle);
  }
  for (let i = 0; i < 4; i++)
    c.box(
      0,
      12.09 + i * 0.25,
      0.63,
      25.9 + i * 0.35,
      0.27,
      3.66 + i * 0.17,
      i === 1 ? granite : trim,
    );
  if (c.high)
    for (let j = -31; j <= 31; j++) c.box(j * 0.42, 12.52, 2.656, 0.22, 0.19, 0.22, limestone);
}

function gallery(c: Campus) {
  c.box(0, 20.25, -1.61, 12.24, 5.53, 0.37, "#1f494b");
  for (let j = -10; j <= 10; j++) c.box(j * 0.572, 19.91, -1.39, 0.085, 4.76, 0.12, "#a99e83");
  for (const y of [18.05, 20.88, 22.12]) c.box(0, y, -1.34, 12, 0.12, 0.14, limestone);
  c.box(0, 17.99, -0.05, 12.42, 0.3, 3.33, trim);
  c.box(0, 18.75, 1.52, 12.62, 0.16, 0.31, trim);
  for (let i = -18; i <= 18; i++) c.box(i * 0.323, 18.41, 1.51, 0.13, 0.74, 0.15, limestone);
  for (const x of [-6.06, -2.2, 2.2, 6.06]) {
    c.add(shaft, x, 20.87, 1.32, 0.26, 5.65, 0.26, trim);
    c.box(x, 18.59, 1.34, 0.67, 1.12, 0.7, limestone);
    c.box(x, 23.27, 1.41, 0.69, 0.38, 1.14, frame);
    c.box(x, 23.47, 1.87, 0.32, 0.28, 1.4, "#b6925f");
  }
  c.sign("建 南 大 会 堂", 0, 18.48, 1.74, 4, 0.86, "#908a70", "#ece0bd");
}

export function southHall(c: Campus) {
  // The original sandbox GLB retains its old seats. In the playable
  // world build both the hall and the new tiers here, at one field datum.
  // Keep the named lot for the independent Blender exporter.
  const { base, lot, rooftop } = c;
  if (!c.scene.userData.recordLot) c.lot = "";
  c.place(hall.x, hall.z, hall.yaw);
  c.base = base ?? fieldLevel;
  c.rooftop = false;
  bleachers(c);
  c.base += lift;
  c.rooftop = true;
  // Extend walls to grade as the entrance rises, including both stage wings.
  function foundation(x: number, z: number, w: number, h: number, d: number, color: string) {
    c.box(x, (h - lift) / 2, z, w, h + lift, d, color);
  }
  // Warm-tiled auditorium extends behind the steeper green front roofs.
  foundation(0, -33.6, 41.2, 17.2, 35.6, "#c6b495");
  foundation(0.34, -56.09, 48.46, 15.46, 10.24, limestone);
  foundation(0.35, -63.8, 13, 13, 7.56, granite);
  roof(c, 0, 17.25, -36.9, 44, 45.3, 5.73, "#bc5933");
  // Front hall and set-back stage wings
  foundation(0, -8.03, 41.24, 17.92, 16.06, limestone);
  c.box(0, 19.84, -9.08, 24.94, 4, 14.62, limestone);
  c.box(0, 15.39, 0.65, 25.35, 5.12, 1.71, limestone);
  for (const s of [-1, 1]) {
    c.box(s * 9.44, 19.89, 0.05, 6.19, 4.19, 2.85, limestone);
    c.box(s * 10.87, 6.19, 1.04, 3.89, 12.35, 2.48, limestone);
    foundation(s * 23.12, -10.21, 5.15, 14.38, 11.8, limestone);
    c.box(s * 23.1, 14.22, -10.25, 5.63, 0.42, 12.47, trim);
    c.box(s * 12.5, 15.42, 1.53, 0.3, 5.01, 0.21, trim);
    for (const y of [3.53, 7.71, 12.21, 17.74]) {
      c.box(s * 16.69, y, 0.06, 7.93, 0.24, 0.51, trim);
      if (y < 14) c.box(s * 23.13, y, -4.23, 5.16, 0.23, 0.38, trim);
    }
    for (const y of [5.57, 9.83, 14.89]) {
      for (const x of [14.84, 18.51]) windows(c, s * x, y, 0.09);
      if (y < 14) {
        windows(c, s * 10.86, y, 2.35);
        windows(c, s * 23.09, y, -4.26);
      }
    }
    for (const x of [7.95, 10.98]) windows(c, s * x, 19.87, 1.53);
    for (const y of [5.57, 9.83]) {
      for (const z of [-6.47, -10.24, -14.01]) {
        c.box(s * 25.753, y, z, 0.2, 2.61, 1.63, shutter);
        for (const dy of [-1.4, 1.4]) c.box(s * 25.8, y + dy, z, 0.32, 0.2, 1.97, trim);
        c.box(s * 25.864, y, z, 0.09, 2.68, 0.064, frame);
      }
    }
    for (let i = 0; i < 17; i++) c.box(s * 25.5, 14.87, -16 + i * 0.72, 0.21, 0.96, 0.24, trim);
    c.box(s * 25.5, 15.39, -10.23, 0.32, 0.16, 11.8, trim);
    for (let i = 0; i < 7; i++) {
      const z = -20.32 - i * 4.51;
      for (const y of [5.2, 10.3, 14.13]) {
        c.box(s * 20.62, y, z, 0.22, 2.8, 1.86, shutter);
        c.box(s * 20.74, y - 1.37, z, 0.47, 0.19, 2.15, trim);
      }
    }
  }
  for (let i = -3; i <= 3; i++) windows(c, i * 3.61, 15.17, 1.55);
  c.box(0, 17.76, 1.56, 25.78, 0.29, 0.33, trim);
  entrance(c);
  gallery(c);
  roof(c, 0, 18.26, -7.67, 45.25, 19.35, 3.61, tile);
  roof(c, 0, 22.11, -7.05, 28.96, 19.29, 3.31, tile);
  roof(c, 0, 23.88, -6.73, 15.2, 19.62, 3.87, "#346657");
  c.base = base;
  c.rooftop = rooftop;
  c.lot = lot;
  c.place();
}
