import {
  Model,
  Finish as F,
  wall,
  ivory,
  edge,
  marble,
  pane,
  cavity,
  tile,
  red,
  frames,
  concrete,
  type Paint,
} from "./kit";
import {
  blocks,
  library,
  offset,
  canopy,
  hallBand,
  hallCurtain,
  porticoColumns,
  vestibuleJamb,
  foyer,
  gallery,
  type Pose,
  type XYZ,
  type UV,
} from "./survey";

const half = Math.PI / 2;
const limestone: Paint = [0xeae0cf, 0xb6b4bd];
const exterior: Paint = [0xf0ebdd, 0xdedce3];
const soffit: Paint = [0x563326, 0x442428];

// All four outward frames place their front at z=0. The public arcades are
// open through the full wall depth, with a recessed glazed circulation lobby.
function faces(base: Pose, w: number, d: number) {
  return [
    offset(base, 0, d / 2),
    offset(base, w / 2, 0, half),
    offset(base, 0, -d / 2, Math.PI),
    offset(base, -w / 2, 0, -half),
  ];
}
// Recessed glazing is protected from the sky by an arcade or a deep reveal.
const sheltered: Paint = [0x252927, 0x344352];

const roofSegments = 18;
function roofHeight(base: number, top: number, u: number, v: number, rise: number, inside = false) {
  return (
    base + (top - base) * v + rise * Math.pow(u, 8) - (inside ? 0.16 : 0.4) * Math.sin(Math.PI * v)
  );
}

// A tapered roof course, with separate upper and lower faces and an eave return.
export function roofBand(
  m: Model,
  f: Pose,
  w: number,
  d: number,
  iw: number,
  id: number,
  base: number,
  top: number,
  color: Paint = tile,
  inside = false,
  rise?: number,
) {
  const sides = faces(f, w, d);
  for (let side = 0; side < 4; side++) {
    const a = (side % 2 ? d : w) / 2,
      b = (side % 2 ? id : iw) / 2,
      depth = ((side % 2 ? w : d) - (side % 2 ? iw : id)) / 2;
    m.frame(sides[side]);
    const segments = roofSegments;
    const sample = (u: number, v: number, bottom = 0): XYZ => [
      u * (a + (b - a) * v),
      roofHeight(base, top, u, v, rise ?? (inside ? 0.188 : 0.47), inside) + bottom,
      -v * depth,
    ];
    for (let i = 0; i < segments; i++) {
      const l = (2 * i) / segments - 1,
        r = (2 * (i + 1)) / segments - 1;
      for (let j = 0; j < 4; j++) {
        const t = j / 4,
          s = t + 0.25;
        m.quad(sample(l, t), sample(r, t), sample(r, s), sample(l, s), color, F.Tile);
        if (!inside)
          m.quad(
            sample(l, s, -0.19),
            sample(r, s, -0.19),
            sample(r, t, -0.19),
            sample(l, t, -0.19),
            soffit,
            F.Wood,
          );
      }
      // Wrap the edge of each projecting A3 eave with a narrow metal drip.
      if (rise && !inside) {
        m.quad(
          sample(l, 0, -0.32),
          sample(r, 0, -0.32),
          sample(r, 0, -0.083),
          sample(l, 0, -0.083),
          soffit,
          F.Wood,
        );
        m.quad(
          sample(l, 0, -0.083),
          sample(r, 0, -0.083),
          sample(r, 0),
          sample(l, 0),
          edge,
          F.Steel,
        );
      } else
        m.quad(
          sample(l, 0, -0.19),
          sample(r, 0, -0.19),
          sample(r, 0),
          sample(l, 0),
          inside ? edge : soffit,
          F.Wood,
        );
    }
  }
}

// The lowest two rows share one continuous pane in the inner three
// bays. The lower row is shortened by the projecting arcade cornice.
// A common set of datums carries the light bands around the open corners.
const hallRows = [
  [10.63, 13.01],
  [14.94, 17.92],
  [19.7, 22.89],
  [24.42, 27.48],
  [29.06, 32.13],
  [33.68, 36.54],
] as const;
const chalk: Paint = [0xcacaca, 0xb3b1b5];
const lacquer: Paint = [0xac4736, 0x962920];
const darkFrame: Paint = [0x211c1e, 0x3f3d40];

// A paired casement, including the deep head visible from the forecourt.
function hallWindow(m: Model, x: number, w: number, low: number, high: number) {
  const h = high - low,
    mid = (low + high) / 2;
  m.box(x, mid, -0.59, w, h + 0.06, 0.12, sheltered, F.RecessedGlass);
  m.tier(1);
  m.box(x, mid, -0.342, 0.239, h, 0.394, lacquer, F.Steel);
  m.box(x, high - 0.098, -0.357, w, 0.196, 0.52, soffit, F.Wood);
  m.tier(2);
  const split = high - 1.14;
  m.box(x, split, -0.479, w, 0.082, 0.128, darkFrame, F.Steel);
  if (h > 4) m.box(x, low + 2.22, -0.479, w, 0.082, 0.128, darkFrame, F.Steel);
  for (const s of [-1, 1])
    m.box(x + s * w * 0.236, mid, -0.491, 0.065, h, 0.095, darkFrame, F.Steel);
  m.box(x, low + 0.026, -0.33, w, 0.103, 0.57, edge, F.Granite);
  m.tier(0);
}

// The glazed circulation wall is behind the arch, with slim black rails
// as seen from inside the foyer. Join consecutive panels at the pier axis.
function arcadeWindow(m: Model, x: number, w: number) {
  m.box(x, 4.07, -3.25, w, 8.14, 0.12, [0x101316, 0x344352], F.RecessedGlass);
  m.box(x, 3.42, -3.12, w, 0.33, 0.142, darkFrame, F.Steel);
  m.tier(1);
  for (const y of [2.51, 5.83]) m.box(x, y, -3.128, w, 0.113, 0.133, darkFrame, F.Steel);
  for (const k of [-1, 1])
    m.box(x + (k * w) / 6, 4.07, -3.141, 0.093, 8.14, 0.162, darkFrame, F.Steel);
  m.tier(0);
}

