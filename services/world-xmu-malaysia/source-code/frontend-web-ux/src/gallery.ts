import { chair, lowTable } from "./reception";
import { Finish as F, Model, frames, ivory, marble } from "./kit";
import { foyer, gallery, pose } from "./survey";

const { wall, ceiling, lobby, setback } = foyer;
const { end, jamb, columns, front, back } = gallery;
const width = end - jamb / 2;
const span = width - wall;
const metal = 0x26262a;

function seating(m: Model) {
  // Group the loose chairs around two circular tables. A longer bench
  // is fixed to the panelling at the far end, facing the entrance court.
  chair(m, 7.37, -10.18, 1.21, 0x71302b);
  chair(m, 8.2, -11.18, 0.14, 0x562630);
  chair(m, 9.21, -10.09, -1.09, 0x292433);
  lowTable(m, 8.18, -10.07);
  chair(m, 12.17, -11.45, 0.23, 0x3a2d35);
  chair(m, 13.42, -10.71, -1.4, 0x742c2e);
  lowTable(m, 12.46, -10.48);
  m.frame(pose(17.27, -12.92));
  for (const x of [-1.39, 1.39]) m.box(x, 0.253, 0, 0.093, 0.445, 0.554, frames, F.Steel);
  m.box(0, 0.426, 0, 3.19, 0.12, 0.62, 0x8d543d, F.Wood);
  for (let i = -2; i <= 2; i++) {
    m.box(0.624 * i, 0.526, 0, 0.611, 0.117, 0.59, 0x53383b);
    m.box(0.624 * i, 0.828, -0.282, 0.611, 0.512, 0.115, 0x673539, F.Plaster, 0, -0.12);
  }
}

// The west room has a standing worktop, shelving and tall equipment
// bays. Recess the doors between the rails so their edges cast relief.
function study(m: Model) {
  const oak = 0x79543e,
    veneer = 0xad805d;
  for (const x of [-7.93, -17.32]) {
    m.frame(pose(x, x < -10 ? -13.22 : -11.06, x < -10 ? 0 : 0.32));
    const w = x < -10 ? 3.4 : 1.46;
    m.box(0, 1.29, 0, w, 2.55, 0.478, oak, F.Wood);
    for (const s of [-1, 1]) {
      m.box((s * (w - 0.074)) / 2, 1.297, 0.129, 0.074, 2.58, 0.512, veneer, F.Wood);
      m.box(s * (w * 0.25 - 0.028), 0.418, 0.258, w / 2 - 0.088, 0.736, 0.045, 0x74533e, F.Wood);
      m.box(s * 0.091, 0.663, 0.298, 0.033, 0.173, 0.032, 0xada490, F.Steel);
    }
    for (let i = 0; i < 6; i++)
      m.box(0, 0.794 + 0.35 * i, 0.302, w - 0.148, 0.034, 0.19, veneer, F.Wood);
    for (let i = 0; i < 5; i++) {
      const n = x < -10 ? 9 : 5;
      for (let j = 0; j < n; j++) {
        const high = 0.198 + 0.038 * ((i * 7 + j * 5) % 3);
        const d = (i % 2 ? 1 : -1) * (w / 2 - 0.145 - 0.102 * j);
        const tint = [0x64453a, 0xb5afa1, 0x405749, 0x593339, 0x363841][(j * 3 + i * 2) % 5]!;
        m.box(d, 0.811 + i * 0.35 + high / 2, 0.304, 0.096, high, 0.127, tint);
      }
    }
  }
  m.frame(pose(-9.12, -12.48));
  m.box(0, 0.314, 0, 0.61, 0.571, 0.611, 0x62584b);
  m.box(0, 0.76, 0, 0.69, 0.36, 0.67, 0xc6c1b6);
  m.box(0, 0.963, 0, 0.658, 0.064, 0.645, frames, F.Steel);
  m.box(0, 1.021, -0.021, 0.55, 0.085, 0.57, 0xdfd7ca);
  m.box(-0.17, 0.885, 0.346, 0.18, 0.087, 0.046, 0x21282e, F.Glass);
  for (const y of [0.29, 0.51]) m.box(0, y, 0.314, 0.51, 0.026, 0.031, 0x3c3333);
}

