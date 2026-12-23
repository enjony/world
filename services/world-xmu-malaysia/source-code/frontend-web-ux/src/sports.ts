import { passageRoof, rearWall, roomFace, roomRoof, serviceRooms, westPassage } from "./grandstand";
import { pitch, terrace, aisles, passage, basket, gallery, hallBay } from "./athletics";
import {
  Model,
  Finish as F,
  edge,
  ivory,
  marble,
  concrete,
  brick,
  frames,
  pane,
  zinc,
  type Paint,
} from "./kit";
import {
  activity,
  poolEntrance,
  fitness,
  sportsLane,
  sideGate,
  track,
  stand,
  courts,
} from "./districts";
import { offset, type Point, type Pose, type XYZ } from "./survey";

const steel: Paint = [0x4d575d, 0x62626d],
  cream: Paint = [0xfaf5ee, 0xf2f1f2];
const facade: Paint = [0x293d45, 0x394a54],
  lattice: Paint = [0x353737, 0x444851];

// The short pool elevation differs from the long shaded viewing galleries.
// A projecting screen of brick fins carries up to the edge of the pool.
function poolFront(m: Model) {
  m.frame(poolEntrance);
  m.box(0, 8.82, 0.16, 36.93, 17.64, 0.57, facade, F.Glass);
  for (const y of [4.39, 8.8, 13.2, 17.64]) {
    m.box(0, y, 0.54, 36.93, 0.63, 0.65, marble, F.Granite);
    m.box(0, y + 0.31, 0.84, 37.13, 0.12, 0.33, ivory);
  }
  for (let i = 0; i < 35; i++) {
    m.tier(1);
    m.box(i * 1.06 - 18.02, 8.92, 0.51, 0.064, 17.1, 0.15, frames, F.Steel);
  }
  m.tier(0);
  for (const x of [-17.02, -11.7, -7.58, -3.63, 0.38, 4.14, 8.59, 16.26]) {
    const w = x > 15 ? 4.58 : x > 8 ? 2.94 : x < -16 ? 1.81 : 0.89;
    m.box(x, 8.79, 1.11, w, 17.58, 1.26, brick, F.Brick);
    m.box(x - w / 2 - 0.057, 8.79, 1.61, 0.128, 17.58, 0.38, ivory);
  }
  m.box(0, 17.86, 1.06, 37.74, 0.37, 1.45, ivory);
  m.box(13.15, 3.13, 2.72, 10.12, 0.47, 4.47, edge, F.Steel);
  m.box(13.15, 3.52, 4.69, 10.23, 0.91, 0.18, marble);
  for (let j = -1; j <= 1; j++)
    m.box(12.15 + j * 1.58, 1.35, 0.77, 1.49, 2.7, 0.29, frames, F.Glass);
  m.tier(1);
  for (const j of [-1, 1]) m.column(13.14 + j * 4.8, 1.53, 4.23, 0.25, 3.1, ivory, F.Steel);
}
// The frontage on the courts has a through row of brick piers, with a
// wider, covered entrance where the planted walk meets the parking aisle.
function hallFront(m: Model) {
  m.frame(activity);
  for (let j = -7; j <= 7; j++) {
    const x = j * hallBay;
    if (j !== 1) {
      m.box(x, 2.08, 19.22, 1.86, 4.16, 1.95, brick, F.Brick);
      m.box(x, 0.263, 19.36, 2.2, 0.526, 2.23, ivory, F.Granite);
      m.box(x, 3.99, 19.34, 2.1, 0.32, 2.18, marble);
    }
    m.box(x, 8.07, 18.54, 0.76, 7.6, 0.86, marble);
    m.box(x, 8.07, 19.02, 0.62, 7.62, 0.18, ivory);
    if (j === 7) continue;
    const cx = x + hallBay / 2;
    m.box(cx, 8.06, 18.26, hallBay - 0.7, 7.48, 0.18, pane, F.RecessedGlass);
    m.box(cx, 2.15, 18.26, hallBay - 0.72, 4.17, 0.18, facade, F.RecessedGlass);
    m.tier(1);
    for (let i = -1; i <= 1; i++)
      m.box(cx + i * hallBay * 0.236, 6, 18.389, 0.083, 11.85, 0.105, steel, F.Steel);
    for (const y of [2.91, 7.21, 10.98])
      m.box(cx, y, 18.381, hallBay - 0.69, 0.088, 0.15, steel, F.Steel);
    m.box(cx, 0.18, 18.381, hallBay - 0.68, 0.36, 0.146, concrete, F.Granite);
    m.tier(0);
  }
  // White planter lips stand proud of the slab. Keep the open handrail
  // inside the bed, below the crowns of the taller shrubs.
  const { from, to, trough, levels } = gallery;
  for (const y of levels) {
    m.box(0, y, 19.27, 96.96, 0.42, 4.62, marble, F.Granite);
    m.box(0, y - 0.12, 21.53, 96.98, 0.27, 0.22, ivory);
    m.box((from + to) / 2, y + 0.493, trough, to - from, 0.58, 0.885, ivory, F.Granite);
    m.box((from + to) / 2, y + 0.798, trough, to - from - 0.116, 0.061, 0.721, 0x453931, F.Earth);
    m.tier(1);
    for (const h of [0.74, 1.22]) m.box(0, y + h, 20.42, 96.89, 0.067, 0.072, zinc, F.Steel);
    for (let j = 0; j <= 52; j++)
      m.box(96.84 * (j / 52 - 0.5), y + 0.733, 20.42, 0.064, 1.06, 0.064, zinc, F.Steel);
    m.tier(0);
  }
  m.box(0, 11.99, 19.52, 96.97, 0.49, 3.56, concrete, F.Slate);
  m.box(0, 12.26, 21.17, 97.12, 0.22, 0.23, ivory);
  m.box(0, 12.83, 21.17, 97.12, 1.02, 0.24, edge, F.Slate);
  m.box(0, 13.39, 21.17, 97.12, 0.15, 0.36, cream);
  m.frame(offset(activity, hallBay, 0));
  m.box(0, 1.58, 18.51, 6.68, 3.16, 0.43, frames, F.Steel);
  for (const s of [-1, 1]) {
    m.box(s * 2.436, 1.47, 18.728, 1.61, 2.69, 0.12, pane, F.RecessedGlass);
    m.box(s * 0.784, 1.42, 18.814, 1.55, 2.84, 0.19, steel, F.Steel);
    m.box(s * 0.784, 1.48, 18.922, 1.45, 2.57, 0.051, facade, F.RecessedGlass);
    m.box(s * 0.211, 1.32, 19.045, 0.048, 0.78, 0.06, ivory, F.Steel);
    for (const y of [0.97, 1.67]) m.box(s * 0.211, y, 18.993, 0.048, 0.041, 0.13, ivory, F.Steel);
    m.box(s * 1.638, 1.14, 18.97, 3.06, 0.068, 0.05, marble);
  }
  m.box(0, 3.21, 20.26, 8.34, 0.29, 3.94, marble, F.Granite);
  m.box(0, 3.55, 22.11, 8.34, 0.49, 0.2, ivory);
  for (let j = -2; j <= 2; j++) m.box(1.51 * j, 3.047, 21.23, 0.647, 0.048, 0.184, cream, F.Light);
}