// Seven segmental heads continue over the recess above the roundel.
// The wide middle light is twice the pitch of the flanking lights.
function clerestory(m: Model, halfSpan: number) {
  const step = halfSpan / 4;
  m.box(0, 36.45, -3.11, halfSpan * 2, 6.39, 0.25, [0x191d21, 0x344352], F.RecessedGlass);
  m.box(0, 33.27, -1.95, halfSpan * 2, 0.236, 4.21, edge, F.Granite);
  m.box(0, 39.37, -2.71, halfSpan * 2, 1.63, 2.87, soffit, F.Wood);
  m.box(0, 35.41, -2.901, halfSpan * 2, 0.114, 0.24, darkFrame, F.Steel);
  for (let i = -3; i <= 3; i++) {
    const mid = (i + 0.5 * Math.sign(i)) * step,
      width = i ? step : 2 * step;
    m.place(
      "lintel",
      mid,
      38.11,
      -2.63,
      width,
      i ? 1.08 : 1.51,
      0.84,
      [0x504a49, 0xb3b1b5],
      F.Granite,
    );
    if (i) m.box(i * step, 35.56, -2.62, 0.19, 4.55, 0.855, darkFrame, F.Wood);
    m.tier(1);
    m.box(mid, 35.62, -2.89, 0.083, 4.87, 0.234, darkFrame, F.Steel);
    m.tier(0);
  }
}

function libraryFace(m: Model, f: Pose, index: number) {
  const span = index % 2 ? 61.8 : 66.6,
    n = index % 2 ? 14 : 15,
    b = span / n,
    front = index === 0;
  m.frame(f);
  // Ground-storey architrave, three-dimensional reveals and daylight behind the arches.
  const side = index === 1 ? -1 : index === 3 ? 1 : 0;
  if (front) {
    // A full-height core here would mask the garden through the galleries.
    // Terminate the upper windows’ dark backing inside the suspended
    // ceiling. A flush underside flickers through the pale soffit.
    for (const s of [-1, 1]) {
      const h = 9.2 - (foyer.ceiling + 0.09);
      m.box(
        (s * (gallery.end + foyer.wall)) / 2,
        9.2 - h / 2,
        -3.55,
        gallery.end - foyer.wall,
        h,
        0.5,
        cavity,
      );
    }
  } else {
    // End the dark window backer inside the stone return. If its cut
    // matches the front of that wall it flickers through the stone.
    const cut = side ? -gallery.back - 3.4 + 0.12 : 0;
    m.box((-side * cut) / 2, 4.6, -3.55, span - 6.8 - cut, 9.2, 0.5, cavity);
  }
  m.box(0, 9, -2.3, span, 1.13, 5.14, marble, F.Granite);
  const gap = front ? 1.5 * b : 0;
  for (const s of [-1, 1]) {
    const w = span / 2 - gap,
      x = s * (gap + w / 2);
    m.box(x, 9.87, -0.39, w, 1.19, 1.72, marble, F.Granite);
    m.box(x, 10.38, 0.105, w, 0.214, 0.9, edge, F.Granite);
    m.box(x, 10.52, 0.12, w, 0.106, 0.96, limestone);
  }
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * b;
    if (!front || Math.abs(x) > 7) {
      m.place("arcade", x, 4.61, -0.46, b, 9.22, 0.92, marble, F.Granite);
      m.tier(1);
      m.place("arch", x, 6.1, 0.037, b * 0.756, 1.76, 0.145, limestone, F.Granite);
      m.tier(0);
    } else {
      m.box(x, 8.28, -0.42, b, 1.95, 0.82, marble, F.Granite);
    }
    if (Math.abs(x) < span / 2 - 3 && (!front || Math.abs(x) > 6)) {
      if (front) {
        if (Math.abs(x) < gallery.end) {
          // The opaque lower pane is replaced with the transparent one
          // only after the nearby hall, lights and furniture are ready.
          const floor = foyer.ceiling;
          const head = floor + 0.04; // Inside the transom, clear of the ceiling.
          m.frame(f, "A3 shell");
          m.box(
            x,
            floor / 2,
            gallery.front - 0.06,
            b,
            floor,
            0.12,
            [0x101316, 0x344352],
            F.RecessedGlass,
          );
          m.frame(f);
          m.box(
            x,
            (head + 8.14) / 2,
            gallery.front - 0.06,
            b,
            8.14 - head,
            0.12,
            [0x101316, 0x344352],
            F.RecessedGlass,
          );
          for (const y of [floor, floor + 1.52, 3.13])
            m.box(x, y, -3.12, b, y === floor ? 0.33 : 0.113, 0.142, darkFrame, F.Steel);
          for (const k of [-1, 1])
            m.box(x + (k * b) / 6, 4.07, -3.141, 0.093, 8.14, 0.162, darkFrame, F.Steel);
          m.box(x + (Math.sign(x) * b) / 2, 4.07, -3.141, 0.096, 8.14, 0.162, darkFrame, F.Steel);
        }
      } else if (!side || x * side < span / 2 + gallery.back) arcadeWindow(m, x, b);
      m.tier(1);
      m.box(x, 7.98, 0.011, b, 0.162, 0.094, darkFrame, F.Steel);
      m.tier(0);
    }
  }
  for (let i = 0; i <= n; i++) {
    const x = (i - n / 2) * b;
    if (front && Math.abs(x) < 6) continue;
    m.box(x, 4.82, -0.32, 1.33, 9.64, 1.14, marble, F.Granite);
    m.place("kerb", x, 0.22, -0.32, 1.6, 0.44, 1.28, edge, F.Granite);
    m.box(x, 9.42, -0.32, 1.52, 0.36, 1.25, limestone);
    m.tier(2);
    m.box(x, 0.49, -0.32, 1.53, 0.112, 1.22, limestone, F.Granite);
    m.box(x, 8.87, 0.26, 1.38, 0.085, 0.14, edge);
    m.tier(0);
  }
  const count = index % 2 ? 4 : 5,
    inner = 4.81,
    outer = span / 2 - 5.62,
    pitch = (outer - inner) / count;
  for (const sign of [-1, 1]) {
    const returnWidth = span / 2 - outer;
    // Each pair of corner galleries shares one pier and one hip cap.
    const corner = sign * (span / 2 - 0.93);
    if (index % 2 === 0) {
      m.box(corner, 19.68, -0.93, 1.84, 18.76, 1.84, wall);
      m.place("hip", corner, 29.54, -0.93, 2.94, 0.96, 2.94, tile, F.Tile);
      m.box(corner, 29.09, -0.93, 2.35, 0.243, 2.35, ivory);
    }
    m.box(sign * (outer - 0.21), 24.95, -2.87, 0.4, 29.02, 5.42, edge);
    for (let j = 1; j <= 4; j++) {
      const high = hallRows[j]![0],
        low = hallRows[j - 1]![1];
      const run = index % 2 ? returnWidth - 2.42 : returnWidth;
      m.box(sign * (outer + run / 2), (low + high) / 2, -1.21, run, high - low, 2.42, chalk);
    }
    for (let i = 0; i <= count; i++) {
      const x = sign * (inner + i * pitch);
      // The short pair beside the arch ends one floor below the outer bays.
      const crest = i === 0 ? 34.12 : 39.42;
      m.box(x, (crest + 9.5) / 2, -0.43, 1.29, crest - 9.5, 1.49, [0xebe1d9, 0xdedce3]);
      m.box(x, crest, -0.43, 1.56, 0.48, 1.82, ivory);
      m.tier(2);
      for (let j = 1; j < 6; j++) m.box(x, hallRows[j]![0] - 0.46, 0.319, 1.16, 0.036, 0.018, edge);
      m.tier(0);
      if (i === count) continue;
      const mid = x + sign * pitch * 0.5;
      const levels = i === 0 ? 5 : 6,
        cap = i === 0 ? 33.35 : 37.68;
      m.box(mid, (10 + cap) / 2, -1.46, pitch, cap - 10, 0.44, cavity);
      for (let j = 0; j < levels; j++) {
        if (i < 3 && j === 0) continue;
        const low = hallRows[i < 3 && j === 1 ? 0 : j]![0],
          high = hallRows[j]![1];
        hallWindow(m, mid, pitch - 0.96, low, high);
        const top = j + 1 === levels ? cap : hallRows[j + 1]![0];
        m.box(mid, (high + top) / 2, -0.65, pitch, top - high, 1.06, chalk);
      }
      if (i > 0) {
        m.box(mid, 38.43, -1.17, pitch, 1.56, 2.22, wall);
        m.box(mid, 39.29, -0.2, pitch, 0.22, 0.63, ivory);
        m.box(mid, 38.98, -2.94, pitch, 0.61, 4.28, concrete, F.Slate);
      }
    }
  }
  clerestory(m, inner + pitch);
  // Tall arched void framing the glazed atrium.
  const width = inner * 2;
  m.box(0, 21.41, -4.93, width + 0.47, 24.4, 0.65, cavity);
  const { bay, sill, face } = hallCurtain;
  m.box(0, 21.46, face - 0.12, width + 0.1, 24.4, 0.24, [0x32464a, 0x344352], F.AtriumGlass);
  for (const s of [-1, 1]) m.box(s * (inner - 0.14), 21.46, -2.42, 0.46, 24.4, 4.21, edge);
  // The roundel sits between the arch and the clerestory sill.
  m.box(0, 32.97, -2.33, width, 0.93, 4.8, limestone);
  m.place("lintel", 0, 30.92, -2.33, width, 3.22, 4.8, marble);
  m.place("lintel", 0, 31.15, 0.124, width, 2.78, 0.163, limestone);
  m.box(0, 10.56, -2.37, width, 1.45, 4.78, wall);
  m.box(0, 18.47, -0.35, width, 1.66, 0.74, wall);
  // The continuous vertical caps stand proud of the horizontal rails.
  // Seat both against the glass, keeping their outer faces distinct.
  for (let i = -4; i <= 4; i++)
    m.box(i * bay, 21.41, face + 0.083, 0.073, 24.32, 0.17, darkFrame, F.Steel);
  for (let i = 0; i < 20; i++)
    m.box(0, sill + i * bay, face + 0.058, width, 0.061, 0.12, darkFrame, F.Steel);
  m.place("column", 0, 32.34, 0.18, 1.78, 0.21, 1.78, 0x201a18, F.Bronze, 0, half);
  m.tier(1);
  m.place("annulus", 0, 32.34, 0.301, 1.67, 0.084, 1.67, [0x4b3c28, 0x4b3937], F.Bronze, 0, half);
  m.tier(0);
}

