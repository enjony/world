import { entranceCourt, porch, stairGable } from "./residence-fronts";
import {
  Model,
  Finish as F,
  wall,
  marble,
  pane,
  ivory,
  edge,
  concrete,
  red,
  zinc,
  cavity,
  brick,
  frames,
  type Paint,
} from "./kit";
import { hostels, towers, lingyunRoof, hostelPlan, d6, ly3 } from "./districts";
import {
  offset,
  d6Apron,
  d6Dining,
  ly3Dining,
  doorStation,
  type Canteen,
  d6Inner,
  d6Columns,
  d6Entrance,
  lySteps,
  lyStair,
  lyBow,
  lyLanding,
  lyBeds,
  type Pose,
  type XYZ,
} from "./survey";
import { roofBand } from "./academic";
const right = Math.PI / 2;
const porcelain: Paint = [0xe1e0d9, 0xc9c9d2],
  terra: Paint = [0xb7583c, 0xb4563b],
  glass: Paint = [0x26363d, 0x334454];
const shadow: Paint = [0x59514e, 0x40393c];

// One continuous pavilion roof. The four diagonal hips meet at the
// survey mark. Each facet runs out over the open steelwork of one wing.
function pavilion(m: Model, t: (typeof towers)[number]) {
  const { ridge } = t,
    { half: h, reach, shoulder, slope } = lingyunRoof(t);
  const clay: Paint = [0xbf4d28, 0xcf6046],
    steel: Paint = [0xaa3730, 0x8d2b26];
  const high = slope(h),
    low = slope(reach);
  const peak: XYZ = [0, ridge, 0],
    a: XYZ = [-h, high, h],
    b: XYZ = [-h, low, reach],
    c: XYZ = [h, low, reach],
    d: XYZ = [h, high, h];
  const under = ([x, y, z]: XYZ): XYZ => [x, y - 0.18, z];
  m.face(peak, a, d, clay, F.Tile);
  m.quad(a, b, c, d, clay, F.Tile);
  m.face(under(peak), under(d), under(a), red, F.Wood);
  m.quad(under(a), under(d), under(c), under(b), red, F.Wood);
  m.quad(a, under(a), under(b), b, clay, F.Tile);
  m.quad(c, under(c), under(d), d, clay, F.Tile);
  m.quad(c, b, under(b), under(c), red, F.Wood);
  m.beam(peak, d, 0.24, clay, F.Tile);
  m.tier(1);
  for (let i = -11; i <= 11; i++) {
    const x = (i * h) / 12,
      z = Math.abs(x);
    m.beam(
      [x, slope(z) + 0.025, z],
      [x, low + 0.025, reach],
      0.085,
      [0xd86540, 0xdf7257],
      F.Tile,
      "masonry",
    );
  }
  m.tier(0);
  m.box(0, low - 0.26, reach - 0.09, 2 * h + 0.1, 0.24, 0.23, red, F.Wood);
  // The steel posts bear on the lift room and carry the projecting eaves.
  m.box(0, shoulder, 7.21, 2 * h - 0.18, 0.35, 5.31, edge);
  const far = reach - 0.96;
  m.box(0, shoulder + 0.15, far, 2 * h - 0.4, 0.25, 0.27, steel, F.Steel);
  for (let i = -2; i <= 2; i++) {
    const y = slope(far) - 0.22;
    m.box((i * (h - 0.36)) / 2, (shoulder + y) / 2, far, 0.19, y - shoulder, 0.19, steel, F.Steel);
  }
  for (const s of [-1, 1]) {
    const x = s * (h - 0.36);
    m.beam([x, high - 0.32, h], [x, low - 0.31, reach], 0.26, steel, F.Steel, "masonry");
    for (let i = 0; i < 3; i++) {
      const z = h + ((reach - h) * i) / 3;
      const top = slope(z) - 0.3;
      m.box(x, (shoulder + top) / 2, z, 0.29, top - shoulder, 0.29, steel, F.Steel);
      const y = shoulder + 0.34 + 0.96 * i;
      const end = Math.min(reach - 0.18, (reach * (ridge - y - 0.22)) / (ridge - low));
      m.box(x, y, (end + h) / 2, 0.21, 0.23, end - h, steel, F.Steel);
    }
  }
  // A pitched white vent rises through each slope just below the apex.
  const z = 2.71,
    y = slope(z) + 0.28;
  m.box(0, y - 0.43, z, 1.14, 1.18, 0.97, cavity, F.Steel);
  m.tier(1);
  for (const s of [-1, 1])
    m.box(0.32 * s, y + 0.31, z, 0.81, 0.14, 1.17, ivory, F.Steel, 0, 0, -s * 0.54);
  m.tier(0);
}

// The stair window rises into an arched reveal at the centre of the
// terrace. The intrados and the rear glazing are separate surfaces.
function stairHead(m: Model, top: number, length: number, r: number, stucco: Paint) {
  const z = length + 0.51,
    spring = top + 0.24,
    cap = top + 2.44;
  m.box(0, top + 1.19, length - 2.56, 2 * r + 2.96, 2.42, 5.11, stucco);
  m.box(0, top + 1.21, length + 0.046, 2 * r + 0.06, 2.46, 0.11, pane, F.RecessedGlass);
  for (const s of [-1, 1]) {
    m.box(s * (r + 0.74), top + 1.2, length + 0.23, 1.48, 2.47, 0.56, stucco);
    m.box(s * (r + 0.74), top + 0.87, z + 0.023, 0.55, 0.48, 0.07, glass, F.Glass);
  }
  const arc = (i: number): XYZ => [
    r * Math.cos((i * Math.PI) / 16),
    spring + r * Math.sin((i * Math.PI) / 16),
    z,
  ];
  for (let i = 0; i < 16; i++) {
    const a = arc(i),
      b = arc(i + 1);
    m.quad(b, a, [a[0], cap, z], [b[0], cap, z], stucco);
    m.quad(a, b, [b[0], b[1], length], [a[0], a[1], length], edge);
  }
  m.box(0, top + r * 0.5 + 0.09, length + 0.33, 0.2, r + 0.33, 0.42, ivory);
  m.box(0, cap, length - 2.31, r * 2 + 3.22, 0.24, 5.94, ivory);
}

// The sill and the folded steel guard are repeated as a single fitting.
// Ends are let into the adjacent jambs. Keep the glazing clear behind it.
function balcony(width: number) {
  const m = new Model(),
    h = width / 2 + 0.012;
  function rail(y: number, t: number, z: number, back: number, color: Paint, finish: F) {
    m.quad([-h, y, z], [h, y, z], [h, y + t, z], [-h, y + t, z], color, finish);
    m.quad([-h, y + t, z], [h, y + t, z], [h, y + t, back], [-h, y + t, back], color, finish);
    m.quad([-h, y, back], [h, y, back], [h, y, z], [-h, y, z], color, finish);
    if (back > 0)
      m.quad([-h, y, back], [-h, y + t, back], [h, y + t, back], [h, y, back], color, finish);
  }
  rail(0.09, 0.35, 0.23, -0.025, ivory, F.Plaster);
  rail(2.39, 0.082, 0.046, -0.024, frames, F.Steel);
  for (const y of [0.66, 0.98]) rail(y, 0.058, 0.255, 0.191, frames, F.Steel);
  for (const x of [-h * 0.51, h * 0.51]) {
    m.quad(
      [x - 0.022, 0.43, 0.23],
      [x + 0.022, 0.43, 0.23],
      [x + 0.022, 1.01, 0.23],
      [x - 0.022, 1.01, 0.23],
      frames,
      F.Steel,
    );
  }
  return m.panelPart("lingyun-" + width);
}
const stairGuard = balcony(1.25),
  roomGuard = balcony(1.51);

