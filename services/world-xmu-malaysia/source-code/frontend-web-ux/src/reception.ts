import * as T from "three";
import { Model, Finish as F, frames, ivory } from "./kit";
import { foyer, pose, offset, type XYZ } from "./survey";

// Panorama 7, facing the three pairs of glazed leaves. Fit the display
// and seating bays inside the existing, shallower game lobby.
const { ceiling, lobby, wall, setback } = foyer;
const enamel = 0x211e21,
  brass = 0xad8e68,
  nickel = 0xb7b6b1;
export const bays = 5;
const span = Math.hypot(wall, setback);
const pitch = span / bays;
// Frames, glass and handles share the same centre and normal on each side.
export const screens = [-1, 1].map((side) => ({
  side,
  span,
  frame: pose((side * wall) / 2, lobby - setback / 2, side * Math.atan2(setback, wall)),
}));

// The translucent stripe has a dark rule along both edges. Use the game
// pictogram and bilingual campus name in place of the tiny original crest.
export function safetyBand() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 192;
  const c = canvas.getContext("2d")!;
  c.scale(2, 2);
  c.fillStyle = "#dedde4";
  c.fillRect(0, 0, 512, 96);
  c.fillStyle = "#473549";
  for (const y of [3, 89]) c.fillRect(0, y, 512, 4);
  c.beginPath();
  c.moveTo(62, 37);
  c.lineTo(92, 19);
  c.lineTo(122, 37);
  c.lineTo(122, 41);
  c.lineTo(62, 41);
  c.fill();
  for (const x of [70, 89, 108]) c.fillRect(x, 46, 6, 22);
  c.fillRect(63, 71, 58, 5);
  c.textAlign = "center";
  c.font = "600 19px sans-serif";
  c.fillText("XIAMEN UNIVERSITY MALAYSIA", 290, 42, 298);
  c.font = "bold 24px sans-serif";
  c.fillText("厦门大学马来西亚分校", 290, 72, 285);
  const band = new T.CanvasTexture(canvas);
  band.wrapS = T.RepeatWrapping;
  band.anisotropy = 4;
  return band;
}

// The two handles bow away from the stile and return to metal pads.
// Continuous rings avoid cracks between cylinder caps at touching distance.
function pull(side: number) {
  const mesh = new Model();
  const steps = 18,
    sides = 12;
  const ring = (i: number, j: number): XYZ => {
    const t = (i * Math.PI) / steps;
    const a = (2 * Math.PI * j) / sides;
    const dx = side * 0.053,
      dz = 0.098,
      reach = Math.hypot(dx, dz);
    const slope = Math.atan2(Math.PI * reach * Math.cos(t), 0.86);
    const u = 0.015 * Math.cos(a),
      v = 0.015 * Math.sin(a);
    const r = Math.sin(t) + (u * Math.cos(slope)) / reach;
    return [
      side * 0.047 + dx * r + (dz * v) / reach,
      1.34 + (0.86 * i) / steps - u * Math.sin(slope),
      0.086 + dz * r - (dx * v) / reach,
    ];
  };
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < sides; j++)
      mesh.quad(ring(i, j), ring(i, j + 1), ring(i + 1, j + 1), ring(i + 1, j), nickel, F.Steel);
  return mesh.panelPart(side > 0 ? "pull-right" : "pull-left", 0.8);
}

function screen(m: Model) {
  const left = pull(-1),
    right = pull(1);
  m.frame();
  m.box(0, ceiling / 2, lobby, 0.141, ceiling, 0.156, enamel, F.Steel);
  for (const { side: s, frame: f } of screens) {
    m.frame(f);
    for (let i = 1; i <= bays; i++) {
      const x = s * ((i - bays / 2) * pitch - (i === bays ? 0.09 : 0));
      m.box(x, ceiling / 2, 0, i <= 3 ? 0.14 : 0.078, ceiling, 0.131, enamel, F.Steel);
    }
    for (const y of [0.088, 3.13, ceiling - 0.055])
      m.box(0, y, 0, span, 0.111, 0.121, enamel, F.Steel);
    const mount = (x: number, side: number) => {
      m.frame(offset(f, x, 0));
      m.instance(side > 0 ? right : left);
      for (const y of [1.34, 2.2])
        m.box(side * 0.047, y, 0.081, 0.049, 0.05, 0.069, nickel, F.Steel);
    };
    // Three pairs of doors, two hinged leaves meeting at each handle set.
    const centre = (-s * span) / 2,
      outer = centre + s * pitch * 2;
    mount(centre, s);
    mount(outer, -1);
    mount(outer, 1);
    m.frame(f);
    if (s > 0) m.box(centre, 1.213, 0.083, 0.042, 0.048, 0.037, nickel, F.Steel);
    m.box(outer, 1.213, 0.083, 0.042, 0.048, 0.037, nickel, F.Steel);
    m.box(s * pitch * 1.5, 0.123, 0, pitch * 2, 0.184, 0.117, ivory, F.Granite);
  }
}