// Follow one course of the swept tiles all the way around the lantern.
// Each elevation owns its left corner and meets the next at the right.
function lantern(
  m: Model,
  w: number,
  d: number,
  iw: number,
  id: number,
  base: number,
  top: number,
  rise: number,
  floor: number,
  t: number,
) {
  roofBand(m, library, w, d, iw, id, base, top, tile, false, rise);
  const width = w + (iw - w) * t,
    depth = d + (id - d) * t;
  const head = (u: number) => roofHeight(base, top, u, t, rise);
  for (const [i, f] of faces(library, width, depth).entries()) {
    m.frame(f);
    const span = i % 2 ? depth : width,
      h = head(0) - floor;
    m.box(0, floor + h / 2, -1.46, span - 2.72, h, 0.26, sheltered, F.RecessedGlass);
    // Close the splayed soffit between the glass and the lifted hips.
    // At both ends the mitre meets the return on the adjoining wall.
    const glass = (u: number): XYZ => [u * (span / 2 - 1.36), head(0) - 0.08, -1.36];
    const eave = (u: number): XYZ => [u * (span / 2 - 0.18), head(u), -0.18];
    for (let j = 0; j < roofSegments; j++) {
      const u = (2 * j) / roofSegments - 1,
        v = (2 * (j + 1)) / roofSegments - 1;
      m.quad(glass(u), glass(v), eave(v), eave(u), soffit, F.Wood);
    }
    // The purlin is almost level over the central two-thirds of this
    // course. Subdivide toward the pronounced rise at either end.
    const stations = [-1, -8 / 9, -7 / 9, -5 / 9, 5 / 9, 7 / 9, 8 / 9, 1];
    for (let j = 1; j < stations.length; j++) {
      const u = stations[j - 1]!,
        v = stations[j]!;
      m.beam(
        [(u * span) / 2, head(u) - 0.565, 0],
        [(v * span) / 2, head(v) - 0.565, 0],
        0.51,
        soffit,
        F.Wood,
        "masonry",
        0.31,
      );
    }
    const count = Math.round(span / 2.6);
    for (let j = 0; j < count; j++) {
      const u = (2 * j) / count - 1,
        x = (u * span) / 2,
        y = head(u);
      m.column(x, (floor + y - 0.39) / 2, 0, 0.421, y - 0.39 - floor, red, F.Wood, "pole");
      m.tier(1);
      m.box(x, y - 0.76, -0.12, 0.64, 0.53, 0.89, soffit, F.Wood);
      m.tier(0);
    }
  }
}