// A small square service light and its cantilevered concrete brow.
function ventHood() {
  const m = new Model(),
    w = 0.47,
    h = 0.111,
    d = 0.296;
  m.quad(
    [-0.324, -0.72, 0.012],
    [0.324, -0.72, 0.012],
    [0.324, -0.055, 0.012],
    [-0.324, -0.055, 0.012],
    pane,
    F.Glass,
  );
  m.quad([-w, 0, d], [w, 0, d], [w, h, d], [-w, h, d], ivory);
  m.quad([-w, h, d], [w, h, d], [w, h, 0], [-w, h, 0], ivory);
  m.quad([-w, 0, 0], [w, 0, 0], [w, 0, d], [-w, 0, d], ivory);
  m.quad([w, 0, d], [w, 0, 0], [w, h, 0], [w, h, d], ivory);
  m.quad([-w, 0, 0], [-w, 0, d], [-w, h, d], [-w, h, 0], ivory);
  return m.panelPart("lingyun-vent");
}
const serviceLight = ventHood();

// Each wing has a pair of central stair windows flanked by room bays.
// The pale, mostly blank side return carries the small service vents.
function lingyun(m: Model, tower: (typeof towers)[number]) {
  const { base, brickLevels, length, width: w, ridge } = tower;
  const floor = 3.51,
    brickHeight = floor * brickLevels;
  const rear = ridge > 72,
    sheltered = tower.id === "LY6" || tower.id === "LY8";
  const stucco: Paint = [0xe9e7df, sheltered ? 0x94939e : rear ? 0xbdbdc6 : 0xd4d4df];
  const facing: Paint = [0xb85a3d, sheltered ? 0x7d2d1c : rear ? 0xb45b43 : 0xe67450];
  const frame: Paint = [0xd6d4cf, rear ? 0x9394a0 : 0xb3b5bf];
  const roof = lingyunRoof(tower),
    { shoulder } = roof;
  const span = w / 2,
    bay = roof.bay,
    side = span + 2.94;
  const outer = 0.11 + bay + 1.66,
    step = 1.51;
  const court = entranceCourt(tower.id);
  m.frame(base);
  const galleryTop = roof.broad ? roof.top(0) : shoulder;
  m.place("lantern", 0, (galleryTop + 4.55) / 2, 0, 17.3, galleryTop - 4.55, 17.3, cavity);
  if (roof.broad)
    m.place(
      "lantern",
      0,
      (shoulder + galleryTop) / 2,
      0,
      17.3,
      shoulder - galleryTop,
      17.3,
      stucco,
    );
  m.column(0, 5.11, 0, 28.5, 0.88, [0xe7dfd1, 0x63616a], F.Granite, "drum");
  m.column(0, 5.58, 0, 28.72, 0.12, marble, F.Granite, "drum");
  for (let i = 0; i < 4; i++) {
    const wing = offset(base, 0, 0, i * right),
      top = roof.top(i);
    if (i === court) porch(m, wing, w, length, roof.top(1), tower.id);
    m.frame(wing);
    // End each finish at the slab. A full-height plaster wall behind the
    // brick would bleed through the lower storeys when seen across the lake.
    const upperY = (top + brickHeight) / 2,
      upperHeight = top - brickHeight;
    m.box(0, upperY, length / 2, w, upperHeight, length, stucco);
    m.box(0, brickHeight / 2, length / 2, w + 0.05, brickHeight, length + 0.05, facing, F.Brick);
    m.box(0, floor / 2, length + 0.24, w + 0.08, floor, 0.55, facing, F.Brick);
    m.column(9.25, 2.36, 9.25, 0.49, 4.72, ivory, F.Granite, "pole");
    // Deep jambs cast the shadows between the balcony and the window.
    function pier(x: number, z: number, width: number, depth: number) {
      m.box(x, upperY, z, width, upperHeight, depth, stucco);
      m.box(
        x,
        (brickHeight + floor) / 2,
        z,
        width + 0.015,
        brickHeight - floor,
        depth + 0.015,
        facing,
        F.Brick,
      );
    }
    // The longer cross wings of LY1 have three rooms under the truss
    // and a fourth bay on the set-back terrace beside the number.
    const tall = roof.broad && i % 2 === 1;
    const rooms = tall ? [9.36, 11.65, 13.86, 19.65] : [side + step, side + 3 * step];
    const vents = tall ? [15.96] : [side, side + 2 * step, length - 0.53];
    const mid = (top + floor) / 2,
      h = top - floor;
    m.box(0, mid, length + 0.25, 0.22, h, 0.55, ivory);
    for (const s of [-1, 1]) {
      pier(s * (outer - 0.83), length + 0.23, 1.66, 0.56);
      pier((s * (span + outer + bay)) / 2, length + 0.22, span - outer - bay, 0.58);
      for (const left of [0.11, outer])
        m.box(s * (left + bay / 2), mid, length + 0.048, bay + 0.04, h, 0.097, glass, F.Glass);
      const x = s * (span + 0.15);
      let end = tall ? 8.06 : side - step / 2;
      for (const z of rooms) {
        const start = z - step / 2;
        pier(x, (end + start) / 2, 0.4, start - end);
        m.box(s * (span + 0.046), mid, z, 0.11, h, step + 0.02, pane, F.Glass);
        end = z + step / 2;
      }
      pier(x, (length + 0.48 + end) / 2, 0.4, length + 0.48 - end);
    }
    const levels = brickLevels + Math.round((top - brickHeight) / 3.8);
    const level = (j: number) =>
      j <= brickLevels
        ? j * floor
        : brickHeight + ((j - brickLevels) * (top - brickHeight)) / (levels - brickLevels);
    for (let j = 1; j < levels; j++) {
      const y = level(j),
        next = level(j + 1),
        brow = next - 0.56;
      const band = j <= brickLevels ? ivory : frame;
      m.tier(1);
      m.box(0, y, (length + span + 0.72) / 2, w + 0.93, 0.216, length - span + 0.72, band);
      // Short galleries span the diagonal join above the circular porch.
      if (j > 1) {
        const centre = span + 1.54;
        m.box(centre, y, centre, 5.2, 0.21, 2.32, frame, F.Plaster, right / 2);
        m.box(centre + 0.64, y + 0.46, centre + 0.64, 5.3, 0.91, 0.2, stucco, F.Plaster, right / 2);
      }
      for (const s of [-1, 1]) {
        m.frame(offset(wing, s * (outer - 0.83), length + 0.51));
        m.tier(1);
        m.instance(serviceLight, undefined, F.Plaster, brow);
        for (const z of vents) {
          m.frame(offset(wing, s * (span + 0.35), z, s * right));
          m.tier(1);
          m.instance(serviceLight, undefined, F.Plaster, brow);
        }
        for (const left of [0.11, outer]) {
          m.frame(offset(wing, s * (left + bay / 2), length + 0.097));
          m.tier(2);
          m.instance(roof.broad ? roomGuard : stairGuard, undefined, F.Plaster, y);
        }
        for (const z of rooms) {
          m.frame(offset(wing, s * (span + 0.101), z, s * right));
          m.tier(2);
          m.instance(roomGuard, undefined, F.Plaster, y);
        }
        m.frame(wing);
        m.tier(1);
      }
    }
    m.tier(0);
    m.box(0, top + 0.04, (length + 0.44) / 2, w + 0.8, 0.27, length + 0.44, ivory);
    m.box(0, top + 0.198, length - 3.71, w + 0.12, 0.084, 7.82, zinc, F.Slate);
    for (const s of [-1, 1]) {
      m.box(s * (span + 0.21), top + 0.76, length - 3.59, 0.27, 1.29, 8.21, stucco);
      m.box(s * (span - 1.23), top + 0.76, length + 0.34, 2.88, 1.27, 0.24, stucco);
    }
    stairHead(m, top, length, 0.11 + bay, stucco);
    const depth = 9.48,
      baseY = top - 0.16;
    m.box(0, (shoulder + baseY) / 2, depth / 2, w + 0.4, shoulder - baseY, depth, stucco);
    if (tall) {
      const upper = shoulder - 1.12,
        rise = upper - top;
      m.box(0, (top + upper) / 2, 12.8, w + 0.64, rise, 8.16, stucco);
      for (const s of [-1, 1]) {
        for (const z of rooms.slice(0, 3))
          m.box(s * (span + 0.35), (top + upper) / 2, z, 0.13, rise, 1.47, pane, F.Glass);
        for (let j = 1; j <= 3; j++) {
          const y = top + (rise * j) / 3;
          if (s > 0) m.box(0, y, 12.83, w + 0.96, 0.21, 8.43, ivory);
          m.box(s * (span + 0.38), y - 1.19, 15.96, 0.11, 0.63, 0.62, glass, F.Glass);
        }
      }
    }
    if (roof.upperRooms && i % 2 === 1) {
      // On the cross wings the paired room bays rise two floors above
      // the terrace. Stop at the last jamb, leaving the outer deck open.
      const { front, rise } = roof.upperRooms;
      const half = rise / 2,
        back = side - step / 2,
        last = side + 3.5 * step;
      m.box(0, top + half, (depth + front) / 2, w, rise, front - depth, stucco);
      for (const s of [-1, 1]) {
        for (const z of rooms)
          m.box(s * (span + 0.046), top + half, z, 0.11, rise, step + 0.02, pane, F.Glass);
        for (const z of [side, side + 2 * step])
          m.box(s * (span + 0.15), top + half, z, 0.4, rise, step, stucco);
        m.box(s * (span + 0.15), top + half, (last + front) / 2, 0.4, rise, front - last, stucco);
      }
      for (const y of [top + half, top + rise]) {
        m.box(0, y, (back + front) / 2, w + 0.93, 0.216, front - back, frame);
        for (const s of [-1, 1]) {
          for (const z of [side, side + 2 * step]) {
            m.frame(offset(wing, s * (span + 0.35), z, s * right));
            m.tier(1);
            m.instance(serviceLight, undefined, F.Plaster, y - 0.56);
          }
          for (const z of rooms) {
            m.frame(offset(wing, s * (span + 0.101), z, s * right));
            m.tier(2);
            m.instance(roomGuard, undefined, F.Plaster, y - half);
          }
        }
        m.frame(wing);
      }
    }
    if (roof.broad && !tall) {
      // The short stair wing has a clerestory and a shallow, white
      // concrete awning directly below the red eave.
      m.box(0, shoulder - 1.07, 10.61, 9.96, 1.45, 2.56, stucco);
      for (const x of [-2.68, 0, 2.68])
        m.box(x, shoulder - 1.06, 11.93, 2.26, 0.69, 0.14, pane, F.RecessedGlass);
      m.box(0, shoulder - 0.09, 10.78, 10.44, 0.24, 3.14, ivory);
      m.box(0, shoulder - 4.04, depth + 0.08, 1.14, 2.41, 0.17, glass, F.RecessedGlass);
    } else m.box(0, shoulder - 3.26, depth + 0.08, 1.01, 3.22, 0.17, glass, F.RecessedGlass);
    for (const s of [-1, 1]) m.box(s * 4.27, top + 1.73, depth + 0.82, 1.7, 3.48, 1.83, stucco);
    m.box(0, top + 3.57, depth + 0.79, 10.64, 0.29, 2.18, ivory);
    pavilion(m, tower);
  }
}