function recreation(m: Model) {
  // Two halls below a white barrel roof and the raised pool deck.
  m.frame(activity);
  m.place("cap", 0, 6, 0, 93.6, 12, 36.4, facade, F.Glass);
  m.box(0, 12.15, 0, 98, 0.6, 39.8, concrete, F.Slate);
  hallFront(m);
  poolFront(m);
  for (let i = 2; i < 4; i++) {
    const w = i % 2 ? 36.4 : 93.6,
      d = i % 2 ? 93.6 : 36.4;
    const face = offset(activity, 0, 0, (i * Math.PI) / 2);
    m.frame(face);
    const bays = Math.round(w / 6.7),
      step = w / bays;
    for (let j = 0; j <= bays; j++) {
      const x = j * step - w / 2;
      m.box(x, 6, d / 2 + 0.28, 1.44, 12, 0.77, brick, F.Brick);
      m.box(x + 0.78, 6, d / 2 + 0.56, 0.14, 12, 0.24, ivory);
      m.tier(1);
      if (j < bays)
        for (let k = 1; k < 4; k++)
          m.box(x + (k * step) / 4, 6, d / 2 + 0.04, 0.087, 12, 0.11, steel, F.Steel);
      m.tier(0);
    }
    for (const y of [...gallery.levels, 11.95]) {
      m.box(0, y, d / 2 + 0.81, w + 3.35, 0.42, 1.98, marble, F.Granite);
      m.box(0, y + 0.33, d / 2 + 1.68, w + 3.31, 0.2, 0.41, edge);
    }
    m.box(0, 12.9, d / 2 + 1.35, w + 3.65, 1.22, 0.25, edge, F.Slate);
    m.box(0, 13.54, d / 2 + 1.35, w + 3.87, 0.12, 0.35, cream);
  }
  m.frame(activity);
  // Curved, double-skinned canopy over the hall, leaving the flat strip
  // between it and the pool open for roof equipment.
  const left = -41.8,
    right = 8.24;
  const roof = (x: number, t: number, drop = 0): XYZ => [
    x,
    16.23 + 3.5 * (1 - t * t) - drop,
    14.3 * t - 1.44,
  ];
  for (const s of [-1, 1]) {
    for (let j = 0; j < 8; j++)
      m.column(-41 + j * 6.78, 14.24, 14.18 * s - 1.44, 0.38, 3.94, steel, F.Steel, "pole");
    m.box((left + right) / 2, 16.06, 14.3 * s - 1.44, right - left, 0.36, 0.39, brick, F.Steel);
  }
  for (let j = 0; j < 20; j++) {
    const a = (j - 10) / 10,
      b = a + 0.1;
    m.quad(roof(left, a), roof(left, b), roof(right, b), roof(right, a), cream);
    m.quad(
      roof(left, b, 0.166),
      roof(left, a, 0.166),
      roof(right, a, 0.166),
      roof(right, b, 0.166),
      ivory,
    );
    for (const x of [left, right]) m.beam(roof(x, a, 0.081), roof(x, b, 0.081), 0.268, edge);
    m.tier(1);
    for (let i = 0; i < 8; i++) {
      const x = -41 + i * 6.78;
      m.beam(roof(x, a, 0.211), roof(x, b, 0.211), 0.171, steel, F.Steel, "masonry");
    }
    m.tier(0);
  }
  // The back access gallery runs to a round white stair tower.
  m.column(-40.11, 8.29, -21.5, 11.62, 16.58, ivory, F.Granite, "drum");
  for (const y of [4.37, 8.14, 11.95, 15.57]) {
    m.column(-40.11, y, -21.5, 11.73, 0.417, pane, F.Glass, "drum");
    m.column(-40.11, y + 0.299, -21.5, 11.94, 0.21, marble, F.Steel, "annulus");
  }
  m.column(-40.11, 16.63, -21.5, 11.92, 0.23, ivory, F.Slate, "drum");
  m.column(-40.11, 16.81, -21.5, 12.12, 0.39, cream, F.Steel, "annulus");
  m.box(3.44, 12.1, -23.03, 78, 0.67, 7.72, concrete, F.Slate);
  m.box(3.44, 12.97, -26.71, 78, 1.13, 0.27, marble);
  m.box(3.44, 13.57, -26.71, 78.1, 0.1, 0.39, ivory);
  for (const x of [-35.43, 42.31]) m.box(x, 12.93, -23.14, 0.24, 1.05, 7.43, ivory);
  for (let j = -5; j <= 6; j++) {
    const x = j * hallBay;
    m.box(x, 5.92, -24.12, 0.78, 11.84, 0.83, marble, F.Granite);
    m.box(x, 11.54, -22.72, 0.82, 0.52, 8.09, ivory);
    m.box(x, 0.41, -24.12, 1.02, 0.82, 1.04, concrete, F.Granite);
  }
  m.box(11.56, 13.43, -0.63, 6.1, 2.05, 24.68, steel, F.Slate);
  for (const s of [-1, 1]) m.box(11.56 + s * 2.95, 14.36, -0.63, 0.23, 1.45, 24.75, ivory);
  m.tier(1);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 6; j++) {
      const x = 9.79 + i * 1.77,
        z = -9.38 + j * 3.47;
      m.box(x, 14.96, z, 1.28, 1.05, 2.93, marble, F.Steel);
      for (const s of [-1, 1]) {
        m.box(x + s * 0.64, 15.02, z, 0.046, 0.62, 2.55, zinc, F.Steel);
        m.column(x, 15.53, z + s * 0.72, 0.88, 0.123, steel, F.Steel, "pole");
      }
    }
  m.tier(0);
  m.box(30.8, 14.03, -0.95, 32, 3.26, 32.8, marble, F.Granite);
  m.box(30.8, 15.67, -0.95, 30.4, 0.1, 30.85, [0x82c4d5, 0x98ccf8], F.Slate);
  for (const s of [-1, 1]) {
    m.box(30.8 + s * 15.7, 16.93, -0.95, 0.33, 2.74, 32.87, edge);
    m.box(30.8, 16.93, -0.95 + s * 16.16, 31.78, 2.74, 0.36, edge);
    m.box(30.8 + s * 15.7, 18.31, -0.95, 0.45, 0.19, 32.87, cream);
    m.box(30.8, 18.31, -0.95 + s * 16.16, 31.87, 0.19, 0.44, cream);
  }
  m.box(11.42, 17.44, -17.41, 6.34, 10.09, 5.61, brick, F.Brick);
  m.box(11.42, 20.89, -17.41, 6.43, 1.4, 5.72, pane, F.Glass);
  m.box(11.42, 22.61, -17.41, 6.59, 0.27, 5.97, ivory);
  m.box(11.42, 22.75, -17.41, 6.13, 0.12, 5.37, zinc, F.Slate);
}