// A3 entrance shell. The glazed leaves and the lit reception are loaded
// together for visitors approaching this side of the building.
function vestibule(m: Model) {
  m.frame();
  m.box(0, -0.06, -7.52, 2 * gallery.end, 0.16, 15.5, marble, F.Granite);
  m.box(0, 6.88, -8.11, 2 * gallery.end, 0.32, 12.81, marble);
  m.box(0, 3.52, -14.29, 2 * gallery.end, 7.04, 0.44, [0x30343a, 0x8b898f], F.Granite);
  for (const s of [-1, 1]) {
    // The ends face the second arch in the side elevation. Cut the
    // return and the backing as well, so the exterior is really visible.
    const { end, front, axis, back, jamb } = gallery;
    const x = s * end,
      width = 2 * (axis - back);
    m.box(s * foyer.wall, 3.52, -3.082, 0.52, 7.04, 0.422, marble, F.Granite);
    m.box(
      x,
      4.2,
      (front + axis + width / 2) / 2,
      jamb,
      8.4,
      front - axis - width / 2,
      marble,
      F.Granite,
    );
    m.box(x, 4.2, (back - 14.4) / 2, jamb, 8.4, 14.4 + back, marble, F.Granite);
    m.place(
      "arcade",
      x,
      foyer.ceiling / 2,
      axis,
      width,
      foyer.ceiling,
      jamb,
      marble,
      F.Granite,
      half,
    );
    m.box(x, (foyer.ceiling + 8.4) / 2, axis, jamb, 8.4 - foyer.ceiling, width, marble, F.Granite);
    m.box(x, 0.49, axis, jamb, 0.98, width * 0.699, marble, F.Granite);
    m.box(x, 1.02, axis, jamb + 0.12, 0.08, width * 0.72, edge, F.Granite);
    // Recess the rear of the corner portico to the next full side bay.
    m.box((s * (30.11 + end)) / 2, 4.21, back - 0.24, 30.11 - end, 8.42, 0.48, marble, F.Granite);
    m.box((s * (33.3 + end)) / 2, -0.062, back / 2, 33.3 - end, 0.164, -back, marble, F.Granite);
    m.box(
      (s * (30.12 + end)) / 2,
      8.48,
      (back + front) / 2,
      30.12 - end,
      0.22,
      front - back,
      marble,
      F.Granite,
    );
    // Continue the dark entrance jamb up to the first arcade light.
    m.box(
      (s * (1.5 * 4.44 + foyer.wall)) / 2,
      4.07,
      -3.14,
      1.5 * 4.44 - foyer.wall,
      8.14,
      0.17,
      darkFrame,
      F.Steel,
    );
    // Stone-faced returns enclose the recessed sliding entrance. Keep the
    // walkway behind the front piers open on either side of the new jambs.
    const j = vestibuleJamb;
    m.box(s * j.x, j.h / 2, j.z, j.w - 0.13, j.h, j.d - 0.16, marble, F.Granite);
    m.box(s * j.x, 0.158, j.z, j.w, 0.316, j.d, edge, F.Granite);
    m.box(s * 4.08, 0.08, -2.935, 4.92, 0.161, 0.154, frames, F.Steel);
    m.box(s * 1.69, 1.64, -2.935, 0.12, 3.28, 0.154, frames, F.Steel);
    m.box(s * 1.1, 6.69, -8.61, 0.157, 0.08, 8.6, [0xffffdf, 0x918b85], F.Light);
    for (let i = 0; i < 4; i++) {
      m.box(s * (1.84 + i * 1.44), 3.25, -2.935, 0.093, 6.48, 0.154, frames, F.Steel);
      m.box(s * 4.27, 6.68, -4.17 - i * 2.7, 1.42, 0.069, 0.24, 0xfff4cc, F.Light);
    }
    m.box(s * 5.41, 1.31, -0.44, 0.29, 2.62, 1.07, edge, F.Steel);
    m.box(s * 5.42, 2.56, -0.44, 0.42, 0.24, 1.17, 0x6b4735, F.Steel);
  }
  for (const h of [3.2, 4.94, 6.61]) m.box(0, h, -3.01, 13.4, 0.161, 0.24, frames, F.Steel);
  m.box(0, 5.82, -3.13, 13.28, 1.67, 0.23, sheltered, F.RecessedGlass);
  m.box(0, 3.99, -3.19, 4.09, 1.38, 0.12, sheltered, F.RecessedGlass);
  m.box(0, 0.039, -2.25, 3.6, 0.032, 1.49, 0x514943, F.Slate);
  m.box(0, 0.039, -3.2, 13.55, 0.064, 0.37, edge, F.Steel);
}