// The seven-storey blocks use straight hipped tile roofs. Their raised
// ventilation strips continue down the long accommodation wings. Each
// short stair roof ends in a single, square vent.
function hostelRoof(m: Model, base: Pose, w: number, d: number) {
  const eave = 26.28,
    ridge = 29.16;
  const ventWidth = 2.38;
  const ventLength = w > 24 ? w - 9.62 : w > d ? 5.86 : ventWidth;
  const clay: Paint = [0xc35d37, 0xb54329];
  const channel: Paint = [0x7d432f, 0x623023];
  const coping: Paint = [0xe3dbcd, 0xceccd2];
  const shell = offset(base, 0, 0, w > d ? 0 : right);
  const length = Math.max(w, d) + 1.3,
    width = Math.min(w, d) + 1.25;
  for (let i = 0; i < 4; i++) {
    const a = (i % 2 ? width : length) / 2,
      b = (i % 2 ? ventWidth : ventLength) / 2;
    const span = (i % 2 ? length : width) / 2,
      run = span - (i % 2 ? ventLength : ventWidth) / 2;
    const plane = offset(shell, 0, 0, i * right);
    m.frame(offset(plane, 0, span));
    // The returns use the same hip endpoints as the slopes.
    const courses = 5,
      units = Math.ceil((a * 2) / 1.5);
    const spot = (x: number, y: number): [number, number, number] => [
      ((x / units) * 2 - 1) * (a + ((b - a) * y) / courses),
      eave + ((ridge - eave) * y) / courses,
      (-run * y) / courses,
    ];
    for (let x = 0; x < units; x++)
      for (let y = 0; y < courses; y++)
        m.quad(spot(x, y), spot(x + 1, y), spot(x + 1, y + 1), spot(x, y + 1), clay, F.Tile);
    m.quad(
      [-a, eave - 0.16, 0],
      [-b, ridge - 0.16, -run],
      [b, ridge - 0.16, -run],
      [a, eave - 0.16, 0],
      edge,
      F.Granite,
    );
    m.box(0, eave - 0.086, -0.062, 2 * a + 0.04, 0.174, 0.147, channel, F.Wood);
    m.box(0, eave - 0.218, -0.282, 2 * a - 0.045, 0.174, 0.584, ivory);
    m.beam([a, eave, 0.01], [b, ridge + 0.036, -run], 0.16, clay, F.Tile, "masonry");
    m.box(0, ridge + 0.152, -run, b * 2 + 0.32, 0.425, 0.3, coping);
    m.tier(1);
    // A roll follows a single tile course. At the hipped corners each
    // course meets the hip batten instead of hanging over the next slope.
    const count = Math.ceil((a * 2) / 0.38);
    for (let j = 1; j < count; j++) {
      const x = a * ((2 * j) / count - 1),
        t = Math.min(1, (a - Math.abs(x)) / (a - b));
      m.beam(
        [x, eave + 0.01, 0],
        [x, eave + 0.01 + (ridge - eave) * t, -run * t],
        0.068,
        [0xde7848, 0xd06543],
        F.Tile,
        "masonry",
      );
    }
  }
  m.frame(shell);
  m.box(0, ridge - 0.062, 0, ventLength, 0.21, ventWidth, [0x564e46, 0x56555b], F.Slate);
}

// The long range terminates in two recessed balconies and two smaller
// lights. The opposing range ends at a single glazed stair landing.
function rangeEnd(m: Model, face: Pose, width: number, balconies: boolean) {
  m.frame(face);
  const framesX = balconies ? [-4.66, -2.31, 0.04, 2.4] : [-1.22, 1.22];
  const inset: Paint = [0x273234, 0x25313a];
  const bays = balconies ? [-3.49, -1.13] : [0];
  for (const s of [-1, 1]) m.box(s * (width / 2 - 0.19), 9.33, 0.17, 0.42, 18.66, 0.39, ivory);
  for (const x of framesX) m.box(x, 13.04, 0.13, 0.4, 26.08, 0.36, wall);
  for (let j = 0; j < 7; j++) {
    const y = j * 3.73;
    m.box(0, y + 3.57, 0.21, width + 0.4, 0.295, 0.52, porcelain);
    for (const x of bays) {
      m.box(x, y + 1.84, 0.044, 1.97, 3.17, 0.101, inset, F.RecessedGlass);
      m.tier(1);
      m.box(x, y + 0.21, 0.134, 2.12, 0.28, 0.356, porcelain);
      m.box(x, y + 1.98, 0.14, 1.96, 0.08, 0.09, frames, F.Steel);
      m.box(x, y + 1.85, 0.105, 0.064, 3.14, 0.09, frames, F.Steel);
      m.tier(2);
      m.box(x, y + 1.41, 0.263, 1.97, 0.064, 0.069, frames, F.Steel);
      for (let k = -5; k <= 5; k++)
        m.box(x + 0.168 * k, y + 0.85, 0.263, 0.029, 1.1, 0.029, frames, F.Steel);
      m.tier(0);
    }
    if (balconies) {
      m.box(1.21, y + 2.43, 0.039, 1.74, 1.52, 0.098, glass, F.Glass);
      m.box(3.21, y + 2.36, 0.04, 0.59, 1.42, 0.108, glass, F.Glass);
      m.tier(1);
      m.box(1.21, y + 2.43, 0.114, 0.073, 1.54, 0.079, frames, F.Steel);
      m.box(1.21, y + 1.62, 0.14, 1.89, 0.11, 0.41, wall);
    } else if (j) {
      m.box(3.35, y + 2.36, 0.041, 0.68, 0.98, 0.108, glass, F.Glass);
      m.tier(1);
      m.box(3.35, y + 2.89, 0.166, 0.9, 0.109, 0.45, wall);
    }
    m.tier(0);
  }
  m.box(0, 26, 0.136, width + 0.86, 0.54, 0.77, ivory);
}