// Brick piers wrap the reveals. Doors sit behind the edge of each slab.
function rearRooms(m: Model) {
  const base = terrace.rows * terrace.rise;
  m.box(0, base / 2, (1.97 + rearWall) / 2, 69.3, base, rearWall - 1.97, marble, F.Granite);
  // Side entry under the end of the covered walk.
  const west = serviceRooms[0]!,
    side = west.x - west.width / 2,
    zDoor = (roomFace + rearWall - 0.22) / 2;
  m.box(side - 0.039, 1.264, zDoor, 0.102, 2.528, 1.42, facade, F.RecessedGlass);
  for (const z of [-0.71, 0, 0.71])
    m.box(side - 0.105, 1.29, zDoor + z, 0.139, 2.58, 0.07, zinc, F.Steel);
  for (const h of [0.08, 2.21, 2.56])
    m.box(side - 0.111, h, zDoor, 0.155, 0.086, 1.49, frames, F.Steel);
  m.box(side - 0.21, 0.026, zDoor, 0.491, 0.052, 1.62, marble, F.Granite);
  for (const z of [-0.14, 0.14])
    m.box(side - 0.137, 1.12, zDoor + z, 0.113, 0.51, 0.04, ivory, F.Steel);
  for (const { x, width } of serviceRooms) {
    const n = x === 0 ? 4 : 2,
      bay = width / n,
      depth = roomFace - rearWall;
    const middle = (rearWall + roomFace) * 0.5;
    m.box(
      x,
      (roomRoof - 0.272) * 0.5,
      middle - 0.13,
      width,
      roomRoof - 0.272,
      depth - 0.26,
      marble,
      F.Granite,
    );
    m.box(x, roomRoof - 0.136, middle, width + 0.42, 0.272, depth + 0.87, concrete, F.Granite);
    m.box(x, roomRoof - 0.202, roomFace + 0.449, width + 0.48, 0.145, 0.092, ivory);
    for (let j = 0; j < n; j++) {
      const mid = x - width * 0.5 + bay * (j + 0.5);
      const door = n === 4 ? j === 1 || j === 2 : j === (x < 0 ? 1 : 0);
      const bottom = door ? 0.044 : 0.38;
      const w = bay - 1.12,
        h = 2.58 - bottom;
      m.box(mid, bottom + h / 2, roomFace - 0.208, w, h, 0.093, facade, F.RecessedGlass);
      m.box(mid, 2.602, roomFace - 0.078, w, 0.058, 0.31, frames, F.Steel);
      for (const side of [-1, 1]) {
        m.box(
          mid + side * (w / 2 + 0.28),
          1.42,
          roomFace - 0.071,
          0.56,
          2.84,
          0.386,
          brick,
          F.Brick,
        );
        m.box(
          mid + side * (w / 2 - 0.036),
          1.31,
          roomFace - 0.104,
          0.072,
          2.58,
          0.135,
          frames,
          F.Steel,
        );
      }
      m.box(mid, 2.22, roomFace - 0.108, w, 0.088, 0.135, zinc, F.Steel);
      m.box(mid, 1.31, roomFace - 0.108, 0.082, 2.58, 0.135, zinc, F.Steel);
      if (!door) m.box(mid, 0.19, roomFace - 0.072, w, 0.38, 0.37, marble, F.Granite);
      m.tier(1);
      if (door) {
        m.box(mid, 0.042, roomFace + 0.075, w, 0.084, 0.58, marble, F.Granite);
        for (const sign of [-1, 1]) {
          m.box(mid + sign * 0.14, 1.12, roomFace - 0.009, 0.03, 0.56, 0.054, ivory, F.Steel);
          for (const h of [0.89, 1.35])
            m.box(mid + sign * 0.14, h, roomFace - 0.095, 0.035, 0.034, 0.161, ivory, F.Steel);
        }
      } else {
        m.box(mid, 1.27, roomFace - 0.084, w, 0.066, 0.141, zinc, F.Steel);
        m.box(mid, 0.397, roomFace + 0.017, w + 0.11, 0.059, 0.33, ivory);
      }
      m.tier(0);
    }
  }
}