export function mainHall(m: Model) {
  const front = faces(library, 66.6, 61.8);
  front.forEach((p, i) => libraryFace(m, p, i));
  m.frame();
  // The six free-standing columns frame a double-width central entrance.
  for (const s of [-1, 1])
    for (const column of porticoColumns) {
      const x = s * column.x,
        z = column.z;
      m.place("kerb", x, 0.18, z, 1.68, 0.36, 1.68, marble, F.Granite);
      m.column(x, 0.68, z, 1.56, 0.64, marble, F.Granite, "foot");
      m.column(x, 6.46, z, 1.27, 10.96, limestone);
      m.column(x, 12.18, z, 1.68, 0.74, marble, F.Granite, "capital");
      m.tier(2);
      for (let i = 1; i < 13; i++) m.column(x, 1 + i * 0.87, z, 1.279, 0.011, edge, F.Granite);
      m.tier(0);
    }
  // The canopy's coping, fascia and underside share each station. The
  // front bows forward above the column axes, terminating back at the wall.
  const section = [
    [-0.62, canopy.underside],
    [0, canopy.underside],
    [0.064, 12.61],
    [0.064, 12.74],
    [0.011, 12.76],
    [0.011, 13.96],
    [0.18, 14.02],
    [0.18, 14.16],
    [0.1, 14.21],
    [-0.62, 14.21],
  ] as const;
  const fascia: Paint = [0x978979, 0xc0bdba];
  const course = [
    limestone,
    edge,
    limestone,
    fascia,
    fascia,
    edge,
    marble,
    ivory,
    concrete,
  ] as const;
  const station = (x: number, k: number): XYZ => {
    const [depth, y] = section[k]!;
    return [
      x,
      y,
      k === 0 || k === section.length - 1 ? depth : canopy.depth - canopy.curve * x * x + depth,
    ];
  };
  const width = canopy.halfWidth / 18;
  for (let i = 0; i < 36; i++) {
    const x = (i - 18) * width;
    for (let j = 0; j < course.length; j++)
      m.quad(
        station(x, j),
        station(x + width, j),
        station(x + width, j + 1),
        station(x, j + 1),
        course[j]!,
        F.Granite,
      );
  }
  for (const s of [-1, 1]) {
    const point = (k: number) => station(s * canopy.halfWidth, k);
    for (let j = 1; j < section.length - 1; j++) {
      const a = point(0),
        b = point(j),
        c = point(j + 1);
      if (s < 0) m.face(a, b, c, marble, F.Granite);
      else m.face(a, c, b, marble, F.Granite);
    }
  }
  // The recessed name band is visible through the central span, well
  // behind the canopy. Deliberate expansion joints meet the jambs.
  const { y, face, pitch } = hallBand;
  m.box(0, y, face - 0.315, 13.18, 1.91, 0.63, [0xffebd8, 0xc0bdba], F.NameBand);
  m.tier(2);
  for (let i = -5; i <= 5; i++)
    m.box(i * pitch, y, face + 0.006, 0.017, 1.91, 0.019, edge, F.Granite);
  const lamp = canopy.lamp;
  for (const span of [-5, -3, -1, 1, 3, 5]) {
    const x = span * lamp.x;
    m.column(x, lamp.y + 0.032, lamp.z, 0.269, 0.047, frames, F.Steel, "pole");
    m.column(x, lamp.y, lamp.z, 0.196, 0.024, 0xfff3de, F.Light, "pole");
  }
  m.tier(0);
  vestibule(m);
  m.frame(library);
  m.box(0, 23.1, 0, 57, 29, 52, cavity);
  m.box(0, 38.31, 0, 57.2, 1.5, 52.6, concrete, F.Slate);
  m.box(0, 39.51, 0, 60.72, 1.18, 58.16, soffit, F.Wood);
  // Keep the two glazed lanterns recessed beneath the overhang. The
  // centre of the upper course falls away to a railed, open light court.
  m.box(0, 44.51, 0, 56, 0.94, 51.4, soffit, F.Wood);
  m.box(0, 45.72, 0, 55.2, 1.8, 52.9, cavity);
  m.box(0, 51.23, 0, 47.8, 0.7, 43.6, concrete, F.Slate);
  m.column(0, 51.89, 0, 15.92, 0.74, pane, F.Glass, "drum");
  m.column(0, 52.06, 0, 16.4, 0.28, edge, F.Steel, "annulus");
  m.tier(1);
  for (let j = -4; j <= 4; j++) {
    const d = j * 1.63,
      chord = 2 * Math.sqrt(64 - d * d);
    m.box(0, 52.274, d, chord, 0.057, 0.076, frames, F.Steel);
    m.box(d, 52.296, 0, 0.076, 0.082, chord, frames, F.Steel);
  }
  m.tier(0);
  lantern(m, 63.6, 61, 55.45, 53.1, 44.5, 46.65, 1.34, 40, 0.46);
  lantern(m, 56.65, 53.55, 38, 35.8, 50.22, 59.59, 1.15, 46.45, 0.115);
  roofBand(m, library, 38, 35.8, 19, 17.3, 59.59, 51.6, [0x9b3c20, 0x893c28], true, 1.15);
  for (const [i, f] of faces(library, 38, 35.8).entries()) {
    const w = i % 2 ? 35.8 : 38;
    m.frame(f);
    m.place("ridge", 0, 60.33, 0, w + 0.48, 2.66, 0.62, ivory);
    for (let j = -3; j <= 3; j++) m.box((j * w) / 8, 59.24, 0.05, 0.24, 1.46, 0.55, edge);
    for (const sign of [-1, 1]) {
      const a = sign * w * 0.48;
      m.beam([a, 60.32, 0.25], [a + sign * 1.13, 56.15, 3.61], 0.54, ivory, F.Plaster, "masonry");
      m.beam(
        [a + sign * 1.13, 56.15, 3.61],
        [a + sign * 2.36, 52.52, 6.95],
        0.54,
        ivory,
        F.Plaster,
        "masonry",
      );
    }
  }
  for (const [i, f] of faces(library, 18.64, 16.92).entries()) {
    const w = i % 2 ? 16.92 : 18.64;
    m.frame(f);
    m.tier(1);
    m.box(0, 52.57, 0, w + 0.11, 0.104, 0.118, ivory, F.Steel);
    for (let j = 0; j < 8; j++)
      m.box((j / 8 - 0.5) * w, 52.02, 0, 0.11, 1.13, 0.11, ivory, F.Steel);
    m.tier(0);
  }
}