function furongArm(m: Model, base: Pose, w: number, d: number, end: number, outer: number) {
  m.frame(base);
  m.box(0, 9.38, 0, w, 18.76, d, brick, F.Brick);
  m.box(0, 22.43, 0, w, 7.35, d, porcelain);
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const across = i ? d : w,
        depth = i ? w : d;
      const f = offset(base, 0, 0, Math.PI * (sign < 0 ? 1 : 0) + right * i);
      if (!i && end) {
        if (sign === end) {
          const face = offset(f, 0, d / 2);
          stairGable(m, face, w, sign);
          m.frame(face);
          // A pale apron meets the inset brick path at the closed grille.
          m.box(0, 0.005, 0.94, w + 1.1, 0.044, 1.86, wall, F.Granite);
          m.box(sign * 0.76, 0.008, 1.12, 4.79, 0.067, 2.29, brick, F.Brick);
        }
        continue;
      }
      if (i && !end) {
        if (sign === outer) rangeEnd(m, offset(f, 0, w / 2), d, sign < 0);
        continue;
      }
      m.frame(f);
      const n = Math.round(across / 2.4),
        b = across / n;
      m.box(
        0,
        13.35,
        depth / 2 + 0.03,
        across - 0.79,
        25.5,
        0.08,
        [0x263337, 0x182a34],
        F.RecessedGlass,
      );
      for (let j = 0; j <= n; j++) {
        const x = (j - n / 2) * b;
        const reveal = j === 0 || j === n;
        m.box(
          x,
          9.23,
          depth / 2 + 0.16,
          reveal ? b * 0.45 : b * 0.56,
          18.49,
          0.345,
          reveal ? [0xece9df, 0x99533d] : terra,
          reveal ? F.Plaster : F.Brick,
        );
        m.box(x, 22.26, depth / 2 + 0.173, b * 0.53, 7.53, 0.347, wall);
        m.tier(1);
        if (!reveal) {
          m.box(x - b * 0.24, 9.39, depth / 2 + 0.36, 0.135, 18.68, 0.157, ivory);
          m.box(x - b * 0.235, 22.36, depth / 2 + 0.485, 0.204, 7.43, 0.368, porcelain);
        }
        m.tier(0);
      }
      for (let j = 0; j < 7; j++) {
        const y = j * 3.73;
        m.box(
          0,
          y + 0.41,
          depth / 2 + 0.11,
          across + 0.39,
          0.82,
          0.53,
          j < 5 ? brick : porcelain,
          j < 5 ? F.Brick : F.Plaster,
        );
        m.tier(1);
        m.box(
          0,
          y + 3.39,
          depth / 2 + 0.115,
          across + 0.56,
          0.64,
          0.508,
          j < 5 ? brick : porcelain,
          j < 5 ? F.Brick : F.Plaster,
        );
        m.box(0, y + 3.64, depth / 2 + 0.29, across + 0.86, 0.215, 0.5, [0xece9df, 0x99979e]);
        for (let k = 0; k < n; k++) {
          const x = (k - n / 2 + 0.5) * b;
          m.box(x, y + 2.97, depth / 2 + 0.245, 1.22, 0.113, 0.483, porcelain);
          m.box(x + b * 0.455, y + 2.23, depth / 2 + 0.345, 0.56, 0.76, 0.099, glass, F.Glass);
          m.tier(2);
          m.box(x + b * 0.455, y + 2.68, depth / 2 + 0.514, 0.787, 0.128, 0.495, porcelain);
          m.box(x, y + 1.62, depth / 2 + 0.15, 1.24, 0.088, 0.093, frames, F.Steel);
          m.box(x, y + 1.81, depth / 2 + 0.083, 0.061, 2.35, 0.106, frames, F.Steel);
          m.tier(1);
        }
        m.tier(0);
      }
      m.box(0, 26, depth / 2 + 0.14, across + 0.91, 0.54, 0.76, ivory);
    }
  }
  hostelRoof(m, base, w, d);
}

// Only the portions of the circulation core between wings are exposed.
// In each gap the short landings flank an enclosed return. Glazing and
// floor divisions carry around the corners without crossing a room wing.
function hostelLandings(m: Model, base: Pose, span: number, cut?: number, halfWing = 0) {
  m.frame(base);
  function gallery(a: number, b: number) {
    const width = b - a;
    if (width < 1.7) return;
    const count = Math.max(1, Math.round(width / 3.16));
    const step = width / count;
    const reveal = Math.min(1.76, step - 0.86);
    for (let j = 0; j < count; j++) {
      const x = a + step * (j + 0.5);
      m.box(x, 13.03, 0.02, reveal, 25.86, 0.068, [0x28393e, 0x283747], F.RecessedGlass);
      m.tier(1);
      for (let i = 0; i < 7; i++) {
        const y = i * 3.73;
        m.box(x, y + 0.59, 0.064, reveal + 0.12, 1.2, 0.124, wall);
        m.box(x, y + 3.36, 0.061, reveal + 0.13, 0.79, 0.134, wall);
        m.box(x, y + 2.08, 0.067, 0.087, 1.87, 0.088, frames, F.Steel);
      }
      m.tier(0);
    }
    m.tier(1);
    for (let i = 0; i <= 7; i++)
      m.box((a + b) / 2, i * 3.73 + 0.1, 0.081, width, 0.17, 0.179, porcelain);
    m.tier(0);
    m.box((a + b) / 2, 26.68, 0.03, width + 0.12, 0.33, 0.25, ivory);
  }
  const r = span / 2;
  if (cut === undefined) gallery(-r, r);
  else {
    gallery(-r, Math.min(r, cut - halfWing - 0.47));
    gallery(Math.max(-r, cut + halfWing + 0.47), r);
  }
}

