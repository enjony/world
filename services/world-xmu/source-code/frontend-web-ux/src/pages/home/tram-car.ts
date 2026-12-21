import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Parts, dark, emerald, gold, ivory, plate, steel } from "./tram-parts";

export function carriage() {
  const car = new T.Group();
  car.name = "鹭湾 · 01";
  const p = new Parts();
  const doors = new T.Group();
  const other = new T.Group();
  car.add(doors, other);
  const shell = (
    x: number,
    y: number,
    w: number,
    h: number,
    d: number,
    r: number,
    color: string,
  ) => {
    const mesh = new T.Mesh(
      new RoundedBoxGeometry(w, h, d, 2, r),
      new T.MeshPhongMaterial({ color, shininess: 31 }),
    );
    mesh.position.set(x, y, 0);
    mesh.castShadow = mesh.receiveShadow = true;
    car.add(mesh);
  };
  shell(0, 3.48, 20.12, 0.64, 3.03, 0.29, ivory);
  shell(0, 0.786, 19.96, 0.45, 2.92, 0.19, emerald);
  p.add(0, 1.016, 0, 19.68, 0.11, 2.76, "#988471");
  p.add(0, 0.44, 0, 11.28, 0.42, 1.96, "#27363c");
  p.add(0, 3.13, 0, 18.9, 0.14, 2.65, "#dbcaa0");
  p.add(0, 3.039, 0, 18.6, 0.035, 0.26, "#ffedbb", 0, 0, 0, "lit");
  // The side nearest each platform has a sliding double door at its centre.
  for (const s of [-1, 1]) {
    const door = new Parts();
    const leaf = s < 0 ? doors : other;
    leaf.position.x = s * 0.54;
    door.add(0, 1.46, -1.496, 1.062, 0.862, 0.086, emerald);
    door.add(0, 2.48, -1.496, 0.902, 1.2, 0.032, "#a1ccca", 0, 0, 0, "glass");
    for (const n of [-1, 1]) door.add(n * 0.49, 2.117, -1.501, 0.079, 2.18, 0.116, ivory);
    door.add(0, 3.12, -1.51, 1.05, 0.123, 0.117, ivory);
    door.add(0, 1.768, -1.55, 1.05, 0.089, 0.038, gold);
    door.add(-s * 0.39, 1.94, -1.572, 0.038, 0.49, 0.04, dark);
    door.mount(leaf);
    // Driving cabs, radiused nose, swept windscreen and marker lights.
    shell(9.511 * s, 1.361, 1.14, 1.39, 2.897, 0.26, emerald);
    p.add(9.8 * s, 2.531, 0, 0.18, 1.23, 2.726, dark, 0, s * 0.164);
    p.add(9.92 * s, 2.546, 0, 0.055, 1.107, 2.53, "#274859", 0, s * 0.164);
    p.add(9.95 * s, 2.54, 0, 0.075, 1.115, 0.062, steel, 0, s * 0.164);
    p.add(9.751 * s, 3.123, 0, 0.41, 0.27, 2.81, ivory);
    p.add(10.083 * s, 1.32, 0, 0.053, 0.477, 2.59, dark);
    p.add(10.081 * s, 1.79, 0, 0.053, 0.103, 2.69, gold);
    p.add(10.07 * s, 0.72, 0, 0.672, 0.21, 0.58, dark);
    plate(car, "01   滨海观光", "", 9.992 * s, 3.12, 0, 1.706, 0.276, (s * Math.PI) / 2);
    for (const side of [-1, 1]) {
      p.add(10.124 * s, 1.31, side * 0.9, 0.039, 0.143, 0.47, "#fff0ba", 0, 0, 0, "lit");
      p.add(9.81 * s, 2.537, 1.341 * side, 0.143, 1.31, 0.156, ivory, 0, s * 0.17);
      p.add(5.416 * s, 1.39, side * 1.341, 8.72, 0.93, 0.163, emerald);
      p.add(5.416 * s, 1.733, side * 1.43, 8.72, 0.153, 0.063, gold);
      p.add(5.416 * s, 1.87, side * 1.428, 8.72, 0.137, 0.06, ivory);
      p.add(5.416 * s, 0.975, side * 1.423, 8.72, 0.069, 0.054, gold);
      p.add(0, 3.268, 1.483 * side, 19.68, 0.194, 0.075, emerald);
      p.add(0, 3.396, 1.51 * side, 19.67, 0.091, 0.04, gold);
      for (const x of [1.12, 3.61, 6.1, 8.59, 9.65])
        p.add(s * x, 2.566, side * 1.357, 0.171, 1.32, 0.157, ivory);
      for (const x of [2.365, 4.855, 7.345, 9.12]) {
        const w = x > 9 ? 0.91 : 2.335;
        p.add(s * x, 2.536, side * 1.368, w, 1.213, 0.036, "#b7dbe3", 0, 0, 0, "glass");
        p.add(s * x, 2.937, side * 1.396, w, 0.059, 0.048, dark);
        p.add(s * x, 2.53, side * 1.402, 0.055, 1.218, 0.051, dark);
      }
      // Two bogies and visible wheel hubs are centred on the rails.
      p.add(s * 6.74, 0.493, side * 0.81, 3.3, 0.252, 0.297, dark);
      for (const dx of [-1.04, 1.04]) {
        p.add(
          s * 6.74 + dx,
          0.352,
          side * 0.757,
          0.347,
          0.19,
          0.347,
          "#27323b",
          0,
          0,
          Math.PI / 2,
          "rod",
        );
        p.add(
          s * 6.74 + dx,
          0.352,
          side * 0.88,
          0.169,
          0.098,
          0.169,
          steel,
          0,
          0,
          Math.PI / 2,
          "rod",
        );
      }
      // Seats, brass stanchions and a continuous handrail behind the glass.
      p.add(s * 4.99, 1.493, side * 0.909, 7.186, 0.142, 0.558, "#c8814b");
      p.add(s * 4.99, 1.799, side * 1.137, 7.186, 0.68, 0.137, "#a45b3c");
      p.add(s * 4.99, 2.817, side * 0.83, 7.4, 0.05, 0.05, gold);
      for (const x of [1.33, 3.68, 6.05, 8.47])
        p.add(s * x, 2.05, side * 0.841, 0.05, 2.032, 0.05, gold);
      plate(
        car,
        "厦 门 大 学   ·   海 岸 线",
        "",
        s * 5.25,
        1.337,
        side * 1.444,
        4.38,
        0.385,
        side < 0 ? Math.PI : 0,
      );
    }
    p.add(s * 5.46, 3.89, 0, 3.26, 0.254, 1.71, steel);
    for (let j = -6; j <= 6; j++) p.add(s * 5.46 + j * 0.222, 4.023, 0, 0.124, 0.039, 1.43, dark);
    for (const n of [-1, 1]) {
      p.add(s * 0.625, 4.145, n * 0.437, 1.409, 0.079, 0.076, dark, 0, s * 0.48);
      p.add(s * 0.625, 4.785, n * 0.437, 1.409, 0.079, 0.076, dark, 0, -s * 0.48);
    }
  }
  p.add(0, 3.822, 0, 0.38, 0.095, 1.26, dark);
  p.add(0, 5.104, 0, 0.87, 0.08, 2.09, steel);
  p.add(0, 1.433, 1.34, 2.12, 0.986, 0.164, emerald);
  p.add(0, 2.547, 1.36, 2.12, 1.22, 0.037, "#b7dbe3", 0, 0, 0, "glass");
  p.add(0, 1.733, 1.431, 2.13, 0.153, 0.063, gold);
  plate(car, "01    白城沙滩    ⇄    演武海岸", "", 0, 3.312, -1.559, 3.97, 0.357, Math.PI);
  plate(car, "01    白城沙滩    ⇄    演武海岸", "", 0, 3.312, 1.559, 3.97, 0.357);
  p.mount(car);
  return {
    car,
    open(t: number) {
      doors.position.x = -0.54 - t * 1.02;
      other.position.x = -doors.position.x;
    },
  };
}
