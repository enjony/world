import * as T from "three";
import { type Campus, disk, ridge } from "./campus";
import { GradedPaving } from "./graded-paving";
import { hall, hallFlights, hallPoint, wallFace, tread } from "./fengyu-plan";
import { terrainHeight } from "./relief";

const stone = "#b6a18a",
  pale = "#e5d9be",
  trim = "#ebe7d8",
  wood = "#295242",
  steel = "#263739";
const spacing = 3.85;
const arch = new T.Shape();
arch.moveTo(-1, 0);
arch.lineTo(-1, 2.92);
arch.absarc(0, 2.92, 1, Math.PI, 0, true);
arch.lineTo(1, 0);
arch.closePath();
const opening = new T.ExtrudeGeometry(arch, { depth: 1, curveSegments: 10, bevelEnabled: false });
const cap = new T.Shape();
cap.moveTo(-1, 0);
cap.lineTo(0, 1);
cap.lineTo(1, 0);
cap.closePath();
const gable = new T.ExtrudeGeometry(cap, { depth: 1, bevelEnabled: false });

function door(c: Campus, x: number, s: number, y: number) {
  const z = wallFace + 0.24;
  c.add(opening, x, y, s * z, 1.23, 1.09, 0.21, trim, s < 0 ? Math.PI : 0);
  c.add(opening, x, y, s * (z + 0.22), 1.035, 1, 0.066, wood, s < 0 ? Math.PI : 0);
  c.box(x, y + 2.91, s * (z + 0.31), 2.04, 0.116, 0.095, "#45684f");
  c.box(x, y + 1.45, s * (z + 0.31), 0.063, 2.91, 0.09, steel);
  if (!c.high) return;
  for (let i = -2; i <= 2; i++) {
    const a = (i * Math.PI) / 6;
    c.box(
      x + Math.sin(a) * 0.49,
      y + 2.92 + Math.cos(a) * 0.49,
      s * (z + 0.31),
      0.04,
      0.98,
      0.048,
      "#637c68",
      0,
      -a,
    );
  }
  for (const k of [-1, 1]) {
    for (const h of [0.54, 1.49, 2.41]) {
      c.box(x + k * 0.51, y + h, s * (z + 0.309), 0.81, 0.76, 0.071, "#476b54");
      c.box(x + k * 0.51, y + h, s * (z + 0.345), 0.67, 0.63, 0.049, "#30573f");
    }
    c.box(x + k * 0.124, y + 1.26, s * (z + 0.376), 0.056, 0.33, 0.094, "#baa27d");
  }
}

function sash(c: Campus, x: number, s: number, y: number, w: number, h: number, color: string) {
  const z = wallFace + 0.25;
  c.box(x, y, s * z, w + 0.29, h + 0.28, 0.18, "#8e806c");
  c.box(x, y, s * (z + 0.1), w + 0.13, h + 0.13, 0.119, color);
  c.box(x, y, s * (z + 0.17), w, h, 0.056, "#354a4d");
  c.box(x, y, s * (z + 0.215), w, 0.071, 0.067, color);
  for (const q of c.high && h > 1 ? [-0.36, -0.16, 0, 0.16, 0.36] : [0])
    c.box(x + w * q, y, s * (z + 0.218), 0.049, h, 0.068, color);
  c.box(x, y - h * 0.5 - 0.135, s * (z + 0.086), w + 0.42, 0.138, 0.398, stone);
}

function facade(c: Campus, eave: number, s: number) {
  const floor = s < 0 ? hallFlights[0]!.top : 15.79;
  const z = wallFace;
  c.solid(0, s * (z + 0.23), 35.39, 0.76, eave - floor);
  c.support(0, eave - 3, s * z, 35.39, 6, 0.31, stone);
  if (c.high) {
    for (let j = 0; j < Math.floor((eave - floor + 0.8) / 0.43); j++) {
      const y = eave - 0.4 - j * 0.43;
      c.box(0, y, s * (z + 0.162), 35.38, 0.019, 0.018, "#978470");
    }
  }
  for (let i = -4; i <= 4; i++) {
    const x = i * spacing;
    const entry = s < 0 ? Math.abs(i) <= 1 : Math.abs(i) === 3;
    if (entry) door(c, x, s, s < 0 ? floor : hallFlights[i < 0 ? 1 : 2]!.top);
    else sash(c, x, s, floor + (s < 0 ? 3.18 : 2.48), 2.15, s < 0 ? 3.65 : 2.95, trim);
    sash(c, x, s, eave - 1.14, 2.14, 0.76, "#526557");
  }
  for (let i = -4.5; i <= 4.5; i++) {
    const x = spacing * i;
    c.support(x, eave - 3, s * (z + 0.215), 0.61, 6, 0.65, "#baab94");
    if (c.high) {
      for (let row = 0; row < 14; row++)
        c.box(x, eave - 0.53 - row * 0.465, s * (z + 0.545), 0.63, 0.035, 0.022, "#8f806a");
    }
  }
  c.box(0, eave - 0.16, s * (z + 0.2), 35.88, 0.29, 0.67, "#867263");
}