// Each of the four upturned gables terminates at the centre of a wall.
// Roof sheets fan into a concave ridge over a real open light court.
function sweptRoof(m: Model, base: Pose, w: number, d: number, y: number) {
  m.frame(base);
  const a = w / 2,
    b = d / 2;
  const courses = [0, 0.072, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      // Each mirrored quadrant has an upward tile face and an inward
      // return, even when viewed in single-sided clay from the light court.
      const sheet = (a: XYZ, b: XYZ, c: XYZ, d: XYZ, paint: Paint, finish: F) => {
        if (sx === sz) m.quad(d, c, b, a, paint, finish);
        else m.quad(a, b, c, d, paint, finish);
      };
      // Each successive ring shrinks about the corner pavilion. Its ends
      // sit inside the two gable copings. The lower edge clears the deck.
      const descent = (v: number) => v * (9.51 - 0.94 * v);
      const course = (t: number, v: number): UV => [
        sx === sz ? t : 1 - t,
        1 - descent(v) / descent(1),
      ];
      const point = (t: number, v: number, drop = 0): XYZ => {
        const angle = t * half,
          round = Math.sin(t * Math.PI);
        const fall = descent(v);
        const radius = (1 - (fall * 0.682) / 10.75) * (1 - (0.084 - 0.05 * v) * round);
        const seat = 0.41 * (1 - round);
        return [
          sx * (a * (1 - Math.cos(angle) * radius) - t * seat),
          y + 10.66 - fall - (0.04 + 0.24 * v) * round - drop,
          sz * (b * (1 - Math.sin(angle) * radius) - (1 - t) * seat),
        ];
      };
      const inner = (t: number): XYZ => {
        const [x, , z] = point(t, 0);
        return [x, 23.4, z];
      };
      const enamel: Paint = [0xf4eee4, 0xf9f8fe];
      const screen: Paint = [0x48566a, 0x7a7475];
      // Trim the deck to the curved screen. The square terraces have
      // no projecting corners inside the court. Its lower slab is continuous.
      const deck = 25.51;
      const panel = (a: XYZ, b: XYZ, c: XYZ, color: Paint, upper = true) => {
        if ((sx === sz) !== upper) m.face(a, b, c, color, F.RoofDeck);
        else m.face(c, b, a, color, F.RoofDeck);
      };
      const rim = (t: number, h: number): XYZ => {
        const [x, , z] = point(t, 0);
        return [x, h, z];
      };
      const corner = (h: number): XYZ => [sx * (a - 0.63), h, sz * (b - 0.63)];
      const shell = 0.216;
      for (let i = 0; i < 24; i++) {
        const l = i / 24,
          r = (i + 1) / 24;
        for (let j = 1; j < courses.length; j++) {
          const p = courses[j - 1]!,
            q = courses[j]!;
          const face: [XYZ, XYZ, XYZ, XYZ] = [point(l, p), point(r, p), point(r, q), point(l, q)];
          if (j === 1) sheet(...face, soffit, F.Wood);
          else {
            const edges: [UV, UV, UV, UV] = [
              course(l, p),
              course(r, p),
              course(r, q),
              course(l, q),
            ];
            if (sx === sz) {
              face.reverse();
              edges.reverse();
            }
            m.quad(...face, tile, F.Tile, edges);
          }
          sheet(
            point(l, q, shell),
            point(r, q, shell),
            point(r, p, shell),
            point(l, p, shell),
            soffit,
            F.Wood,
          );
        }
        const topL = point(l, 0),
          topR = point(r, 0);
        if (sx === sz)
          m.quad(topR, inner(r), inner(l), topL, screen, F.RoofScreen, [
            [r, 1],
            [r, 0],
            [l, 0],
            [l, 1],
          ]);
        else
          m.quad(topL, inner(l), inner(r), topR, screen, F.RoofScreen, [
            [l, 1],
            [l, 0],
            [r, 0],
            [r, 1],
          ]);
        panel(corner(deck), rim(l, deck), rim(r, deck), [0x645f5b, 0x564f4a]);
        panel(corner(deck - 0.38), rim(l, deck - 0.38), rim(r, deck - 0.38), soffit, false);
        panel([0, 23.62, 0], rim(r, 23.62), rim(l, 23.62), [0x706a63, 0x484040]);
        sheet(point(l, 1), point(r, 1), point(r, 1, shell), point(l, 1, shell), red, F.Wood);
        m.beam(point(l, 0), point(r, 0), 0.56, enamel, F.Coping);
        m.tier(1);
        m.beam(point(l, 0, -0.625), point(r, 0, -0.625), 0.154, enamel, F.Coping, "masonry");
        if (i > 0 && i % 3 === 0)
          m.beam(point(l, 0), point(l, 0, -0.625), 0.144, enamel, F.Coping, "masonry");
        if (i > 0 && i % 6 === 0) {
          const [x, , z] = inner(l);
          m.beam([x, 23.43, z], point(l, 0), 0.265, [0x99a0a4, 0x8a8283], F.Steel, "masonry");
        }
        m.tier(0);
        m.beam(point(l, 1, shell), point(r, 1, shell), 0.25, soffit, F.Wood);
      }
      // Two concrete uprights under each eave bridge the open terrace.
      for (const k of [7, 17]) {
        const [x, head, z] = point(k / 24, 0.955, shell);

        m.column(x, (deck + head) / 2, z, 0.29, head - deck + 0.06, ivory, F.Granite, "pole");
        m.box(x, head - 0.17, z, 0.51, 0.26, 0.51, edge, F.Granite);
        m.box(x, deck + 0.13, z, 0.48, 0.28, 0.48, concrete, F.Granite);
      }
      const x = sx * (a - 2.17),
        z = sz * (b - 2.17);
      m.place("hip", x, y + 3.14, z, 5.46, 1.74, 5.46, tile, F.Tile);
      m.box(x, y + 4, z, 0.42, 0.72, 0.42, ivory);
      m.box(x, y - 0.24, z, 4.34, 0.41, 4.34, wall);
      m.box(x, y + 2.25, z, 5.21, 0.33, 5.21, soffit, F.Wood);
      m.box(x, y + 1.9, z, 4.47, 0.42, 4.47, soffit, F.Wood);
      m.tier(1);
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          const u = x + i * 1.82,
            v = z + j * 1.82;
          m.box(u, y + 1.7, v, 1.06, 0.29, 1.06, soffit, F.Wood);
          m.box(u, y + 1.46, v, 0.7, 0.22, 0.7, red, F.Wood);
          m.box(u, y + 0.117, v, 0.56, 0.323, 0.56, edge, F.Granite);
        }
      for (const i of [-1, 1]) {
        m.box(x, y + 1.41, z + i * 1.82, 3.67, 0.18, 0.19, soffit, F.Wood);
        m.box(x + i * 1.82, y + 1.41, z, 0.19, 0.18, 3.67, soffit, F.Wood);
      }
      m.tier(0);
      for (const i of [-1, 1])
        for (const j of [-1, 1])
          m.column(x + i * 1.82, y + 1.16, z + j * 1.82, 0.33, 2.38, red, F.Wood, "pole");
    }
}