function canopy(m: Model) {
  // The timber battens end at the edge of a luminous coffer. The side
  // bays continue under wood, with strips of light over the worktops.
  m.frame();
  // Cut the deck and each slat back to the head of the angled glazing.
  const front = (x: number) => lobby - 0.091 - (Math.abs(x) * setback) / wall;
  for (const x of [-wall, 0]) {
    const end = x + wall;
    m.quad(
      [x, 4.106, front(x)],
      [x, 4.106, -13.94],
      [end, 4.106, -13.94],
      [end, 4.106, front(end)],
      0x231f20,
      F.Wood,
    );
  }
  for (let i = -63; i <= 63; i++) {
    const x = i * 0.1,
      start = front(x),
      end = Math.abs(i) <= 36 ? -10.704 : -13.9;
    m.box(x, 4.028, (start + end) / 2, 0.041, 0.16, start - end, 0x805942, F.Wood);
  }
  for (const s of [-1, 1]) {
    for (const x of [1.08, 3.28, 4.53, 5.78]) {
      const start = front(x) - 0.18,
        end = x < 3.6 ? -10.65 : -13.6;
      m.box(s * x, 3.94, (start + end) / 2, 0.084, 0.044, start - end, 0xfff1e8, F.Light);
    }
  }
  m.box(0, 3.94, -9.67, 0.74, 0.032, 0.55, 0x48423f, F.Steel);
  for (let i = -4; i <= 4; i++)
    m.box(0, 3.91, -9.67 + 0.057 * i, 0.71, 0.031, 0.024, nickel, F.Steel);
  m.box(0, 3.86, -12.25, 7.33, 0.51, 3.12, brass, F.Steel);
  for (let x = -2; x <= 2; x++)
    for (let row = 0; row < 2; row++)
      m.box(x * 1.45, 3.578, -11.49 - 1.52 * row, 1.33, 0.058, 1.396, 0xffe5d3, F.Light);
}

function terminals(m: Model, x = -4.26, z = -11.31, bearing = 0.12) {
  // Standing terminals to the left, on a continuous worktop with T legs.
  m.frame(pose(x, z, bearing));
  m.box(0, 0.976, 0, 2.48, 0.066, 0.706, frames, F.Wood);
  for (const x of [-0.93, 0.93]) {
    m.box(x, 0.49, 0, 0.067, 0.92, 0.096, frames, F.Steel);
    m.box(x, 0.054, 0, 0.088, 0.052, 0.75, nickel, F.Steel);
  }
  for (const x of [-0.8, 0, 0.8]) {
    m.box(x, 1.475, -0.135, 0.597, 0.372, 0.061, enamel, F.Steel);
    m.box(x, 1.475, -0.099, 0.56, 0.329, 0.013, 0x132439, F.Glass);
    m.box(x, 1.172, -0.135, 0.056, 0.289, 0.065, frames, F.Steel);
    m.box(x, 1.026, -0.11, 0.25, 0.036, 0.18, frames, F.Steel);
    m.box(x, 1.025, 0.18, 0.39, 0.032, 0.146, frames, F.Steel);
    m.box(x + 0.27, 1.03, 0.18, 0.06, 0.044, 0.108, frames, F.Steel);
  }
}

// Dark freestanding displays flanking the entrance. No fabricated notices.
function display(m: Model, s: number) {
  m.frame(pose(s * 4.77, -10.19, -s * 0.28));
  for (const d of [-1, 1]) {
    const x = d * 0.317;
    m.box(x, 0.721, 0, 0.049, 1.36, 0.077, enamel, F.Steel);
    m.box(x, 0.103, 0, 0.058, 0.063, 0.582, enamel, F.Steel);
    for (const z of [-0.24, 0.24])
      m.place("pole", x, 0.065, z, 0.074, 0.061, 0.074, frames, F.Steel, 0, 0, Math.PI / 2);
  }
  m.box(0, 1.667, 0, 1.15, 0.742, 0.109, enamel, F.Steel);
  m.box(0, 1.667, 0.058, 1.093, 0.692, 0.013, 0x141826, F.Glass);
  m.box(0, 0.832, 0.07, 0.889, 0.041, 0.284, enamel, F.Steel);
}