// Continue the angled screens with fixed lights. The short return at
// each corner meets the frame beside the three pairs of doors.
export function galleries(m: Model) {
  for (const sign of [-1, 1]) {
    m.frame();
    const x = sign * (wall + span / 2);
    m.box(x, ceiling + 0.09, (-14 + front) / 2, span, 0.18, 14 + front, ivory);
    m.box(x, ceiling / 2, -13.98, span, ceiling, 0.12, marble, F.Granite);
    m.box(
      sign * (width - 0.049),
      ceiling / 2,
      (-14 + back) / 2,
      0.098,
      ceiling,
      14 + back,
      marble,
      F.Granite,
    );
    for (const { x: at, z, radius } of columns) {
      const diameter = radius * 2;
      m.column(sign * at, ceiling / 2, z, diameter, ceiling, marble, F.Granite);
      // Six courses of stone facing with narrow recessed joints.
      for (let i = 1; i < 6; i++)
        m.column(sign * at, (ceiling * i) / 6, z, diameter + 0.006, 0.011, 0x806151, F.Granite);
      m.column(sign * at, 0.061, z, diameter + 0.012, 0.063, 0x867465, F.Steel);
    }
    const turn = lobby - setback;
    for (const y of [0.117, 3.13, ceiling - 0.055]) {
      m.box(x, y, back, span, y < 1 ? 0.19 : 0.095, 0.134, metal, F.Steel);
      m.box(sign * wall, y, (turn + back) / 2, 0.124, 0.11, back - turn, metal, F.Steel);
    }
    m.box(sign * wall, ceiling / 2, turn, 0.134, ceiling, 0.134, metal, F.Steel);
    m.box(x, 0.113, front, span, 0.17, 0.17, metal, F.Steel);
    m.box(x, 3.13, front - 0.042, span, 0.089, 0.126, metal, F.Steel);
    // The luminous strips are recessed behind the black glazing caps.
    for (let i = 0; i < 9; i++) {
      const dx = span / 9;
      const at = sign * (wall + i * dx);
      m.box(at, ceiling / 2, back, 0.081, ceiling, 0.12, metal, F.Steel);
      if (i % 2 === 0) {
        const cx = at + (sign * dx) / 2;
        m.column(cx, ceiling - 0.018, -6.3, 0.147, 0.038, frames, F.Steel, "pole");
        m.column(cx, ceiling - 0.041, -6.3, 0.099, 0.018, 0x766c5b, F.Steel, "pole");
        m.box(cx, ceiling - 0.145, -11.29, 0.072, 0.045, 4.68, 0xffedd2, F.Light);
      }
    }
    m.box(x, ceiling - 0.05, -11.439, span, 0.097, 4.96, 0xe4d9c9);
    m.box(x, 1.07, -13.783, span, 2.09, 0.259, 0xb98965, F.Wood);
    m.box(x, 2.132, -13.786, span, 0.037, 0.268, 0x735339, F.Steel);
    m.box(
      sign * (width - 0.155),
      ceiling - 0.155,
      (back + front) / 2,
      0.19,
      0.235,
      front - back,
      ivory,
    );
    m.box(sign * (width - 0.206), ceiling - 0.278, -6.62, 0.08, 0.031, 3.32, 0xfff7db, F.Light);
    // A stone foot and metal cap finish the low wall at the end.
    m.box(
      sign * (width - 0.021),
      0.091,
      (front + back) / 2,
      0.045,
      0.148,
      front - back,
      0x6d5d53,
      F.Granite,
    );
    for (const dx of [10.34, 14.84]) {
      m.frame(pose(dx * sign, -12.28));
      m.box(0, 2.09, 0, 0.19, 4.18, 2.76, 0xc6b395, F.Granite);
      m.box(0, 2.09, 1.385, 0.228, 4.18, 0.064, 0x6b493d, F.Wood);
      m.box(0, 0.164, 1.426, 0.227, 0.26, 0.052, metal, F.Steel);
    }
  }
  seating(m);
  study(m);
  m.frame();
}
