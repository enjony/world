import * as T from "three";
import { disk, type Campus } from "./campus";

// The two west gables sit behind the broad, low portico. The campus map's
// lake photos also show a short raised ridge over the west end and a long
// descending tail. All dimensions here are fitted, see not-code/stairs.md.
const end = 37.15,
  rear = -51.85,
  gap = 0.76,
  edge = 25.9,
  pale = "#e3e0d4",
  tile = "#468672",
  pane = "#293e4d";

function surface(x: number, z: number) {
  const u = Math.max(0, (x - gap) / (edge - gap));
  const t = (z - rear) / (end - rear);
  const ridge =
    t < 0.565 ? 2.45 + 12.02 * (t / 0.565) ** 2.12 : 13.48 + 0.99 * ((t - 0.7825) / 0.2175) ** 2;
  return (
    15.72 +
    (ridge + 1.78 * t ** 9) * (1 - u) ** 1.78 +
    1.6 * t ** 8 * (1 - u) ** 18 +
    u ** 5 * (0.58 + 1.6 * (2 * t - 1) ** 8)
  );
}

// A separate closed mesh for each pitch leaves the projecting ridge ends
// visibly split. The recessed strip between them covers the hall below.
function roofSheet(side: number) {
  const sheet = new T.BoxGeometry(1, 1, 1, 24, 1, 32);
  const pos = sheet.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = side * gap + (pos.getX(i) + side * 0.5) * (edge - gap);
    const z = rear + (pos.getZ(i) + 0.5) * (end - rear);
    pos.setXYZ(i, x, surface(Math.abs(x), z) + pos.getY(i) * 0.62, z);
  }
  sheet.computeVertexNormals();
  return sheet;
}

function truss(c: Campus) {
  // Upper windows terminate on the true section, behind the gable edge.
  for (const side of [-1, 1]) {
    for (const [z, facing] of [
      [end - 2.72, 1],
      [rear + 4.28, -1],
    ] as const) {
      for (let j = 0; j < 14; j++) {
        const x = 0.78 + j * 1.56,
          h = surface(x, z) - 15.16;
        c.box(side * x, 15 + h / 2, z, 1.59, h, 0.29, pane);
        c.box(side * x, 15 + h / 2, z + 0.2 * facing, 0.15, h, 0.24, pale);
      }
    }
  }
  const z = end - 1.98;
  for (const [y, width] of [
    [16, 37],
    [19.3, 25],
    [21.58, 16],
    [25.37, 11],
    [27.32, 7.32],
  ] as const)
    c.box(0, y, z, width, 0.49, 0.62, pale);
  for (const x of [-6.84, -5.05, -1.55, 1.55, 5.05, 6.84]) {
    const height = surface(Math.abs(x), z) - 15.51;
    c.box(x, 15.12 + height / 2, z, 0.41, height, 0.55, pale);
  }
  c.box(0, 27.64, z + 1.58, 5.92, 0.35, 4.55, pale);
  c.add(disk, 0, 24.68, z + 0.35, 1.41, 0.4, 1.41, pale, 0, 0, Math.PI / 2);
  c.add(disk, 0, 24.68, z + 0.59, 1.22, 0.18, 1.22, "#5b4734", 0, 0, Math.PI / 2);
  c.box(0, 22.56, z + 0.63, 12.04, 1.48, 0.27, "#67503b");
  c.sign("厦门大学科学艺术中心", 0, 22.56, z + 0.78, 11.7, 1.21, "#67503b", "#e0e5e4");
}

export function westGable(c: Campus) {
  const rooftop = c.rooftop;
  c.rooftop = true;
  for (const side of [-1, 1]) {
    const sheet = roofSheet(side);
    c.add(sheet, 0, 0, 0, 1, 1, 1, tile);
    // The heavy edge returns at both gables. Eight lighter ribs run down
    // each side of the raised west section, ending before the eaves.
    for (let i = 0; i <= 9; i++) {
      const rim = i === 0 || i === 9;
      const z = i === 9 ? rear : end - i * 3.1;
      for (let j = 0; j < (rim ? 24 : 17); j++) {
        const a = gap + (j * (edge - gap)) / 24,
          b = gap + ((j + 1) * (edge - gap)) / 24;
        const y = surface(a, z),
          dy = surface(b, z) - y;
        c.box(
          (side * (a + b)) / 2,
          y + dy / 2 + (rim ? 0.04 : 0.39),
          z,
          Math.hypot(b - a, dy) + 0.045,
          rim ? 0.86 : 0.29,
          rim ? 0.68 : 0.39,
          pale,
          0,
          side * Math.atan2(dy, b - a),
        );
      }
    }
  }
  for (let i = 0; i < 32; i++) {
    const a = rear + ((end - rear) * i) / 32,
      b = rear + ((end - rear) * (i + 1)) / 32;
    const y = surface(gap, a) - 0.84,
      dy = surface(gap, b) - 0.84 - y;
    c.box(
      0,
      y + dy / 2,
      (a + b) / 2,
      gap * 2 + 0.08,
      0.23,
      Math.hypot(b - a, dy) + 0.03,
      pane,
      0,
      0,
      -Math.atan2(dy, b - a),
    );
  }
  c.rooftop = rooftop;
  truss(c);
}