function pitchedRoof(c: Campus, eave: number) {
  const rise = 3.57,
    half = 10.29;
  const angle = Math.atan2(rise, half),
    slope = Math.hypot(half, rise);
  for (const s of [-1, 1]) {
    c.support(s * 17.57, eave - 3, 0, 0.33, 6, 18.37, stone);
    c.add(gable, s * 17.51, eave - 0.13, 0, 9.45, rise + 0.1, 0.35, "#b6a18a", (Math.PI / 2) * s);
    c.box(s * 17.76, eave + 1.1, 0, 0.138, 0.92, 2.8, "#534c42");
    for (let j = -2; j <= 2; j++) c.box(s * 17.85, eave + 1.1, j * 0.48, 0.09, 1.02, 0.095, pale);
    c.rooftop = true;
    c.box(0, eave + rise / 2, (s * half) / 2, 36.77, 0.21, slope, "#bd5e3e", 0, 0, s * angle);
    c.rooftop = false;
    c.box(0, eave - 0.06, s * half, 36.92, 0.245, 0.16, "#733d2d");
    if (c.high) {
      for (let j = -26; j <= 26; j++)
        c.box(
          j * 0.68,
          eave + rise * 0.5 + 0.113,
          s * half * 0.5,
          0.073,
          0.052,
          slope,
          "#d98558",
          0,
          0,
          s * angle,
        );
      for (const side of [-1, 1])
        c.box(
          side * 18.35,
          eave + rise * 0.5,
          s * half * 0.5,
          0.2,
          0.34,
          slope,
          "#974831",
          0,
          0,
          s * angle,
        );
    }
  }
  c.rooftop = true;
  c.box(0, eave + rise + 0.135, 0, 37, 0.24, 0.77, "#a14930");
  c.box(0, 18.08, -10.86, 13.14, 0.237, 3.59, trim);
  c.rooftop = false;
  c.box(0, 18.21, -12.59, 13.23, 0.094, 0.174, pale);
  for (const x of [-3.85, 0, 3.85]) c.add(disk, x, 17.927, -11.55, 0.25, 0.093, 0.25, "#fff3dc");
}

// Keep the registered stone shell. Its former residential fittings are
// removed together with the inferred roof in terrain/align.mjs.
export function fengyu(c: Campus) {
  const { ox, oz, axis, base, lot, rooftop } = c;
  const eave = terrainHeight(hall.x, hall.z) + 12 - hall.inset;
  c.place(hall.x, hall.z, hall.yaw);
  c.lot = "";
  c.rooftop = false;
  c.base = 0;
  for (const side of [-1, 1]) facade(c, eave, side);
  pitchedRoof(c, eave);
  for (const f of hallFlights) {
    let start = wallFace;
    for (let i = 0; i < f.count; i++) {
      const depth = i === 0 ? f.landing : tread;
      const y = f.top - i * f.rise;
      c.support(
        f.u,
        y - 0.112,
        (start + depth / 2) * f.side,
        f.width,
        0.224,
        depth + 0.002,
        i % 2 ? "#ab9d8f" : "#c8b9aa",
      );
      c.box(f.u, y - 0.04, (start + depth - 0.019) * f.side, f.width + 0.021, 0.075, 0.07, pale);
      start += depth;
    }
  }
  c.base = undefined;
  const apron = new GradedPaving(c);
  // Continue out to the near edge of path 152570615. The stone joints
  // and the paving follow the same triangles as the surrounding grass.
  apron.box(0, 0.009, -15.57, 13.79, 0.012, 9.87, "#b9afa0");
  apron.box(0, 0.006, -15.92, 31.86, 0.012, 3.5, "#bab0a1");
  for (let i = -3; i <= 3; i++) apron.box(i * 1.92, 0.017, -15.57, 0.033, 0.004, 9.83, "#887c71");
  for (let i = 0; i < 6; i++) apron.box(0, 0.017, -12.84 - i * 1.45, 13.8, 0.004, 0.034, "#958777");
  for (const s of [-1, 1]) {
    apron.box(s * 11.4, 0.014, -14.05, 9.16, 0.028, 0.18, pale);
    apron.box(s * 11.4, 0.014, -17.8, 9.16, 0.028, 0.18, pale);
  }
  apron.finish();
  for (const s of [-1, 1]) {
    c.support(s * 9.1, 0.22, -10.6, 4.34, 0.44, 1.32, "#9b9282");
    for (let i = -4; i <= 4; i++)
      c.add(
        ridge,
        s * 9.1 + i * 0.44,
        0.63,
        -10.6 + Math.sin(i * 3) * 0.1,
        0.59,
        0.47 + 0.06 * Math.cos(i * 4),
        0.73,
        i % 2 ? "#628240" : "#739442",
      );
    c.solid(s * 9.1, -10.6, 4.36, 1.36, 1.05);
  }
  // Recessed palm planting outside the clear apron; no random trees
  // between the road and the projecting white entrance.
  const seed = c.seed,
    mask = c.clearPlanting;
  c.clearPlanting = undefined;
  for (const s of [-1, 1]) c.tree(s * 13.4, -11.28, true, 0.94);
  c.seed = seed;
  c.clearPlanting = mask;
  const outline = [
    hallPoint(-18, -19.3),
    hallPoint(18, -19.3),
    hallPoint(18, 11.7),
    hallPoint(-18, 11.7),
  ];
  c.game.areas.push({ name: "风雨球场", en: "Fengyu Sports Hall", outline });
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.rooftop = rooftop;
}