// The two edges share each cross section even where the canopy turns.
// Close the soffit, fascia and both ends. The posts carry cross beams
// above head height and leave the middle open for cycles and pedestrians.
function coveredReturn(m: Model) {
  const y = passageRoof,
    soffit = y - 0.207;
  const p = (q: Point, h: number): XYZ => [q.x, h, q.z];
  for (const [i, q] of westPassage.entries()) {
    const next = westPassage[i + 1];
    for (const leg of q.legs) {
      m.column(leg.x, soffit / 2, leg.z, 0.159, soffit, ivory, F.Steel, "pole");
      m.tier(1);
      m.column(leg.x, 0.157, leg.z, 0.293, 0.314, concrete, F.Granite, "pole");
      m.column(leg.x, soffit - 0.126, leg.z, 0.239, 0.241, edge, F.Steel, "pole");
      m.tier(0);
    }
    if (q.legs.length)
      m.beam(p(q.far, soffit - 0.081), p(q.near, soffit - 0.081), 0.171, ivory, F.Steel, "masonry");
    if (!next) continue;
    const a = q.far,
      b = q.near,
      c = next.near,
      d = next.far;
    m.quad(p(a, y), p(b, y), p(c, y), p(d, y), i < 5 ? marble : zinc, F.Steel);
    m.quad(p(a, soffit), p(d, soffit), p(c, soffit), p(b, soffit), ivory);
    // The outer run shades turf. Paving starts as the walk rounds
    // the parapet and continues to the side door.
    if (i >= 7) {
      m.quad(p(a, 0.024), p(b, 0.024), p(c, 0.024), p(d, 0.024), concrete, F.Granite);
      m.quad(p(a, -0.03), p(d, -0.03), p(c, -0.03), p(b, -0.03), concrete, F.Granite);
    }
    const sides: [Point, Point][] = [
      [b, c],
      [d, a],
    ];
    if (!i) sides.push([a, b]);
    if (i === 7) m.quad(p(a, 0.024), p(a, -0.03), p(b, -0.03), p(b, 0.024), edge, F.Granite);
    if (i === westPassage.length - 2) sides.push([c, d]);
    for (const [start, end] of sides) {
      m.quad(p(start, y), p(start, soffit), p(end, soffit), p(end, y), edge, F.Steel);
      if (i >= 7)
        m.quad(p(start, 0.024), p(start, -0.03), p(end, -0.03), p(end, 0.024), edge, F.Granite);
      m.beam(p(start, y + 0.035), p(end, y + 0.035), 0.145, zinc, F.Steel, "masonry");
      m.tier(1);
      m.beam(p(start, soffit + 0.029), p(end, soffit + 0.029), 0.074, ivory, F.Steel, "masonry");
      m.tier(0);
    }
  }
}

