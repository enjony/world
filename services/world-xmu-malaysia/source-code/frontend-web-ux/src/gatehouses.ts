import { Model, Finish as F, concrete, edge, ivory, marble, zinc, type Paint } from "./kit";
import { medianEnds, nose, kerbReturns } from "./perimeter";
import { checkpoint, gate, nameStone, rise, type Point, type XYZ } from "./survey";

const metal: Paint = [0x253035, 0x384252],
  windowBlue: Paint = [0x3f5460, 0x31415a];
const pale: Paint = [0xe9e2d7, 0xe3e0da],
  lead: Paint = [0x726960, 0x75777b];
const { house, base, depth, port, leaf, reach, post, wallEnd } = checkpoint;
const y = (h: number) => h - rise;

// Panorama 5 shows four free-standing pillars across each long face.
// A band of daylight separates the roof slab from the glazed enclosure.
function pavilion(m: Model, s: number) {
  const x = s * house;
  m.tier(0);
  m.place("kerb", x, y(0.089), 0, base, 0.194, depth, marble, F.Granite);
  const room = x + s * 1.17;
  m.box(room, y(1.527), 0, 5.36, 2.698, 3.64, pale, F.Granite);
  m.box(room, y(3.032), 0, 5.47, 0.354, 3.81, metal, F.Steel);
  for (const a of [-1, 1]) {
    for (const q of [-4.08, -1.36, 1.36, 4.08]) {
      const cx = x + q,
        cz = a * 2.51;
      m.column(cx, y(2.065), cz, 0.746, 3.89, pale, F.Granite);
      m.tier(1);
      m.column(cx, y(0.245), cz, 0.851, 0.228, edge, F.Granite, "foot");
      m.column(cx, y(3.86), cz, 0.967, 0.288, marble, F.Granite, "capital");
      m.tier(0);
    }
    const z = a * 1.84,
      outer = x + s * 2.65;
    // Window next to the central double doors. The two different sill
    // heights and the continuous transom turn the corner on the road side.
    m.box(outer, y(1.831), z, 2.02, 2.051, 0.155, metal, F.Steel);
    m.box(outer, y(1.831), z, 1.871, 1.915, 0.18, windowBlue, F.Glass);
    // Project the steel jamb beyond the stone return to keep the two
    // faces distinct at grazing angles.
    m.box(x - s * 0.185, y(1.51), z, 2.73, 2.687, 0.18, metal, F.Steel);
    m.box(x - s * 0.165, y(1.516), z, 2.562, 2.531, 0.198, windowBlue, F.Glass);
    m.tier(1);
    m.box(outer, y(0.806), z, 2.12, 0.075, 0.29, edge, F.Granite);
    for (const k of [-1.45, -0.884, 0, 0.884, 1.12])
      m.box(x + s * k, y(1.51), a * 1.954, 0.061, 2.68, 0.063, metal, F.Steel);
    for (const dx of [-0.094, 0.094])
      m.column(x + dx, y(1.23), a * 2.008, 0.034, 0.58, zinc, F.Steel, "pole");
    m.box(x - s * 0.165, y(2.158), a * 1.957, 2.668, 0.074, 0.063, metal, F.Steel);
    m.box(outer, y(2.158), a * 1.943, 1.98, 0.074, 0.064, metal, F.Steel);
    m.tier(0);
    const end = room + 2.683 * a;
    m.box(end, y(1.831), 0, 0.148, 2.051, 3.731, metal, F.Steel);
    m.box(end, y(1.831), 0, 0.169, 1.915, 3.553, windowBlue, F.Glass);
    for (const b of [-1, 1])
      m.box(end + a * 0.109, y(1.831), b * 0.61, 0.061, 2.051, 0.067, metal, F.Steel);
    m.box(end + a * 0.119, y(2.158), 0, 0.061, 0.074, 3.614, metal, F.Steel);
    m.box(end, y(0.806), 0, 0.265, 0.076, 3.72, edge, F.Granite);
  }
  // A thin stepped cornice around a recessed flat roof, with continuous
  // coping on all sides. The underside is visible from the centre lane.
  m.box(x, y(4.087), 0, 10.76, 0.29, 7.44, pale, F.Granite);
  m.box(x, y(4.25), 0, 10.67, 0.067, 7.32, lead, F.Steel);
  m.box(x, y(4.33), 0, 10.51, 0.113, 7.16, ivory, F.Granite);
  m.box(x, y(4.393), 0, 9.14, 0.036, 5.75, concrete, F.Granite);
  for (const j of [-1, 1]) {
    m.tier(0);
    m.box(x + 4.272 * j, y(4.513), 0, 0.31, 0.23, 5.58, pale, F.Granite);
    m.box(x, y(4.513), 2.635 * j, 8.234, 0.23, 0.31, pale, F.Granite);
    m.tier(1);
    for (const k of [-1, 1])
      m.box(x + 3.37 * j, y(3.945), k * 1.88, 0.24, 0.036, 0.24, 0xfff4d7, F.Light);
    for (let i = -3; i <= 3; i++)
      m.box(x + 1.09 * i, y(4.432), j * 2.27, 0.96, 0.064, 0.29, edge, F.Steel);
  }
}