// A centre opening and four wider segmental heads to either side. The
// portico jambs keep the survey's 2.41 m axes, including on the returns.
function wingArcade(m: Model, w: number, ownsCorners: boolean) {
  const run = w / 2 - 0.58 - 2.41,
    pitch = run / 4;
  m.box(0, 4.92, -1.08, w + (ownsCorners ? 0.43 : -4.75), 0.42, 2.59, limestone, F.Granite);
  for (const s of [-1, 1]) {
    m.place("kerb", s * 2.41, 2.54, 0.74, 0.81, 5.08, 2.43, marble, F.Granite);
    if (ownsCorners) m.box(s * (w / 2 - 0.58), 2.36, -0.58, 1.16, 4.72, 1.16, marble, F.Granite);
    for (let j = 0; j < 4; j++) {
      const x = s * (2.41 + j * pitch);
      m.box(x, 2.36, -0.54, 0.95, 4.72, 1.07, marble, F.Granite);
      m.tier(2);
      m.box(x, 0.24, -0.537, 1.08, 0.48, 1.25, edge, F.Granite);
      m.tier(0);
      m.place(
        "lintel",
        x + (s * pitch) / 2,
        4.09,
        -0.515,
        pitch - 0.5,
        1.26,
        1.04,
        marble,
        F.Granite,
      );
    }
  }
  for (let j = -4; j <= 4; j++) {
    const x = j ? Math.sign(j) * (2.41 + (Math.abs(j) - 0.5) * pitch) : 0,
      span = j ? pitch : 4.82;
    m.box(x, 2.36, -1.43, span, 4.72, 0.12, j ? [0x3f4b4c, 0x344352] : sheltered, F.RecessedGlass);
    m.tier(1);
    m.box(x, 2.69, -1.28, span - 0.65, 0.122, 0.2, darkFrame, F.Steel);
    for (let i = -1; i <= 1; i++)
      m.box(x + i * span * 0.194, 2.31, -1.31, 0.095, 4.62, 0.174, frames, F.Steel);
    m.tier(2);
    if (j) m.box(x, 0.074, -1.12, span - 0.95, 0.148, 0.83, edge, F.Granite);
    else {
      // A low threshold under the two central glazed leaves. The handles
      // turn back to the steel stiles and the fixed sidelights stop above.
      m.box(0, 0.054, -0.88, 3.84, 0.108, 1.12, edge, F.Granite);
      m.box(0, 0.204, -1.206, 1.89, 0.191, 0.097, frames, F.Steel);
      for (const k of [-1, 1]) {
        m.box(k * 0.128, 1.27, -1.061, 0.047, 0.81, 0.05, edge, F.Steel);
        for (const h of [0.946, 1.593])
          m.box(k * 0.128, h, -1.216, 0.047, 0.041, 0.316, edge, F.Steel);
        m.box(k * 0.957, 1.39, -1.21, 0.106, 2.67, 0.134, lacquer, F.Steel);
      }
    }
    m.tier(0);
  }
  m.box(0, 5.15, 0.67, 6.12, 0.71, 2.65, marble, F.Granite);
  m.tier(2);
  for (const s of [-1, 1]) {
    m.box(s * 2.41, 0.21, 0.76, 0.94, 0.42, 2.56, edge, F.Granite);
    m.box(s * 2.41, 4.68, 0.76, 0.96, 0.26, 2.56, limestone, F.Granite);
    m.box(s * 0.96, 4.775, 1.18, 0.43, 0.06, 0.25, frames, F.Steel);
    m.box(s * 0.96, 4.741, 1.18, 0.32, 0.023, 0.19, 0xfff6dc, F.Light);
  }
  m.tier(0);
  m.box(0, 5.54, 0.7, 6.29, 0.13, 2.72, limestone, F.Granite);
}

const wingSpring = 23.64,
  wingRadius = 1.73,
  wingPier = 2.27,
  wingJamb = 2 * wingPier - wingRadius;
// The stair landing cuts through the level of the other window heads.
// Extrude the semicircular head back into the gable to meet the glass.
function stairArch(m: Model) {
  const r = wingRadius;
  m.box(0, 15.45, -1.88, 3.61, 20.72, 0.16, [0x241d1b, 0x344352], F.RecessedGlass);
  for (const s of [-1, 1]) {
    m.box((s * (r + wingJamb)) / 2, 16.05, -1.06, wingJamb - r, 21.9, 1.51, limestone);
    m.box(s * 0.91, 15.06, -1.61, 0.143, 19.92, 0.42, soffit, F.Steel);
  }
  for (let i = 0; i < 3; i++) m.box(0, 9 + i * 4.72, -1.12, 3.52, 1.45, 1.26, wall);
  m.box(0, 27.09, -0.66, 6.48, 0.23, 1.98, limestone, F.Granite);
  const arc = (i: number, z: number): XYZ => [
    -r * Math.cos((i * Math.PI) / 16),
    wingSpring + r * Math.sin((i * Math.PI) / 16),
    z,
  ];
  for (let i = 0; i < 16; i++) {
    const a = arc(i, -0.305),
      b = arc(i + 1, -0.305),
      c = arc(i + 1, -1.815),
      d = arc(i, -1.815);
    m.quad(a, b, [b[0], 27, b[2]], [a[0], 27, a[2]], limestone);
    m.quad(d, c, b, a, edge);
    m.quad(c, d, [d[0], 27, d[2]], [c[0], 27, c[2]], limestone);
  }
  m.tier(1);
  for (const h of [6.99, 11.71, 16.43, 21.15, 23.56])
    m.box(0, h, -1.704, 3.52, 0.086, 0.21, darkFrame, F.Steel);
  m.tier(0);
}

