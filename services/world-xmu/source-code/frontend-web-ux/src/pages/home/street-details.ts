import * as T from "three";
import { Campus, post, round } from "./campus";
import { terrainHeight } from "./relief";

const graphite = "#313d43",
  steel = "#b7bcc0";
const rim = new T.TorusGeometry(1, 0.065, 6, 28);
const tube = new T.CylinderGeometry(1, 1, 1, 7);

function bicycle(c: Campus, n: number) {
  const paint = ["#35666d", "#27324b", "#e4dfd4", "#b94a23", "#7792a4", "#988b94"][n % 6]!;
  const strut = (x: number, y: number, u: number, v: number, r: number, colour: string, z = 0) =>
    c.add(
      tube,
      (x + u) / 2,
      (y + v) / 2,
      z,
      r,
      Math.hypot(u - x, v - y),
      r,
      colour,
      0,
      Math.atan2(x - u, v - y),
    );
  for (const x of [-0.51, 0.54]) {
    c.add(rim, x, 0.344, 0, 0.324, 0.324, 0.39, "#242a2e");
    c.add(rim, x, 0.344, 0, 0.29, 0.29, 0.19, steel);
    c.add(post, x, 0.344, 0, 0.035, 0.132, 0.035, graphite, 0, 0, Math.PI / 2);
    const spokes = c.high ? 10 : 5;
    for (let i = 0; i < spokes; i++) {
      const a = (i * Math.PI) / spokes,
        dx = 0.288 * Math.cos(a),
        dy = 0.288 * Math.sin(a);
      strut(x - dx, 0.344 - dy, x + dx, 0.344 + dy, 0.0032, steel);
    }
    strut(x, 0.54, x, 0.62, 0.015, "#e99731");
  }
  const seat = 0.89 + 0.03 * Math.sin(n * 4);
  strut(-0.51, 0.344, -0.085, 0.32, 0.017, graphite);
  strut(-0.51, 0.344, -0.21, 0.735, 0.015, paint);
  strut(-0.085, 0.32, -0.21, 0.735, 0.026, paint);
  strut(-0.21, 0.735, -0.254, seat, 0.017, steel);
  strut(-0.085, 0.32, 0.423, 0.715, 0.038, paint);
  strut(-0.21, n % 3 ? 0.733 : 0.545, 0.392, 0.783, 0.022, paint);
  strut(0.54, 0.344, 0.403, 0.797, 0.024, paint);
  strut(0.403, 0.797, 0.357, 0.984, 0.018, steel);
  c.box(0.357, 0.984, 0, 0.037, 0.037, 0.563, graphite);
  for (const s of [-1, 1]) {
    c.box(0.322, 0.98, s * 0.229, 0.117, 0.044, 0.05, "#242a2e");
    strut(-0.085, 0.32, -0.085 + 0.12 * s, 0.32 + 0.12 * s, 0.014, graphite, 0.067 * s);
    c.box(-0.085 + 0.12 * s, 0.32 + 0.12 * s, 0.115 * s, 0.074, 0.033, 0.092, "#394145");
  }
  c.add(round, -0.246, seat + 0.035, 0, 0.158, 0.056, 0.112, "#4a3c36");
  c.add(rim, -0.085, 0.32, 0.061, 0.098, 0.098, 0.139, steel);
  if (n % 3 === 0) {
    c.box(-0.503, 0.724, 0, 0.44, 0.026, 0.19, graphite);
    c.box(-0.69, 0.686, 0, 0.027, 0.057, 0.089, "#ac382f");
    strut(-0.51, 0.344, -0.656, 0.72, 0.011, graphite);
  } else {
    c.box(0.61, 0.754, 0, 0.24, 0.027, 0.35, graphite);
    for (const s of [-1, 1]) {
      c.box(0.61, 0.957, s * 0.18, 0.279, 0.02, 0.019, graphite);
      c.box(0.61 + s * 0.133, 0.957, 0, 0.02, 0.02, 0.366, graphite);
      for (let j = -2; j <= 2; j++) {
        c.box(0.61 + j * 0.055, 0.857, s * 0.17, 0.012, 0.202, 0.012, graphite);
        c.box(0.61 + s * 0.127, 0.857, j * 0.082, 0.012, 0.202, 0.012, graphite);
      }
    }
  }
}

