import * as T from "three";
import { Campus } from "./campus";

export const granite = "#dbceb7",
  brick = "#9e513c",
  sill = "#f2e6d1",
  pane = "#344451",
  timber = "#644035";

function arc(radius: number) {
  const s = new T.Shape();
  s.moveTo(-1, 0);
  s.lineTo(-1, 1.12);
  s.lineTo(1, 1.12);
  s.lineTo(1, 0);
  s.lineTo(radius, 0);
  s.absarc(0, 0, radius, 0, Math.PI, false);
  s.closePath();
  return new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 9 });
}
const moulding = arc(0.91),
  spandrel = arc(0.997);

// Masonry arches cut through the full wall. The glazing, where present,
// sits back inside a real recess, leaving open loggias between the piers.
export function arcade(
  c: Campus,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  color: string,
  glazed: boolean,
  curve = 1,
) {
  const radius = w / 2,
    rise = radius * curve,
    spring = y + h - rise * 1.12;
  c.add(moulding, x, spring, z - 0.49, radius, rise, 0.61, granite);
  c.add(spandrel, x, spring, z - 0.35, radius, rise, 0.535, color);
  for (const side of [-1, 1]) {
    const cx = x + side * radius * 0.958;
    c.box(cx, (y + spring) / 2, z - 0.185, radius * 0.092, spring - y, 0.61, granite);
    c.box(cx, spring, z - 0.144, radius * 0.16, 0.15, 0.76, sill);
  }
  if (!glazed) return;
  c.box(x, y + h / 2, z - 0.52, w, h, 0.135, pane);
  c.box(x, y + h * 0.49, z - 0.43, 0.087, h * 0.97, 0.077, timber);
  c.box(x, spring, z - 0.43, w, 0.09, 0.08, timber);
}

export function windowBay(
  c: Campus,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  stone = granite,
) {
  c.box(x, y, z, w, h, 0.136, pane);
  c.box(x, y, z + 0.084, 0.077, h, 0.085, stone);
  c.box(x, y + h * 0.21, z + 0.086, w, 0.077, 0.088, stone);
  for (const s of [-1, 1]) {
    c.box(x, y + s * h * 0.5, z + 0.03, w + 0.35, 0.17, 0.38, stone);
    c.box(x + s * w * 0.5, y, z + 0.03, 0.117, h, 0.16, stone);
  }
}

function sweptRoof() {
  const shape = new T.BoxGeometry(2, 1, 2, 16, 1, 8);
  const v = shape.getAttribute("position");
  for (let j = 0; j < v.count; j++) {
    const x = Math.abs(v.getX(j)),
      z = Math.abs(v.getZ(j));
    const y =
      Math.max(0, Math.min(1 - z, (1 - x) * 3.35)) ** 1.4 + 0.35 * x ** 6 * (0.15 + 0.85 * z ** 3);
    v.setY(j, y + v.getY(j) * 0.125);
  }
  shape.computeVertexNormals();
  return shape;
}
const tiles = sweptRoof();
export function hipRoof(
  c: Campus,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  rise: number,
  color = "#4b6955",
) {
  c.add(tiles, x, y, z, w / 2, rise, d / 2, color);
  c.add(tiles, x, y - 0.27, z, w / 2 - 0.12, rise, d / 2 - 0.12, timber);
  c.box(x, y + rise + 0.12, z, w * 0.65, 0.29, 0.4, "#7b7462");
  for (const s of [-1, 1]) {
    c.box(x + s * w * 0.335, y + rise + 0.29, z, w * 0.08, 0.29, 0.36, granite, 0, 0.46 * s);
    for (const t of [-1, 1])
      c.box(
        x + s * (w / 2 - 0.31),
        y + rise * 0.346,
        z + t * (d / 2 - 0.29),
        0.18,
        1.15,
        0.2,
        "#817350",
        0,
        -s * 0.38,
      );
  }
}