// Keep the two reveals open in the gable itself. The same rake controls
// the front, back, coping and both returns of the small high-level vent.
function wingGable(m: Model, w: number) {
  const reach = w * 0.341,
    top = 36.56,
    base = 25.81;
  const rake = (y: number) => (reach * (top - y)) / (top - base);
  const front = 0.084,
    rear = -1.91;
  for (const s of [-1, 1]) {
    for (const [lo, hi, cut] of [
      [base, 27, wingJamb],
      [27, 32.34, 0],
      [32.34, 33.74, 0.48],
      [33.74, top, 0],
    ] as const) {
      for (const z of [front, rear]) {
        const outer: XYZ = [s * rake(lo), lo, z],
          inner: XYZ = [s * cut, lo, z];
        const a = (z === front && s > 0) || (z === rear && s < 0);
        const peak: XYZ = [s * rake(hi), hi, z];
        m.face(a ? inner : outer, a ? outer : inner, peak, exterior);
        if (hi < top) m.face(a ? inner : peak, a ? peak : inner, [s * cut, hi, z], exterior);
      }
      if (cut) m.box(s * (cut + 0.09), (lo + hi) / 2, -0.91, 0.18, hi - lo, 1.96, wall);
    }
    m.beam([s * reach, base, -0.83], [0, top, -0.83], 0.35, ivory, F.Plaster, "masonry", 2.27);
  }
  m.box(0, 33.04, -0.433, 0.98, 1.42, 0.11, frames, F.Steel);
  m.box(0, 33.04, -0.13, 0.119, 1.44, 0.44, limestone);
  m.box(0, 32.29, -0.13, 1.24, 0.123, 0.74, limestone);
  m.tier(1);
  for (let i = 0; i < 6; i++)
    m.box(0, 32.48 + 0.214 * i, -0.251, 0.96, 0.078, 0.186, edge, F.Steel, 0, 0.49);
  m.tier(0);
  m.box(0, 36.39, -0.18, 0.73, 1.54, 0.72, ivory);
  m.box(0, 37.16, -0.18, 0.97, 0.23, 0.91, ivory);
}

// The stair divides the four classroom floors into two five-bay runs.
// A folded liner turns from the glazing into the deep stone reveals.
// Keep the pale noses of the piers exposed beyond the metalwork.
const wingPitch = 4.72;
const pierWidth = (i: number) => (i === 0 ? wingJamb - wingRadius : i === 5 ? 1.41 : 1.065);

const liner: Paint = [0x655e55, 0x526574];

function windowReturns(m: Model, sign: number, start: number, pitch: number, bay: number) {
  const left = start + pierWidth(bay) / 2,
    right = start + pitch - pierWidth(bay + 1) / 2;
  for (let floor = 0; floor < 4; floor++) {
    const top = 9 + floor * wingPitch - 1.45 / 2,
      base = floor ? top - wingPitch + 1.45 : 5.13;
    for (const at of [left + 0.028, right - 0.028]) {
      m.box(sign * at, (base + top) / 2, -0.447, 0.064, top - base, 0.666, liner, F.WindowLiner);
    }
  }
}

// Five close-set lights flank the stair. The outer galleries step a
// further metre behind the classroom wall under the little corner roofs.
function wingWindows(m: Model, w: number, ownsCorners: boolean) {
  const end = w * 0.291,
    pitch = (end - wingPier) / 5,
    corner = w / 2 - 0.62;
  for (const s of [-1, 1]) {
    const centre = (end + wingPier) / 2;
    m.box(s * centre, 14.32, -0.836, end - wingPier, 18.64, 0.13, sheltered, F.RecessedGlass);
    m.box(
      (s * (corner + end)) / 2,
      14.58,
      -1.84,
      corner - end,
      19.01,
      0.12,
      sheltered,
      F.RecessedGlass,
    );
    for (let i = 0; i <= 5; i++) {
      const x = s * (wingPier + i * pitch),
        width = pierWidth(i);
      m.box(x, 14.39, -0.486, width, 18.54, 1.32, exterior, F.WindowPier);
      m.box(x, 23.66, -0.43, width + 0.33, 0.32, 1.56, limestone);
      if (i === 5) continue;
      m.tier(1);
      windowReturns(m, s, wingPier + i * pitch, pitch, i);
      m.box(x + (s * pitch) / 2, 14.34, -0.69, 0.098, 18.55, 0.186, lacquer, F.Steel);
      m.tier(0);
    }
    if (ownsCorners) m.box(s * corner, 15.43, -0.62, 1.43, 20.62, 1.43, exterior);
    const inner = w * 0.391;
    m.box(s * inner, 15.4, -0.836, 1.26, 20.55, 1.87, exterior);
    for (const x of [(inner + end) / 2, (corner + inner) / 2]) {
      for (const k of [-1, 1])
        m.box(s * x + k * 0.58, 14.32, -1.49, 0.19, 18.5, 0.74, lacquer, F.Steel);
    }
    for (let i = 0; i < 4; i++) {
      const y = 9 + i * wingPitch;
      m.box(s * centre, y, -0.66, end - wingPier, 1.45, 1.01, wall);
      m.box((s * (end + corner)) / 2, y, -1.02, corner - end, 1.42, 1.64, wall);
      m.tier(1);
      m.box(s * centre, y - 1.64, -0.68, end - wingPier, 0.098, 0.193, darkFrame, F.Steel);
      m.box((s * (end + corner)) / 2, y + 0.58, -0.17, corner - end, 0.13, 0.246, limestone);
      m.tier(0);
    }
    m.box((s * (end + wingJamb)) / 2, 24.675, -0.913, end - wingJamb, 2.27, 1.994, exterior);
    m.box((s * (end + corner)) / 2, 24.77, -0.86, corner - end, 1.91, 1.79, exterior);
    const start = end - 0.49,
      stop = w / 2 + (ownsCorners ? 0.15 : -1.87);
    m.box((s * (start + stop)) / 2, 25.76, -0.86, stop - start, 0.22, 2.02, ivory);
  }
}

export function teachingHalls(m: Model) {
  for (const { base, width, d, id } of blocks) {
    m.site(id);
    m.frame(base);
    m.box(0, 11.72, 0, width - 4.15, 23.44, d - 4.15, cavity);
    for (const [side, f] of faces(base, width, d).entries()) {
      const ownsCorners = side % 2 === 0,
        w = ownsCorners ? width : d;
      m.frame(f);
      wingArcade(m, w, ownsCorners);
      wingWindows(m, w, ownsCorners);
      stairArch(m);
      wingGable(m, w);
    }
    sweptRoof(m, base, width, d, 25.9);
  }
}