// The terrace has four aisles. Their half-height steps and the shallow
// seating courses meet at a level cross-walk below the back gallery.
function grandstand(m: Model) {
  m.frame(stand);
  const { front, step, rise, rows, half } = terrace;
  const level = rise * rows,
    end = front + step * rows;
  const chalk: Paint = [0xfff8ea, 0xf0efee];
  const seat: Paint = [0xbcb2ae, 0xacaaa9];
  const fascia: Paint = [0x852e29, 0x9d2e24];
  const bays = [-half, ...aisles.flatMap((x) => [x - passage / 2, x + passage / 2]), half];
  for (let bay = 0; bay < bays.length - 1; bay++) {
    const a = bays[bay]!,
      b = bays[bay + 1]!,
      stairs = bay % 2 === 1,
      stride = stairs ? 1 : 2;
    // The white central section follows the rows so spectators can still
    // walk up it. Its outer edges meet the two inner aisle walls.
    const center = a < 0 && b > 0;
    for (let i = stride; i <= rows; i += stride) {
      const z = front + (i - stride / 2) * step,
        h = i * rise;
      m.box(
        (a + b) / 2,
        h / 2,
        z,
        b - a,
        h,
        step * stride,
        center ? chalk : stairs ? marble : seat,
        center ? F.Plaster : F.Granite,
      );
      m.tier(2);
      m.box(
        (a + b) / 2,
        h - 0.024,
        z - (step * stride) / 2 - 0.008,
        b - a,
        0.048,
        0.038,
        center ? chalk : stairs ? ivory : edge,
        F.Granite,
      );
      m.tier(0);
    }
  }
  m.box(0, level / 2, (end + 1.97) / 2, 2 * half, level, 1.97 - end, marble, F.Granite);
  for (const x of aisles) {
    for (const sign of [-1, 1]) {
      const at = x + (sign * passage) / 2;
      const high = sign === Math.sign(x);
      const bar: XYZ = [at, 0.97, front + 0.3],
        top: XYZ = [at, level + 0.92, end - 0.1];
      m.beam(bar, top, 0.064, steel);
      for (let j = 0; j < 5; j++) {
        const t = j * 0.25;
        m.column(
          at,
          bar[1] + t * (top[1] - bar[1]) - 0.46,
          bar[2] + t * (top[2] - bar[2]),
          0.052,
          0.92,
          steel,
          F.Steel,
          "pole",
        );
      }
      if (Math.abs(x) < 9 && !high) {
        for (let r = 2; r <= rows; r += 2) {
          m.box(
            at,
            0.169 * r + 0.098,
            front + (r - 1) * step,
            0.17,
            0.25,
            2 * step,
            ivory,
            F.Granite,
          );
        }
      }
      if (high) {
        m.box(at, 1.66, end - 0.55, 0.27, 3.32, 1.28, edge);
        m.box(at, 2.4, end - 0.51, 0.305, 1.85, 1.23, ivory);
      }
    }
  }
  rearRooms(m);
  coveredReturn(m);
  // Eleven columns carry the common roof. Their feet rest on the rear
  // retaining wall, including where a gap separates two service rooms.
  for (let i = -5; i <= 5; i++) {
    const x = i * 6.3;
    m.box(x, level + 0.49, 2.09, 6.29, 1.01, 0.25, Math.abs(i) < 2 ? chalk : marble);
    m.box(x, level + 1.01, 2.09, 6.31, 0.08, 0.38, edge);
    m.box(x, 5.11, 2.627, 1.35, 4.91, 1.012, marble, F.Granite);
    m.box(x, 7.49, 2.96, 1.49, 0.46, 4.28, ivory);
    if (i !== 0 && Math.abs(i) < 5)
      m.box(x + Math.sign(x) * 3.15, 5.33, 2.99, 6.3, 0.25, 0.61, concrete);
  }
  m.box(0, 4.6, 3.67, 12.43, 3.82, 3.31, brick, F.Brick);
  m.box(0, 4.86, 1.946, 12.32, 2.699, 0.18, pane, F.RecessedGlass);
  m.box(0, 6.594, 3.68, 12.71, 0.24, 3.9, ivory);
  for (const sign of [-1, 1]) {
    m.box(sign * 4.094, 4.58, 5.37, 2.51, 3.31, 0.171, facade, F.Glass);
    m.box(sign * 4.094, 4.58, 5.48, 0.087, 3.31, 0.095, zinc, F.Steel);
  }
  for (const x of [-6.22, -2.2, 2.2, 6.22]) m.box(x, 4.74, 1.97, 0.44, 4.11, 0.41, marble);
  m.box(0, 3.25, 1.86, 13.84, 1.14, 0.33, chalk);
  for (const side of [-1, 1]) {
    m.box(half * side, level * 0.5, front + 0.5 * (step * rows), 0.19, level, step * rows, marble);
    m.box(half * side, level + 0.39, 0.88, 0.25, 0.8, 2.63, marble);
    const blue: Paint = [0x26588b, 0x374456];
    m.box(side * 7.52, 0.442, front - 0.24, 0.47, 0.884, 0.47, blue, F.Steel);
    m.box(side * 7.52, 0.948, front - 0.24, 0.49, 0.174, 0.481, frames, F.Steel);
    m.box(side * 7.52, 1.066, front - 0.24, 0.56, 0.119, 0.55, blue, F.Steel);
    m.box(side * 7.52, 0.847, front - 0.24, 0.512, 0.042, 0.52, zinc, F.Steel);
  }
  // The leading eave projects beyond the first riser. A folded sheet
  // with soffit and end closures runs back from the red ridge.
  const roof = (u: number, k: number, drop = 0): XYZ => {
    const arch = u * u,
      x = u * 35.32;
    if (k === 0) return [x, 6.52 + 1.38 * arch - drop, -9.42 + 2.64 * arch];
    if (k === 1) return [x, 10.37 + 0.09 * arch - drop, -2.23 + 0.81 * arch];
    return [x, 8.12 + 1.49 * arch - drop, 6.35 - 5.66 * arch];
  };
  const count = 42;
  for (let i = -count; i < count; i++) {
    const u = i / count,
      v = (i + 1) / count;
    for (const k of [0, 1]) {
      const a = roof(u, k),
        b = roof(u, k + 1),
        c = roof(v, k + 1),
        d = roof(v, k);
      const e = roof(u, k, 0.172),
        f = roof(u, k + 1, 0.172),
        g = roof(v, k + 1, 0.172),
        h = roof(v, k, 0.172);
      m.quad(a, b, c, d, chalk, F.Steel);
      m.quad(h, g, f, e, ivory, F.Steel);
      if (k === 0) m.quad(a, d, h, e, fascia, F.Steel);
      if (k === 1) m.quad(c, b, f, g, fascia, F.Steel);
      if (i === -count) m.quad(a, e, f, b, fascia, F.Steel);
      if (i === count - 1) m.quad(d, c, g, h, fascia, F.Steel);
      m.beam(a, d, k ? 0.269 : 0.23, fascia, F.Steel, "masonry");
      if (k === 1) m.beam(b, c, 0.186, fascia, F.Steel, "masonry");
      m.tier(1);
      m.beam(a, b, i % 7 === 0 ? 0.116 : 0.066, i % 7 === 0 ? fascia : edge, F.Steel, "masonry");
      if (i % 7 === 0) m.beam(e, f, 0.168, steel, F.Steel, "masonry");
      m.tier(0);
    }
  }
  for (let i = -5; i <= 5; i++) {
    const x = i * 6.3,
      u = x / 35.32;
    const joint: XYZ = [x, 7.48, 4.27];
    const nose = roof(u, 0, 0.129),
      ridge = roof(u, 1, 0.13);
    const knee: XYZ = [x, 6.277 + 0.98 * u * u, -2.56];
    m.beam(joint, knee, 0.247, steel, F.Steel, "masonry");
    m.beam(knee, nose, 0.182, steel, F.Steel, "masonry");
    m.beam(knee, ridge, 0.133, fascia);
    m.beam(joint, ridge, 0.229, cream);
    m.beam(joint, roof(u, 2, 0.125), 0.216, edge);
    if (Math.abs(i) >= 4) m.beam([x, 5.38, 3.01], knee, 0.19, cream);
  }
}