function fence(m: Model, s: number, from: number, to: number, open = false) {
  const span = to - from,
    n = Math.ceil(span / 0.188),
    frame = (a: number, h: number): XYZ =>
      open ? [leaf * s, y(h), from + a * span] : [(from + a * span) * s, y(h), 0];
  const top = (t: number) => (open ? 2.26 + 0.423 * Math.sin(t * Math.PI * 0.5) : 2.06);
  m.tier(1);
  for (const h of [0.157, 0.412, 1.878])
    m.beam(frame(0, h), frame(1, h), 0.063, metal, F.Steel, "masonry");
  for (let i = 0; i < n; i += 3) {
    const a = i / n,
      b = Math.min(i + 3, n) / n;
    m.beam(frame(a, top(a)), frame(b, top(b)), 0.064, metal, F.Steel, "masonry");
  }
  for (let i = 0; i <= n; i++) {
    const point = i / n,
      h = top(point),
      heavy = i % 13 === 0 || i === n;
    m.tier(heavy ? 1 : 2);
    const width = heavy ? 0.109 : 0.028;
    m.beam(
      frame(point, heavy ? 0 : 0.142),
      frame(point, h + 0.136),
      width,
      metal,
      F.Steel,
      "masonry",
    );
    if (heavy || open) {
      const [x, cy, z] = frame(point, h + 0.12);
      m.box(
        x,
        cy,
        z,
        width * 1.22,
        width * 1.22,
        width * 1.22,
        heavy ? zinc : metal,
        F.Steel,
        0,
        0.785,
        0.785,
      );
      if (open && heavy)
        for (const height of [0.31, 1.86]) {
          m.box(x, y(height), z, 0.144, 0.12, 0.155, zinc, F.Steel);
        }
    }
  }
}

// Along the road, the white line is the top of a raised stone kerb.
// Keep the pedestrian crossing flush, tapering the median to its painted
// outline beyond the approach. Use a closed strip, including the ends.
function kerb(m: Model, line: Point[], median = false) {
  const section = line.map((q, i) => {
    const a = line[Math.max(0, i - 1)]!,
      b = line[Math.min(i + 1, line.length - 1)]!;
    const dx = b.x - a.x,
      dz = b.z - a.z,
      n = Math.hypot(dx, dz);
    const height = median ? 0.118 * Math.min(1, i / 3, (line.length - 1 - i) / 3) + 0.012 : 0.089;
    const point = (d: number, h: number): XYZ => [q.x + (dz * d) / n, y(h), q.z - (dx * d) / n];
    return [
      point(0.115, -0.017),
      point(0.115, height - 0.023),
      point(0.089, height),
      point(-0.089, height),
      point(-0.115, height - 0.023),
      point(-0.115, -0.017),
    ];
  });
  for (let i = 1; i < section.length; i++) {
    const a = section[i - 1]!,
      b = section[i]!;
    for (let j = 0; j < 5; j++)
      m.quad(
        a[j + 1]!,
        b[j + 1]!,
        b[j]!,
        a[j]!,
        j === 2 ? (i % 3 ? ivory : marble) : j === 1 || j === 3 ? marble : concrete,
        F.Granite,
      );
  }
  for (const side of [-1, 1]) {
    const row = side < 0 ? section[0]! : section.at(-1)!;
    const [a, b, c, d, e, f] = side > 0 ? row : row.slice().reverse();
    m.quad(a!, b!, e!, f!, concrete, F.Granite);
    m.quad(b!, c!, d!, e!, marble, F.Granite);
  }
}