function furong(m: Model, p: Pose) {
  const { arms, core, hall, lift, side: sign } = hostelPlan(p);
  for (const a of arms) furongArm(m, offset(p, a.x, a.z), a.w, a.d, a.end, Math.sign(a.x));
  for (const [side, i, j] of [
    [-1, 0, 2],
    [1, 1, 3],
  ] as const) {
    const horizontal = arms[i],
      stair = side === sign ? lift : arms[j];
    hostelLandings(
      m,
      offset(p, hall.x + (hall.w * side) / 2, hall.z, side * right),
      hall.d,
      -side * (horizontal.z - hall.z),
      horizontal.d / 2,
    );
    hostelLandings(
      m,
      offset(p, hall.x, hall.z + (hall.d * side) / 2, side < 0 ? Math.PI : 0),
      hall.w,
      side * (stair.x - hall.x),
      stair.w / 2,
    );
    hostelLandings(m, offset(p, lift.x + (lift.w * side) / 2, lift.z, side * right), lift.d);
  }
  m.frame(p);
  for (const f of [hall, lift]) {
    m.box(f.x, 13.32, f.z, f.w, 26.64, f.d, wall);
    m.box(f.x, 26.64, f.z, f.w, 0.145, f.d, [0x6b6663, 0x514e58], F.Slate);
  }
  // Four different rooftop enclosures sit above the main stair and lift.
  m.frame(offset(p, core.x, core.z));
  const x = lift.x - core.x;
  const z = sign * (core.d / 2 - 3.93);
  function room(dx: number, dz: number, w: number, d: number, top: number, parapet: boolean) {
    m.box(dx, (26.62 + top) / 2, dz, w, top - 26.62, d, wall);
    if (parapet) m.box(dx, top - 1.22, dz, w + 0.1, 2.39, d + 0.11, terra, F.Brick);
    m.box(dx, top + 0.09, dz, w + 0.16, 0.2, d + 0.17, edge);
    m.box(
      dx,
      top + 0.19,
      dz,
      w - 0.34,
      0.092,
      d - 0.34,
      parapet ? [0xeae4dc, 0xf1eef1] : [0x757776, 0x59575e],
      F.Slate,
    );
    for (const s of [-1, 1]) {
      m.box(dx + (s * w) / 2, top + 0.231, dz, 0.28, 0.514, d + 0.26, ivory);
      m.box(dx, top + 0.231, dz + (s * d) / 2, w - 0.26, 0.514, 0.28, ivory);
    }
  }
  room(x, z, 8.32, 7.29, 31.76, true);
  room(x * 0.72 + 1.65, z - sign * 11.7, 6.71, 7.3, 31.2, false);
  room(-core.w / 2 + 2.79, sign * 1.7, 5.16, 4.79, 29.83, true);
  room(-core.w / 2 + 2.79, sign * -4.5, 5.16, 5.16, 29.2, false);
  for (let i = -1; i <= 1; i++) {
    m.box(x + i * 2.41, 27.96, z + sign * 3.661, 1.86, 1.16, 0.09, glass, F.Glass);
  }
}
// Four glazed leaves. The inner pair meet at a clear butt joint.
// Fit each rail to the actual chord so the fasteners sit over the panel.
function diningDoors(m: Model, hall: Canteen) {
  const { base, floor } = hall;
  const height = 2.58,
    trim = 0.034;
  for (let i = -2; i < 2; i++) {
    const a = doorStation(hall, i),
      b = doorStation(hall, i + 1);
    const w = Math.hypot(b.x - a.x, b.z - a.z);
    m.frame(offset(base, (a.x + b.x) / 2, (a.z + b.z) / 2, Math.atan2(a.z - b.z, b.x - a.x)));
    m.tier(1);
    for (const s of [-1, 1]) {
      const edge = i + (s > 0 ? 1 : 0);
      if (edge)
        m.box(
          (w * 0.5 - 0.023) * s,
          floor + height * 0.5,
          trim,
          0.046,
          height,
          0.085,
          frames,
          F.Steel,
        );
    }
    for (const [y, h] of [
      [0.086, 0.172],
      [height, 0.114],
      [height + 0.33, 0.082],
    ] as const)
      m.box(0, floor + y, trim, w, h, 0.154, zinc, F.Steel);
    // Etched warning strips and continuous overhead lights in the deep reveal.
    m.box(0, floor + 1.34, trim + 0.014, w - 0.123, 0.055, 0.04, 0xc4c3ad, F.Steel);
    m.box(0, floor + height + 0.221, trim + 0.031, w - 0.09, 0.066, 0.105, 0xf1ebd6, F.Light);
    m.tier(2);
    const latch = (i % 2 === 0 ? 1 : -1) * (w * 0.5 - 0.17);
    m.column(latch, floor + 1.27, trim + 0.136, 0.046, 1.21, 0xb5ada2, F.Steel, "pole");
    for (const y of [0.83, 1.73])
      m.box(latch, floor + y, trim + 0.073, 0.041, 0.041, 0.139, frames, F.Steel);
  }
  m.frame(base);
}
export function dining(m: Model) {
  // Freestanding seats and tables behind the open dining-room screens.
  // Keep the small pieces out of distant views.
  function table(x: number, y: number, z: number) {
    m.tier(2);
    m.box(x, y + 0.76, z, 1.68, 0.085, 0.81, 0xe0c8a6, F.Wood);
    for (const s of [-1, 1]) {
      m.box(x + s * 0.62, y + 0.36, z, 0.09, 0.72, 0.61, 0x615956, F.Steel);
      for (const t of [-1, 1]) {
        const a = x + t * 0.425;
        m.box(a, y + 0.46, z + s * 0.68, 0.56, 0.088, 0.42, ivory);
        m.box(a, y + 0.77, z + s * 0.865, 0.56, 0.58, 0.076, ivory);
        m.box(a, y + 0.23, z + s * 0.67, 0.093, 0.46, 0.34, frames, F.Steel);
      }
    }
    m.tier(0);
  }
  m.site("LY3");
  m.frame(ly3);
  // The recessed canteen has two open balconies above the red pilotis.
  // Keep the glass dining rooms behind the free-standing front edges.
  m.box(0, 7.78, -8.6, 41.8, 15.56, 35.81, shadow);
  m.box(0, 7.49, 11.61, 25.92, 4.96, 8.12, shadow);
  m.frame(ly3, ly3Dining.code + " shell");
  m.box(0, 2.55, 14, 41.46, 5.1, 12.85, shadow);
  m.box(0, 2.7, ly3Dining.front - 0.23, 40.22, 4.51, 0.46, pane, F.Glass);
  m.frame(ly3);
  // The central rooms have a recessed rear wall. Open the corner
  // lights through the side walls too, so daylight crosses the end bays.
  m.box(0, 7.76, 15.76, 26.01, 4.12, 0.23, pane, F.Glass);
  m.box(0, 6.26, 20.96, 41.02, 1.03, 0.24, pane, F.Glass);
  m.box(0, 9.48, 20.96, 41.02, 0.86, 0.24, pane, F.Glass);
  for (const x of [-1.37, 1.37]) table(x, 5.76, 19.22);
  const lacquer: Paint = [0xff2118, 0x95251b];
  const lime: Paint = [0xbcbec7, 0xc9c9d2];
  for (const x of [-12, -4, 4, 12]) {
    m.column(x, (lyLanding + 5.1) / 2, 26.45, 1.06, 5.1 - lyLanding, lacquer, F.Plaster);
    m.column(x, 5.04, 26.45, 1.16, 0.15, lacquer, F.Plaster);
    // Granite feet run down through the last few risers.
    m.column(x, lyLanding - 0.25, 26.45, 1.09, 0.57, [0x86858b, 0x732223], F.Granite);
  }
  // The shaded upper flight ends at the pilotis. Sweep each tread and
  // its nosing along the same chords, closing the exposed ends to grade.
  const { half, bays } = lyStair;
  for (const [i, { z, depth, height }] of lySteps.entries()) {
    const front = z + depth / 2,
      bottom = lySteps[i - 1]?.height ?? 0;
    const top = height === lyLanding;
    const stone: Paint = top
      ? [0x928778, 0x89848c]
      : i >= 6
        ? [0x83868d, 0xada9ad]
        : i === 5
          ? [0x76726d, 0xbfbaba]
          : [0xd3d0cb, 0xbfbaba];
    const fascia: Paint = i >= 6 ? [0x909196, 0x40393c] : [0x797571, 0x40393c];
    for (let j = 0; j < bays; j++) {
      const left = half * ((2 * j) / bays - 1),
        right = half * ((2 * (j + 1)) / bays - 1);
      const a = front + lyBow(left),
        b = front + lyBow(right);
      const l: XYZ = [left, height, a],
        r: XYZ = [right, height, b];
      const u: XYZ = [left, height, top ? 18 : a - depth],
        v: XYZ = [right, height, top ? 18 : b - depth];
      const p: XYZ = [left, height, a - 0.024],
        q: XYZ = [right, height, b - 0.024];
      m.quad(l, r, q, p, edge, F.Steel);
      m.quad(p, q, v, u, stone, F.Granite);
      m.quad([left, bottom, a], [right, bottom, b], r, l, fascia, F.Slate);
      if (j === 0) m.quad([left, 0, u[2]], [left, 0, a], l, u, stone, F.Granite);
      if (j === bays - 1) m.quad([right, 0, b], [right, 0, v[2]], v, r, stone, F.Granite);
    }
  }
  for (const planter of lyBeds) {
    m.frame(planter);
    m.box(0, 0.915, 0, 2.72, 1.83, 4.94, wall, F.Granite);
    m.box(0, 1.84, 0, 2.51, 0.04, 4.74, 0x523b25, F.Earth);
    for (const side of [-1, 1]) m.box(side * 1.31, 1.87, 0, 0.12, 0.113, 4.96, marble);
  }
  diningDoors(m, ly3Dining);
  // The lower planted parapet projects well beyond the upper sunshade.
  for (const [y, front, h] of [
    [5.36, 30.18, 2.08],
    [10.06, 24.69, 0.56],
  ] as const) {
    const depth = front + 27.76,
      center = front - depth / 2;
    m.box(0, y, center, 43.16, 0.53, depth, concrete, F.Granite);
    m.box(0, y + 0.33, center, 42.65, 0.14, depth - 0.55, [0x9a9990, 0x727680], F.Slate);
    m.box(0, y - 0.26 + h / 2, front, 43.21, h, 0.52, y < 6 ? lime : porcelain);
    m.box(0, y - 0.26 + h, front, 43.25, 0.098, 0.59, marble);
    for (const side of [-1, 1]) m.box(side * 21.37, y - 0.26 + h / 2, center, 0.47, h, depth, wall);
  }
  for (const s of [-1, 1]) {
    m.box(s * 20.45, 7.83, 21.09, 0.58, 4.14, 0.64, porcelain);
    for (const x of [5.3, 7.74, 10.18, 14.68, 17.17, 19.19]) table(x * s, 5.76, 19.22);
    for (const x of [14.21, 16.76, 19.27]) m.box(x * s, 7.78, 13.47, 0.23, 4.06, 0.37, edge);
    for (const x of [3.44, 12.46]) {
      m.box(s * x, 7.86, 21.09, 1.19, 4.22, 0.48, brick, F.Brick);
      m.box(s * x, 7.8, 16.85, 0.71, 4.15, 0.69, marble);
    }
    m.box(s * 7.95, 6.18, 21.09, 7.95, 0.87, 0.48, brick, F.Brick);
    m.box(s * 18.25, 3.08, 25.85, 3.6, 4.77, 7.78, porcelain);
    m.box(s * 16.42, 1.81, 25.85, 0.096, 0.39, 7.78, edge, F.Granite);
    m.box(s * 20.1, 2.94, 25.85, 0.17, 3.6, 6.78, pane, F.Glass);
    m.box(s * 20.76, 4.98, -8.17, 0.43, 9.96, 35.04, pane, F.Glass);
    m.box(s * 20.76, 2.55, 16.73, 0.43, 5.1, 14.76, pane, F.Glass);
    m.box(s * 20.76, 6.26, 15.23, 0.43, 1.03, 11.76, pane, F.Glass);
    m.box(s * 20.76, 9.48, 15.23, 0.43, 0.86, 11.76, pane, F.Glass);
    m.box(s * 20.76, 12.63, -7.58, 0.43, 5.12, 35.55, pane, F.Glass);
    for (let j = 0; j < 12; j++)
      m.box(s * 21.01, 7.67, 21.07 - j * 4.22, 0.12, 4.32, 0.15, zinc, F.Steel);
    for (const y of [6.78, 8.11, 9.06])
      m.box(s * 21.01, y, 15.24, 0.14, 0.081, 11.84, frames, F.Steel);
    m.box(s * 20.83, 10.31, 22.61, 0.62, 0.27, 4.52, wall);
    m.box(s * 13.35, 7.01, 29.34, 15.92, 0.34, 1.23, 0x46661e);
    for (let i = 0; i < 12; i++) {
      const x = s * (0.71 + 1.7 * i);
      if (Math.abs(Math.abs(x) - 12.46) > 0.6)
        m.box(x, 7.77, 21.17, 0.11, 4.32, 0.16, frames, F.Steel);
      if (i < 2) m.box(x, 4.79, 20.88, 0.1, 0.52, 0.14, zinc, F.Steel);
      else m.box(x, 2.82, 20.88, 0.17, 4.46, 0.21, zinc, F.Steel);
      m.box(x, 12.93, 10.07, 0.11, 4.63, 0.09, zinc, F.Steel);
    }
  }
  for (const y of [6.78, 8.11, 9.06, 9.48])
    m.box(0, y, 21.16, 41.01, 0.081, 0.195, frames, F.Steel);
  for (const i of [-2, -1, 0, 1, 2]) {
    m.box(i * 6.27, 5.002, 24.48, 6.19, 0.135, 0.225, frames, F.Steel);
    m.box(i * 6.27, 4.94, 24.48, 4.43, 0.029, 0.105, 0xe4dcc6, F.Light);
  }
  m.box(0, 12.95, 9.87, 41.7, 4.81, 0.32, pane, F.Glass);
  // Grey pavers run right up to the drainage channel on the terrace.
  m.tier(1);
  for (let i = -12; i <= 12; i++)
    m.box(i * 1.69, 10.467, 17.25, 0.027, 0.012, 14.11, [0x827e76, 0x737680], F.Slate);
  for (let j = 0; j <= 8; j++)
    m.box(0, 10.466, 10.55 + j * 1.69, 42.49, 0.012, 0.027, [0x827e76, 0x737680], F.Slate);
  m.tier(0);
  // A slightly proud, unlettered centre section and a slim shadow
  // groove follow the base of the planted parapet in panorama 166.
  m.box(0, 6.72, 30.24, 10.32, 3.24, 0.58, lime);
  m.box(0, 5.11, 30.49, 10.42, 0.11, 0.22, edge);
  for (const s of [-1, 1]) m.box(s * 13.41, 5.128, 30.38, 16.42, 0.17, 0.231, lime);
  m.box(0, 8.34, 30.24, 10.53, 0.094, 0.65, marble);
  m.box(0, 15.51, -11.23, 45.08, 0.73, 45.41, ivory);
  roofBand(m, offset(ly3, 0, -11.23), 44.8, 45.05, 10.46, 11.5, 15.98, 23.49, [0x843e2f, 0xb84e31]);
  // Solar strips sit on all four slopes outside the roof monitors.
  for (let side = 0; side < 4; side++) {
    m.frame(offset(ly3, 0, -11.23, side * right));
    const angle = Math.atan(7.51 / 16.8);
    for (let j = -13; j <= 13; j++) {
      m.box(j * 1.49, 16.9, 20.78, 1.446, 0.19, 3.52, [0x8da8aa, 0x384d64], F.Steel, 0, angle);
    }
    for (let j = 0; j <= 27; j++) {
      m.box((j - 13.5) * 1.49, 16.978, 20.81, 0.087, 0.137, 3.56, frames, F.Steel, 0, angle);
    }
    for (const dz of [-1.56, 0, 1.56])
      m.box(
        0,
        17.04 - dz * Math.tan(angle),
        20.78 + dz,
        40.26,
        0.092,
        0.089,
        marble,
        F.Steel,
        0,
        angle,
      );
    // Six small gabled roof monitors above the solar band, with shadow
    // gaps beneath the tiles and recessed louvres against the gables.
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 3.18;
      m.face([x - 1.18, 17.41, 18.84], [x + 1.18, 17.41, 18.84], [x, 18.72, 18.84], cavity);
      for (const s of [-1, 1]) {
        const apex: [number, number, number] = [x, 18.81, 19.08];
        const bottom: [number, number, number] = [x + s * 1.45, 17.37, 19.08];
        const rear: [number, number, number] = [x, 18.81, 15.33];
        if (s === 1) m.face(apex, bottom, rear, [0x934028, 0xa0391c], F.Tile);
        else m.face(bottom, apex, rear, [0x823527, 0x9a3922], F.Tile);
        m.beam(apex, bottom, 0.164, [0x652819, 0x672717], F.Wood, "masonry");
        m.beam([x, 18.52, 18.94], [x + s * 1.19, 17.36, 18.94], 0.131, ivory, F.Wood, "masonry");
      }
      m.tier(1);
      for (let j = 0; j < 4; j++)
        m.box(x, 17.58 + j * 0.232, 18.89, 1.79 - 0.39 * j, 0.071, 0.09, marble, F.Steel);
      m.tier(0);
    }
  }
  m.frame(ly3);
  m.box(0, 22.13, -11.25, 10.57, 2.71, 11.5, pane, F.Glass);
  m.box(0, 23.6, -11.25, 11.16, 0.52, 11.8, zinc, F.Slate);
  for (let j = -1; j <= 1; j++) {
    m.box(5.39 * j, 24.14, -11.25, 0.32, 1.05, 11.81, marble);
    m.box(0, 24.14, -11.25 + j * 5.74, 11.23, 1.05, 0.32, marble);
    if (j)
      for (const s of [-1, 1]) {
        m.box(
          s * 4.96,
          24.87,
          -11.25 + j * 5.74,
          1.34,
          0.22,
          0.41,
          ivory,
          F.Granite,
          0,
          0,
          s * 0.31,
        );
        m.box(s * 5.38, 24.72, -11.25 + j * 5.74, 0.4, 0.46, 0.32, marble);
      }
  }
  // Furong's elliptical, double-height colonnade with planted roof ledges.
  m.site("D6");
  m.frame(d6);
  const { inlay: r, radius, height: y, sides } = d6Apron;
  // Polished bands continue to a tiled ring at the same height. Use
  // shared ellipse stations for its inner edge and the striped landing.
  m.frame(d6Entrance);
  const section = (i: number) => {
    const a = (i * 2 * Math.PI) / sides;
    const p = (w: number, d: number, h: number): XYZ => [w * Math.sin(a), h, d * Math.cos(a)];
    return {
      inside: p(0.93 * r, r, y),
      lip: p(radius - d6Apron.lip, radius - d6Apron.lip, y),
      outer: p(radius, radius, y),
      base: p(radius, radius, -0.026),
    };
  };
  for (let i = 0; i < sides; i++) {
    const a = section(i),
      b = section(i + 1);
    m.quad(a.inside, a.lip, b.lip, b.inside, [0xeceae6, 0xc2c1bf], F.RadialPaving);
    m.quad(a.lip, a.outer, b.outer, b.lip, marble, F.Granite);
    m.quad(a.outer, a.base, b.base, b.outer, marble, F.Granite);
  }
  const edges = Array.from({ length: 41 }, (_, i) => r * Math.cos((i * Math.PI) / 40));
  for (let i = -17; i <= 17; i++) edges.push(i * 1.49 - 0.174, i * 1.49 + 0.174);
  edges.sort((a, b) => b - a);
  function width(z: number) {
    const f = (Math.acos(z / r) * 40) / Math.PI,
      i = Math.floor(f);
    const hi = r * Math.cos((i * Math.PI) / 40),
      lo = r * Math.cos(((i + 1) * Math.PI) / 40);
    const t = (hi - z) / (hi - lo);
    return (
      0.93 * r * ((1 - t) * Math.sin((i * Math.PI) / 40) + t * Math.sin(((i + 1) * Math.PI) / 40))
    );
  }
  for (let i = 1; i < edges.length; i++) {
    const a = edges[i - 1]!,
      b = edges[i]!,
      u = width(a),
      v = width(b);
    const middle = (a + b) * 0.5;
    const stripe = Math.abs(middle - 1.49 * Math.round(middle / 1.49)) < 0.174;
    const stone: Paint = stripe ? [0x686363, 0x97939a] : [0xf6f1e6, 0xc0bdba];
    if (i > 1) m.face([-u, y, a], [u, y, a], [v, y, b], stone, F.Granite);
    if (i < edges.length - 1) m.face([v, y, b], [-v, y, b], [-u, y, a], stone, F.Granite);
  }
  // Two recessed galleries behind the outer colonnade. At grade a 10 m
  // covered walk runs between the level apron and the smaller glazed core.
  m.frame(d6, d6Dining.code + " shell");
  const diameter = d6Dining.front * 2;
  const base = y - 0.016,
    height = 4.82 - y;
  m.place("drum", 0, base + height / 2, 0, diameter, height, diameter * 0.93, pane, F.Glass);
  m.frame(d6);
  for (const [y, r, h, color] of [
    [4.8, 21.85, 0.48, ivory],
    [5.26, 13.3, 4.92, pane],
    [10.15, 28.6, 0.69, ivory],
    [10.84, 28.62, 0.11, edge],
    [10.95, 28.31, 0.14, 0x38501f],
  ] as const)
    m.place(
      "drum",
      0,
      y + h / 2,
      0,
      r * 2,
      h,
      r * 1.86,
      color,
      color === pane ? F.Glass : F.Granite,
    );
  // The upper gallery is narrower in plan and flanked by a long cross
  // canopy. Keep the glazing, planted ribbon and outer cornice concentric.
  m.place("drum", 0, 11.06, 0, 55.54, 0.109, 51.65, [0x877f76, 0x645f61], F.Granite);
  m.place("drum", 0, 13.32, 0, 28.12, 4.52, 21.12, pane, F.Glass);
  m.place("drum", 0, 15.39, 0, 43.32, 0.47, 32.43, ivory, F.Plaster);
  // The dining room can be seen through the outer screen. Repeat
  // structural bays at the recessed counter and on the upper loggia.
  for (let i = -5; i <= 5; i++) {
    const a = (i * Math.PI) / 14,
      dx = Math.cos(a),
      dz = Math.sin(a);
    m.box(13.54 * dx, 7.74, 12.6 * dz, 0.38, 4.98, 0.33, marble, F.Granite, -a);
    m.box(14.19 * dx, 13.11, 10.71 * dz, 0.33, 4.15, 0.34, porcelain, F.Plaster, -a);
  }
  m.place("drum", 0, 15.872, 0, 44.72, 0.608, 33.49, porcelain, F.Granite);
  m.place("drum", 0, 16.32, 0, 44.03, 0.314, 33.01, concrete, F.Slate);
  m.box(-2.21, 17.48, 0, 20.35, 0.53, 50.94, ivory, F.Granite);
  m.box(-2.21, 17.81, 0, 19.87, 0.18, 50.48, concrete, F.Slate);
  for (const s of [-1, 1]) {
    for (const x of [-10.6, 6.91])
      for (const z of [15.1, 17.25, 19.4, 21.55, 23.7]) {
        m.column(x, 14.16, z * s, 0.39, 6.18, ivory, F.Plaster);
      }
  }
  m.frame(d6Entrance);
  // The open bay in the middle of the upper terrace spans two of the
  // column intervals. A deep lintel carries the edge of the curved roof.
  const postX = 16.14 * Math.sin(Math.PI / 9),
    postZ = 21.57 * Math.cos(Math.PI / 9);
  m.box(0, 14.69, postZ, 2 * postX + 0.14, 0.95, 0.48, porcelain, F.Plaster);
  m.tier(1);
  m.box(0, 14.21, postZ - 0.12, 2 * postX, 0.075, 0.49, marble, F.Granite);
  // Turn the side screens in from the last mullions to the two columns.
  const cut = (Math.PI * 5) / 36;
  const jamb = 14.13 * Math.sin(cut),
    reveal = 18.85 * Math.cos(cut);
  const vx = postX - jamb,
    vz = postZ - reveal;
  for (const s of [-1, 1]) {
    for (const h of [11.35, 12.59, 14.13, 15.03])
      m.box(
        (s * (postX + jamb)) / 2,
        h,
        (postZ + reveal) / 2,
        Math.hypot(vx, vz),
        0.08,
        0.11,
        frames,
        F.Steel,
        Math.atan2(-vz, s * vx),
      );
    m.box(
      (s * (postX + jamb)) / 2,
      13.08,
      (postZ + reveal) / 2,
      0.095,
      4.14,
      0.095,
      frames,
      F.Steel,
    );
  }
  // Small ceiling baffles and pendant lights recede into the shade. Seat
  // backs remain below the sightline across the terrace.
  for (const x of [-3.66, -1.22, 1.22, 3.66]) {
    m.tier(1);
    m.box(x, 15.06, 16.94, 0.21, 0.23, 5.74, ivory, F.Plaster);
    m.tier(2);
    m.box(x, 14.41, 16.27, 0.044, 1.09, 0.044, frames, F.Steel);
    m.box(x, 13.91, 16.27, 0.51, 0.17, 0.34, frames, F.Steel);
    m.box(x, 13.81, 16.27, 0.45, 0.072, 0.3, 0xffebca, F.Light);
    table(x, 11.1145, 16.18);
  }
  for (const s of [-1, 1])
    for (const x of [1.76, 4.4, 7.04, 9.68]) {
      const front = Math.sqrt(20.25 ** 2 - (x / 0.93) ** 2);
      table(s * x, 5.28, front - 2.18);
      if (x < 9) table(s * x, 5.28, front - 4.73);
    }
  diningDoors(m, d6Dining);
  for (const f of d6Inner) {
    m.frame(f);
    m.column(0, (4.88 + y) / 2, 0, 0.55, 4.91 - y, ivory, F.Granite, "pole");
  }
  for (const f of d6Columns) {
    m.frame(f);
    // The screen is a run of radial blades with rounded arrises.
    // The two round supports alone flank the clear central opening.
    const part = f.d > 1 ? "cap" : "column";
    const white: Paint = [0xfdfdff, 0xc9c9d2];
    m.place(part, 0, (10.17 + y) / 2, 0, f.w, 10.21 - y, f.d, white);
    m.place(part, 0, y + 0.065, 0, f.w + 0.036, 0.16, f.d + 0.036, marble, F.Granite);
    m.place(part, 0, 10.03, 0, f.w + 0.036, 0.29, f.d + 0.036, white);
  }
  m.frame(d6);
  for (let i = 0; i < 72; i++) {
    const pitch = Math.PI / 36;
    const a = i * pitch,
      x = Math.sin(a),
      c = Math.cos(a),
      b = a + pitch / 2;
    // Join every horizontal rail to the same pair of ellipse stations
    // as its uprights, including the narrow ends of the upper loggia.
    function course(r: number, d: number) {
      const sx = Math.sin(b),
        cz = Math.cos(b);
      return {
        x: r * sx * Math.cos(pitch / 2),
        z: d * cz * Math.cos(pitch / 2),
        yaw: Math.atan2(d * sx, r * cz),
        span: 2 * Math.sin(pitch / 2) * Math.hypot(r * cz, d * sx),
      };
    }
    if (i % 4 === 0 && i !== 16) {
      const t = a + Math.PI / 18;
      m.column(21.57 * Math.sin(t), 13.35, 16.14 * Math.cos(t), 0.48, 4.6, porcelain, F.Plaster);
    }
    // The top gallery opens onto the planted terrace. A fine railing
    // returns around the curve and leaves a view through the posts.
    const rail = course(27.26, 27.26 * 0.93);
    const tangent = Math.atan2(0.93 * x, c);
    m.tier(1);
    m.box(rail.x, 12.23, rail.z, rail.span + 0.006, 0.086, 0.084, frames, F.Steel, rail.yaw);
    if (i % 2 === 0)
      m.box(27.26 * x, 11.65, 27.26 * 0.93 * c, 0.073, 1.21, 0.079, frames, F.Steel, tangent);
    const sill = Math.abs(i - 18) < 2 ? y + 2.91 : y;
    m.box(
      15.12 * x,
      (4.8 + sill) / 2,
      15.12 * 0.93 * c,
      0.089,
      4.84 - sill,
      0.121,
      zinc,
      F.Steel,
      tangent,
    );
    for (const [y, r, d, h] of [
      [7.7, 20.27, 18.85, 4.93],
      [13.3, 18.85, 14.13, 4.54],
    ] as const) {
      // Stop every layer at the jamb, including the projecting transoms.
      if (y > 10 && i >= 13 && i < 23) {
        if (i === 13)
          m.box(r * x, y, d * c, 0.104, h, 0.14, frames, F.Steel, Math.atan2(d * x, r * c));
        continue;
      }
      const { x: cx, z: cz, span, yaw } = course(r - 0.12, d - 0.12);
      const lower = y < 10;
      // Retain full-height panes at the back. At the front the glass
      // returns above the dining rooms and below the lower window sill.
      m.tier(0);
      if (Math.sin(b) < (lower ? 0.77 : 0.42)) {
        m.box(cx, y, cz, span, h, 0.164, 0x35454a, F.Glass, yaw);
      } else {
        m.box(cx, y + h * 0.5 - 0.45, cz, span, 0.91, 0.164, 0x3a4843, F.Glass, yaw);
        if (lower) m.box(cx, 5.49, cz, span, 0.47, 0.164, 0x48514b, F.Glass, yaw);
      }
      m.tier(1);
      m.box(r * x, y, d * c, 0.104, h, 0.14, frames, F.Steel, Math.atan2(d * x, r * c));
      const bar = course(r, d);
      for (const dy of [-1.92, -0.67, 0.84, 1.79])
        m.box(bar.x, y + dy, bar.z, bar.span, 0.089, 0.17, frames, F.Steel, bar.yaw);
    }
    const band = course(21.91, 21.91 * 0.93);
    m.box(
      band.x,
      5.06,
      band.z,
      band.span + 0.007,
      0.92,
      0.125,
      [0xffffff, 0xc9c9d2],
      F.Plaster,
      band.yaw,
    );
    m.box(band.x, 5.52, band.z, band.span + 0.007, 0.076, 0.144, marble, F.Steel, band.yaw);
    m.tier(0);
  }
  // Flat service roof, twin brick housings with louvres, and the central
  // glazed strip visible between them on the illustrated campus plan.
  m.box(-7.65, 18.72, 0, 13.46, 4.62, 39, wall);
  m.box(-7.65, 21.12, 0, 14.14, 0.33, 40.28, zinc, F.Slate);
  for (let i = -5; i <= 5; i++) m.box(-7.65, 21.319, i * 3.68, 14.16, 0.087, 0.056, edge);
  for (const s of [-1, 1]) m.box(-7.65 + s * 7.04, 21.42, 0, 0.14, 0.5, 40.29, ivory);
  for (let j = -4; j <= 4; j++) m.box(j * 1.49 - 7.65, 21.3, 0, 0.057, 0.061, 40.23, edge);
  m.box(1.39, 18.21, 0, 4.89, 3.58, 6.74, wall);
  m.box(8.38, 16.59, 0, 8.94, 0.38, 8.62, [0x3e667a, 0x355367], F.Glass);
  for (let i = -2; i <= 2; i++) m.box(8.38, 16.82, i * 1.9, 9.1, 0.09, 0.07, zinc, F.Steel);
  m.box(8.38, 16.82, 0, 0.073, 0.09, 8.94, zinc, F.Steel);
  for (const s of [-1, 1]) {
    const z = s * 6.89;
    m.box(10.01, 17.25, z, 13.34, 1.62, 5.87, brick, F.Brick);
    m.box(10.01, 18.17, z, 13.69, 0.26, 6.14, concrete, F.Slate);
    for (const t of [-1, 1]) m.box(10.01 + t * 6.79, 18.33, z, 0.14, 0.27, 6.04, porcelain);
    for (const t of [-1, 1]) m.box(10.01, 18.33, z + t * 3.01, 13.46, 0.27, 0.14, porcelain);
    for (let i = 0; i < 4; i++) {
      m.box(11.72, 16.75 + i * 0.36, z + s * 2.96, 8.51, 0.182, 0.136, zinc, F.Steel);
      m.box(16.74, 16.75 + i * 0.36, z, 0.162, 0.182, 3.82, zinc, F.Steel);
    }
  }
}

export function residences(m: Model) {
  for (const tower of towers) {
    m.site(tower.id);
    lingyun(m, tower);
  }
  for (const { base, id } of hostels) {
    m.site(id);
    furong(m, base);
  }
  dining(m);
}