// A pair of court lamps and a three-tier, fan-shaped array at each
// stadium corner. The pivot and the two cheek plates grip each luminaire.
function floodlights(m: Model, f: Pose, x: number, z: number, h: number) {
  const tall = h > 14,
    shaft = tall ? 0.27 : 0.19;
  const lamp = offset(f, x, z, Math.atan2(-x, -z));
  m.frame(lamp);
  m.column(0, h / 2, 0, shaft, h, edge, F.Steel, "trunk");
  m.column(0, 0.23, 0, shaft + 0.143, 0.46, concrete, F.Steel, "pole");
  const rows = tall ? [3, 4, 5] : [2];
  for (const [i, n] of rows.entries()) {
    const y = h + (tall ? i * 0.86 - 1.17 : 0);
    m.box(0, y, 0, n * 0.795, 0.102, 0.126, steel, F.Steel);
    for (const sign of [-1, 1])
      if (i > 0) {
        m.beam(
          [sign * (n - 2) * 0.39, y - 0.86, 0],
          [sign * (n - 1) * 0.39, y, 0],
          0.083,
          steel,
          F.Steel,
          "masonry",
        );
      }
    for (let j = 0; j < n; j++) {
      const u = j - (n - 1) / 2;
      m.frame(offset(lamp, u * 0.787, 0.078, u * 0.23));
      const tilt = tall ? 0.74 - i * 0.22 : 0.65;
      m.box(0, y + 0.095, 0, 0.097, 0.25, 0.118, steel, F.Steel);
      m.box(0, y + 0.256, 0, 0.58, 0.457, 0.291, frames, F.Steel, 0, tilt);
      m.box(
        0,
        y + 0.256 - 0.162 * Math.sin(tilt),
        0.162 * Math.cos(tilt),
        0.493,
        0.374,
        0.05,
        [0xdbdfdc, 0xa1a4a8],
        F.Light,
        0,
        tilt,
      );
      m.tier(2);
      for (const sign of [-1, 1]) {
        m.box(sign * 0.296, y + 0.14, 0, 0.031, 0.32, 0.107, zinc, F.Steel);
        m.box(
          sign * 0.154,
          y + 0.256 - 0.186 * Math.sin(tilt),
          0.186 * Math.cos(tilt),
          0.012,
          0.39,
          0.018,
          zinc,
          F.Steel,
          0,
          tilt,
        );
      }
      m.frame(lamp);
    }
  }
  m.frame(f);
}