export function chair(m: Model, x: number, z: number, yaw: number, cloth: number) {
  m.frame(pose(x, z, yaw));
  // Polished pedestal and a wraparound, curved upholstered shell.
  m.column(0, 0.053, 0, 0.52, 0.05, nickel, F.Steel, "drum");
  m.column(0, 0.24, 0, 0.083, 0.34, nickel, F.Steel, "pole");
  m.column(0, 0.447, 0, 0.672, 0.139, cloth, F.Plaster, "drum");
  const at = (i: number, r: number, h: number): XYZ => {
    const a = i * 0.148;
    return [r * Math.sin(a), h, -r * Math.cos(a)];
  };
  for (let i = -13; i < 13; i++) {
    const points = (k: number) => {
      const y = 0.682 + 0.37 * Math.cos(k * 0.118);
      return [
        at(k, 0.334, 0.408),
        at(k, 0.469, y),
        at(k, 0.378, y - 0.008),
        at(k, 0.29, 0.49),
      ] as const;
    };
    const a = points(i),
      b = points(i + 1);
    for (let j = 0; j < 3; j++) m.quad(a[j]!, a[j + 1]!, b[j + 1]!, b[j]!, cloth);
    if (i === -13) m.quad(a[0], a[3], a[2], a[1], cloth);
    if (i === 12) m.quad(b[0], b[1], b[2], b[3], cloth);
  }
}

export function reception(m: Model) {
  screen(m);
  canopy(m);
  // The short red mat is inside the partition. Visitors can walk the
  // public passage all the way along its glazed front as before.
  m.box(0, 0.038, -10.684, 3.63, 0.02, 0.548, 0xbc2c25);
  for (const s of [-1, 1]) {
    const x = s * 1.59;
    m.box(x, 0.701, -11.1, 1.09, 1.169, 0.065, 0xb5b2b5);
    // Circular motif in the frosted lane divider, using the same portico
    // as the safety band in place of the university seal.
    m.place("annulus", x, 0.715, -11.06, 0.458, 0.018, 0.458, 0x7b7377, F.Steel, 0, Math.PI / 2);
    for (const dx of [-0.079, 0, 0.079]) m.box(x + dx, 0.694, -11.06, 0.027, 0.14, 0.02, 0x7b7377);
    m.box(x, 0.6, -11.06, 0.252, 0.026, 0.02, 0x7b7377);
    m.place("pediment", x, 0.802, -11.06, 0.26, 0.07, 0.02, 0x7b7377);
    for (const post of [-0.593, 0.593]) {
      m.box(x + post, 0.719, -11.1, 0.098, 1.38, 0.148, nickel, F.Steel);
      m.box(x + post, 0.052, -11.1, 0.25, 0.048, 0.26, nickel, F.Steel);
    }
    m.box(x, 1.337, -11.1, 1.136, 0.084, 0.15, enamel, F.Steel);
  }
  // Marble intrados behind the short gate lanes. The depth beyond the
  // arch is an estimate, bounded by the original back of the entry hall.
  m.place("arcade", 0, 2.31, -12.94, 6.24, 4.6, 0.52, 0xe1d0b9, F.Granite);
  m.box(0, 1.62, -13.68, 4.44, 3.23, 0.094, 0xc2b4a1, F.Glass);
  for (const x of [-2, -1, 0, 1, 2]) m.box(x, 1.63, -13.62, 0.037, 3.24, 0.06, brass, F.Steel);
  for (const h of [0.12, 2.51, 3.18]) m.box(0, h, -13.61, 4.22, 0.052, 0.064, brass, F.Steel);
  for (const x of [-1, 0, 1]) m.box(x * 1.16, 2.86, -13.325, 1.071, 0.06, 0.656, 0xffefdc, F.Light);
  for (const s of [-1, 1]) display(m, s);
  terminals(m);
  chair(m, 3.42, -11.73, 0.82, 0x832e28);
  chair(m, 4.86, -11.86, -0.86, 0x392f37);
  lowTable(m, 4.18, -11.28);
  terminals(m, -12.51, -10.24, -0.11);
  m.frame();
}
export function lowTable(m: Model, x: number, z: number) {
  m.frame(pose(x, z));
  m.column(0, 0.05, 0, 0.387, 0.044, nickel, F.Steel, "drum");
  m.column(0, 0.311, 0, 0.089, 0.509, nickel, F.Steel, "pole");
  m.column(0, 0.58, 0, 0.664, 0.056, 0xa17857, F.Wood, "drum");
  m.frame();
}