function cycleLane(c: Campus) {
  // The ramp slopes eastwards. Locate each pair of wheels at its own
  // ground level and leave the road centre open for moving vehicles.
  const yaw = Math.atan2(14.9, 90);
  for (let i = 0; i < 21; i++) {
    c.place(-322, -89.9, yaw);
    const p = c.project((i - 10) * 0.883, -4.38 + 0.112 * Math.sin(i * 4.27));
    c.place(p.x, p.z, yaw - 1.29 + 0.107 * Math.sin(1.8 * i));
    c.base = terrainHeight(p.x, p.z);
    bicycle(c, i);
  }
  c.place(-322, -89.9, yaw);
  c.solid(0, -4.38, 18.92, 1.94, 1.04);
  c.base = undefined;
  for (const i of [-14, -8, -2, 4, 10, 16]) {
    c.tree(i, -6.15, false, 1.45);
    c.tree(i - 1.38, 4.35, false, 1.59);
  }
  for (let i = -10; i <= 10; i++) {
    const p = c.project(i, -5.69);
    c.base = terrainHeight(p.x, p.z);
    c.add(post, i, 0.653, -5.69, 0.036, 1.34, 0.036, graphite);
    if (i === 10) break;
    for (const y of [0.24, 1.14]) c.box(i + 0.5, y, -5.69, 1.02, 0.041, 0.043, graphite, 0, 0.02);
    for (let k = 1; k < 6; k++) c.box(i + k / 6, 0.68, -5.69, 0.016, 0.95, 0.016, graphite);
  }
  c.place();
  c.base = undefined;
}

export function gateDetails(c: Campus) {
  c.place(-745.8, -510, -1.972);
  c.base = terrainHeight(-745.8, -510);
  for (const s of [-1, 1]) {
    // Stone quoins and the dark recessed moulding around the main arch.
    c.box(0, 8.532, s * 0.976, 0.468, 0.45, 0.282, "#485655");
    c.box(0, 8.771, s * 0.991, 0.615, 0.092, 0.37, "#384845");
    for (let j = 0; j < 46; j++) {
      const a = ((j + 0.5) * Math.PI) / 46;
      c.box(
        4.157 * Math.cos(a),
        4.45 + 4.157 * Math.sin(a),
        s * 0.948,
        0.054,
        0.288,
        0.056,
        "#656362",
        0,
        a,
      );
    }
    for (const x of [4.38, 5.58, -4.38, -5.58])
      for (let j = 0; j < 8; j++)
        c.add(post, x, 1.5 + j * 0.923, s * 0.98, 0.489, 0.022, 0.489, "#b5a99d");
    // Separate five-kilometre speed signs face approaching traffic.
    const x = s * 5.93,
      z = s * 2.53;
    c.add(post, x, 1.85, z, 0.045, 3.7, 0.045, "#6e716d");
    c.box(x, 3.53, z, 1.08, 1.45, 0.069, "#ecede8");
    const angle = s > 0 ? 0 : Math.PI;
    c.add(rim, x, 3.747, z + s * 0.046, 0.362, 0.362, 0.3, "#bc4933");
    c.sign("5", x, 3.747, z + s * 0.068, 0.52, 0.616, "transparent", graphite, angle);
    c.sign("保持车距", x, 3.139, z + s * 0.066, 0.89, 0.245, "transparent", "#295756", angle);
  }
  c.place();
  c.base = undefined;
}
export function streetDetails(c: Campus) {
  gateDetails(c);
  cycleLane(c);
}