function goals(m: Model) {
  m.frame(track);
  for (const s of [-1, 1]) {
    const x = pitch.half * s;
    const { post } = pitch;
    m.box(x, 2.5, 0, 0.12, 0.12, 2 * post + 0.12, cream, F.Steel);
    // Net narrows towards the crossbar. Keep a continuous head-height and
    // back-stop in the same coordinates as the collision surfaces.
    for (const sign of [-1, 1]) {
      const z = sign * post;
      m.column(x, 1.22, z, 0.12, 2.44, cream, F.Steel, "pole");
      m.beam([x, 2.45, z], [x + s * 0.68, 2.45, z], 0.063, cream);
      m.beam([x + s * 0.68, 2.45, z], [x + s * 1.82, 0.05, z], 0.059, cream);
      m.beam([x, 0.05, z], [x + s * 1.82, 0.05, z], 0.058, cream);
    }
    m.box(x + s * 1.82, 0.05, 0, 0.055, 0.067, 2 * post, cream, F.Steel);
    m.tier(2);
    for (let i = 1; i <= 14; i++) {
      const t = i / 14,
        y = 0.05 + 2.4 * t,
        d = 1.82 - 1.14 * t;
      m.box(x + d * s, y, 0, 0.014, 0.014, 2 * post, ivory, F.Wood);
      for (const sign of [-1, 1])
        m.box(x + (d * s) / 2, y, sign * post, d, 0.014, 0.014, ivory, F.Wood);
    }
    for (let j = 1; j < 44; j++) {
      const z = (j / 22 - 1) * post;
      m.beam([x + s * 1.82, 0.05, z], [x + s * 0.68, 2.45, z], 0.015, ivory, F.Wood, "masonry");
      m.box(x + s * 0.34, 2.45, z, 0.68, 0.014, 0.014, ivory, F.Wood);
    }
    m.tier(0);
  }
  for (const sign of [-1, 1])
    for (const sx of [-1, 1]) floodlights(m, track, 55 * sx, sign * 42, 18.1);
}

// The boards in panorama 150 have a painted frame and a pair of
// diagonal braces behind a dark pane. The key and the steel use the
// same baseline datum as the collision envelope.
function basketball(m: Model, f: Pose, x: number, side: number, d: number) {
  const { board, post, rim, height: h } = basket;
  const rail: Paint = [0xbbb8ab, 0xdde1e3],
    paint: Paint = [0xbf3028, 0x8e3132];
  const base = offset(f, x, side * (d - board), side > 0 ? Math.PI : 0);
  m.frame(base);
  const arm = board - post,
    r = rim - board;
  m.column(0, 1.713, -arm, 0.207, 3.426, cream, F.Steel, "pole");
  m.box(0, 3.414, -arm / 2, 0.155, 0.156, arm, rail, F.Steel);
  m.beam([0, 2.67, -arm], [0, 3.41, -arm + 0.86], 0.088, cream, F.Steel, "masonry");
  m.box(0, 3.43, 0, 1.78, 1.03, 0.05, [0x404750, 0x66757c], F.Glass);
  for (const sign of [-1, 1]) {
    m.box(0.889 * sign, 3.43, 0, 0.056, 1.12, 0.09, paint, F.Steel);
    m.box(0, 3.43 + 0.533 * sign, 0, 1.79, 0.055, 0.09, paint, F.Steel);
    // Show the bonded white rails on the face of the reflective panel.
    m.beam(
      [0.85 * sign, 2.93, 0.029],
      [-0.85 * sign, 3.93, 0.029],
      0.024,
      rail,
      F.Steel,
      "masonry",
    );
    m.box(0.054 * sign, 3.43, 0.031, 0.027, 1.035, 0.024, rail, F.Steel);
    m.box(0.29 * sign, 3.262, 0.051, 0.046, 0.454, 0.032, paint, F.Steel);
    m.box(0, 3.262 + 0.201 * sign, 0.051, 0.58, 0.05, 0.032, paint, F.Steel);
    m.beam(
      [0.85 * sign, 2.93, -0.054],
      [-0.85 * sign, 3.93, -0.054],
      0.029,
      rail,
      F.Steel,
      "masonry",
    );
  }
  m.box(0, h - 0.04, 0.113, 0.17, 0.11, 0.189, paint, F.Steel);
  m.place("annulus", 0, h, r, 0.516, 0.032, 0.516, paint, F.Steel);
  m.tier(2);
  // A basket of crossed cords hangs freely below the ring.
  const node = (j: number, k: number): XYZ => {
    const a = (j * Math.PI) / 6,
      span = k === 0 ? 0.234 : k === 1 ? 0.15 : 0.137;
    return [span * Math.sin(a), h - 0.201 * k, r + span * Math.cos(a)];
  };
  for (let j = 0; j < 12; j++)
    for (const sign of [-1, 1]) {
      m.beam(node(j, 0), node(j + sign, 1), 0.008, ivory, F.Wood, "masonry");
      m.beam(node(j + sign, 1), node(j + sign * 1.5, 2), 0.008, ivory, F.Wood, "masonry");
    }
  m.frame(f);
}