export function gatehouses(m: Model) {
  m.site("gate");
  m.frame(gate);
  for (const s of [-1, 1]) {
    pavilion(m, s);
    // The black iron leaves are parked on their hinges, parallel with the
    // direction of travel. Keep the centre open for walking and cycling.
    fence(m, s, port + 0.62, house - base / 2);
    fence(m, s, house + base / 2, wallEnd);
    fence(m, s, 1.366, reach, true);
    const x = s * port;
    m.tier(0);
    m.place("kerb", x, y(0.114), 0, 1.39, 0.239, 2.91, concrete, F.Granite);
    // The ironwork is open above the dark lower panel. Leave the slot
    // clear through both sides of the frame, as in the reverse view in tour 5.
    m.box(x, y(0.677), 0, 1.14, 0.879, 2.54, metal, F.Steel);
    m.box(x, y(2.092), 0, 1.14, 0.346, 2.54, windowBlue, F.Glass);
    m.box(x, y(2.36), 0, 1.34, 0.176, 2.85, metal, F.Steel);
    m.box(x, y(2.476), 0, 1.26, 0.067, 2.73, [0x546774, 0x42617f], F.Steel);
    m.tier(1);
    for (const a of [-1, 1]) {
      for (const b of [-1, 0, 1]) {
        const px = x + a * 0.565,
          z = b * 1.244;
        m.box(px, y(1.38), z, 0.11, 2.34, 0.12, metal, F.Steel);
        if (b === 0) continue;
        m.box(px, y(2.589), z, 0.17, 0.092, 0.17, metal, F.Steel);
        m.box(px, y(2.694), z, 0.058, 0.169, 0.058, zinc, F.Steel);
        m.box(px, y(2.81), z, 0.143, 0.143, 0.143, metal, F.Steel, 0, 0.785, 0.785);
        m.tier(2);
        m.box(px, y(0.71), b * 0.625, 0.058, 0.532, 1.064, 0x384045, F.Steel);
        m.box(px, y(1.52), b * 0.625, 0.046, 0.81, 0.048, metal, F.Steel);
        m.tier(1);
      }
      m.box(x, y(1.52), a * 1.244, 0.048, 0.81, 0.046, metal, F.Steel);
      m.box(x, y(0.71), a * 1.271, 0.885, 0.531, 0.04, 0x384045, F.Steel);
    }
    for (const h of [0.34, 1.11, 1.93, 2.211])
      m.box(x, y(h), 0, 1.246, 0.073, 2.646, metal, F.Steel);
    m.column(s * post, y(3.834), -3.41, 0.114, 7.68, zinc, F.Steel, "pole");
    m.column(s * post, y(0.46), -3.41, 0.268, 0.92, metal, F.Steel, "pole");
    m.beam([s * post, y(7.61), -3.41], [s * (post + 0.77), y(7.75), -3.41], 0.079, zinc);
    m.box(s * (post + 0.86), y(7.765), -3.41, 0.69, 0.114, 0.26, metal, F.Steel);
    m.box(s * (post + 0.86), y(7.701), -3.41, 0.61, 0.04, 0.202, 0xfff0dc, F.Light);
  }
  m.frame();
  m.tier(1);
  for (const line of [nose, ...kerbReturns]) kerb(m, line);
  for (const { line } of medianEnds) kerb(m, line, true);
  m.frame(nameStone);
  m.place("drum", 0, y(0.144), 0, 8.92, 0.319, 5.68, [0x998775, 0x897563], F.Granite);
  m.place("drum", 0, y(0.295), 0, 8.41, 0.091, 5.2, [0x506933, 0x597267], F.Turf);
  m.place("kerb", 0, y(0.449), 0, 6.38, 0.261, 1.284, lead, F.Granite);
  m.place("cap", 0, y(1.155), 0, 6.24, 1.21, 0.86, [0x585251, 0x666b69], F.Granite);
  m.place("kerb", 0, y(1.788), 0, 6.32, 0.106, 0.963, edge, F.Granite);
  m.tier(1);
  for (let i = 0; i < 56; i++) {
    const a = (i * Math.PI) / 28;
    m.box(
      4.26 * Math.sin(a),
      y(0.318),
      2.695 * Math.cos(a),
      i % 2 ? 0.56 : 0.46,
      0.042,
      0.32,
      marble,
      F.Granite,
      Math.atan2(2.695 * Math.sin(a), 4.26 * Math.cos(a)),
    );
  }
  m.tier(0);
}