function courtside(m: Model) {
  for (const f of courts) {
    const w = f.width / 2,
      d = f.depth / 2;
    m.frame(f);
    for (const x of f.centers) {
      if (f.basketball) {
        for (const side of [-1, 1]) basketball(m, f, x, side, d);
      } else {
        const width = f.spacing * 0.69;
        for (const side of [-1, 1])
          m.column(x + (side * width) / 2, 0.53, 0, 0.076, 1.06, zinc, F.Steel, "pole");
        // Low centre strap pulls the white headband down between the posts.
        for (const sign of [-1, 1]) {
          m.beam([x, 0.92, 0], [x + sign * width * 0.5, 1.05, 0], 0.064, ivory, F.Wood, "masonry");
          for (let j = 0; j < 8; j++)
            m.beam(
              [x, 0.075 + j * 0.11, 0],
              [x + sign * width * 0.5, 0.075 + j * 0.13, 0],
              0.018,
              lattice,
              F.Wood,
              "masonry",
            );
        }
        m.box(x, 0.46, 0, 0.058, 0.914, 0.046, ivory);
        m.tier(2);
        for (let j = 0; j < 72; j++) {
          const h = 0.923 + Math.abs(j / 71 - 0.5) * 0.25;
          m.box(x + (j / 71 - 0.5) * width, h / 2, 0, 0.014, h, 0.014, lattice);
        }
        m.tier(0);
      }
    }
    // Welded wire panels on either side of two opposing central gates.
    const n = Math.ceil(f.width / 3.65);
    for (const s of [-1, 1]) {
      for (let j = 0; j <= n; j++)
        m.column((j * f.width) / n - w, 2, s * d, 0.097, 4, lattice, F.Steel, "pole");
      m.box(0, 4, s * d, f.width, 0.084, 0.085, lattice, F.Steel);
      m.box(0, 0.107, s * d, f.width, 0.072, 0.069, lattice, F.Steel);
      m.tier(2);
      m.box(0, 2.05, s * d, f.width, 3.88, 0.009, lattice, F.Wire);
      m.tier(0);
      for (const end of [-1, 1]) {
        const side = end * (d + 1.36) * 0.5;
        for (let j = 0; j < 3; j++)
          m.column(
            s * w,
            2,
            end * (1.36 + ((d - 1.36) * j) / 3),
            0.094,
            4,
            lattice,
            F.Steel,
            "pole",
          );
        m.box(s * w, 4, side, 0.085, 0.084, d - 1.36, lattice, F.Steel);
        m.box(s * w, 0.107, side, 0.069, 0.072, d - 1.36, lattice, F.Steel);
        m.tier(2);
        m.box(s * w, 2.05, side, d - 1.36, 3.88, 0.009, lattice, F.Wire, Math.PI / 2);
        m.tier(0);
        floodlights(m, f, (w - 2) * s, (d - 0.08) * end, 9.22);
      }
    }
  }
}
function gatehouse(m: Model) {
  m.frame(offset(sideGate, 0, 3.5));
  m.place("kerb", 0, 0.14, 0, 12.06, 0.28, 7.12, marble, F.Granite);
  m.box(0, 1.92, 0, 8.55, 3.57, 5.16, ivory);
  for (const sign of [-1, 1]) {
    for (const x of [-2.93, 2.24]) {
      m.box(x, 1.79, 2.63 * sign, 1.79, 1.98, 0.18, pane, F.Glass);
      m.box(x, 1.79, 2.74 * sign, 0.062, 2.13, 0.13, frames, F.Steel);
      m.box(x, 0.73, 2.68 * sign, 1.95, 0.13, 0.34, marble);
    }
    m.box(-0.33, 1.53, 2.65 * sign, 1.57, 2.52, 0.27, pane, F.Glass);
    m.box(4.31 * sign, 2.02, 0, 0.14, 1.38, 2.71, pane, F.Glass);
    m.box(0, 4.12, sign * 1.53, 9.72, 0.25, 3.47, [0xc3532a, 0xbf5133], F.Tile, 0, sign * 0.32);
    m.place("bollard", 0, 0.72, 2.85 * sign, 0.34, 1.44, 0.34, frames, F.Steel);
  }
  m.box(0, 4.65, 0, 9.82, 0.2, 0.27, ivory, F.Granite);
}
function fitnessPark(m: Model) {
  gatehouse(m);
  m.frame(fitness);
  for (const side of [-1, 1]) {
    for (let j = -2; j <= 2; j++) {
      m.column(4.3 * side, 1.32, j * 1.61, 0.136, 2.64, [0x426677, 0x5a6989], F.Steel, "pole");
      if (j < 2) m.box(4.3 * side, 2.54, (j + 0.5) * 1.61, 0.09, 0.09, 1.62, zinc, F.Steel);
    }
    for (const x of [-1.5, 1.5]) m.column(x, 0.58, side * 1.25, 0.117, 1.16, edge, F.Steel, "pole");
    m.box(0, 1.18, side * 1.25, 3.75, 0.12, 0.12, edge, F.Steel);
  }
  m.frame(sportsLane);
  for (let i = 0; i < 47; i++) {
    const z = -31 + i * 3.22;
    m.column(15.56, 1.03, z, 0.15, 2.06, ivory, F.Steel, "pole");
    if (i === 46 || i === 18 || i === 39) continue;
    for (const y of [0.17, 1.89]) m.box(15.56, y, z + 1.61, 0.091, 0.12, 3.23, ivory, F.Steel);
  }
}
export function sports(m: Model) {
  m.site();
  fitnessPark(m);
  m.site("activity");
  recreation(m);
  m.site("field");
  grandstand(m);
  goals(m);
  m.site("courts");
  courtside(m);
}
