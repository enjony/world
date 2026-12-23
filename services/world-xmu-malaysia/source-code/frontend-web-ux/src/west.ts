import { redTower, pedestal } from "./hill";
import {
  Model,
  Finish as F,
  ivory,
  edge,
  marble,
  brick,
  wall,
  pane,
  concrete,
  frames,
  red,
  tile,
  type Paint,
} from "./kit";
import {
  concert,
  exchange,
  exchangePorch,
  exchangeTerrace as terrace,
  concertFins,
  promenade,
} from "./districts";
import { offset, along, distance, local, type Pose, type XYZ } from "./survey";

// International Academic Exchange Centre. The four separately roofed
// pavilions sit on a common podium. Only their circulation links turn
// through the angle between neighbouring wings. The lower roof belongs
// to the entrance gallery between the stair towers.
const cream: Paint = [0xf7f4e9, 0xd3d1d6];
const oxide: Paint = [0x8d3022, 0x9c312b];
const slate: Paint = [0x67625a, 0x565461];
const warmTile: Paint = [0xa85739, 0x59785d];
const greenTile: Paint = [0x4a554d, 0x405d46];
const bays = 3,
  deck = terrace.height;
const sill = 9.57,
  belt = 13.42,
  head = 17.37,
  eaves = 19.94;
const offsets = [-2.12, 0, 3.26, 3.18, 2.96];
const pavilions = exchange.map((wing, i) => ({
  face: offset(wing.front, offsets[i]!, i === 0 ? -0.71 : 0.08, i === 0 ? 0.07 : 0),
  half: i === 0 ? 12.05 : 10.8,
}));

// Short level ridges and deep hips. The front is tiled in terracotta in
// the virtual tour, with green hips. The university plan shows green tiles.
function hip(m: Model, base: Pose, half: number) {
  m.frame(base);
  const span = half + 0.54,
    front = 0.81,
    back = -14.38,
    centre = (front + back) * 0.5;
  const ridge = span * 0.522,
    top = eaves + 6.61;
  const a: XYZ = [-span, eaves, front],
    b: XYZ = [span, eaves, front];
  const c: XYZ = [span, eaves, back],
    d: XYZ = [-span, eaves, back];
  const l: XYZ = [-ridge, top, centre],
    r: XYZ = [ridge, top, centre];
  m.box(0, eaves - 0.14, centre, span * 2, 0.28, front - back, marble, F.Granite);
  m.quad(a, b, r, l, warmTile, F.Tile);
  m.face(b, c, r, greenTile, F.Tile);
  m.quad(c, d, l, r, greenTile, F.Tile);
  m.face(d, a, l, warmTile, F.Tile);
  m.box(0, top + 0.015, centre, ridge * 2 + 0.32, 0.24, 0.36, cream, F.Granite);
  // Return the ridge flashing down the hips and lap it over the tile joints.
  for (const [p, q] of [
    [a, l],
    [d, l],
    [b, r],
    [c, r],
  ] as const)
    m.beam(p, q, 0.184, edge, F.Tile);
  m.tier(1);
  for (const side of [-1, 1]) {
    m.box(side * (ridge + 0.12), top + 0.046, centre, 0.27, 0.28, 0.47, cream, F.Granite);
    m.box(
      0,
      eaves - 0.055,
      centre + side * (front - back) * 0.5,
      span * 2,
      0.14,
      0.14,
      oxide,
      F.Tile,
    );
  }
  // Tile channels run down the pitch and terminate against the hip caps.
  const run = front - centre,
    rise = top - eaves,
    pitch = Math.atan2(rise, run);
  for (let i = -Math.floor(span / 0.55); i <= Math.floor(span / 0.55); i++) {
    const x = i * 0.55,
      t = Math.min(1, (span - Math.abs(x)) / (span - ridge));
    m.box(
      x,
      eaves + (t * rise) / 2,
      front - (t * run) / 2,
      0.09,
      0.09,
      t * Math.hypot(run, rise),
      warmTile,
      F.Tile,
      0,
      pitch,
    );
  }
  m.box(0, eaves - 0.23, front + 0.035, span * 2 + 0.07, 0.091, 0.11, frames, F.Steel);
  m.tier(0);
}

function upper(m: Model, f: Pose, half: number) {
  m.frame(f);
  const w = 2 * half,
    bay = w / bays;
  // Three stacks of tall, narrow lights. Their masonry returns carry a third
  // of a bay of brick infill. The shorter attic has six red mullions.
  m.box(0, (deck + eaves) / 2, -0.32, w, eaves - deck, 0.19, pane, F.Glass);
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5) * bay - half;
    m.box(x + bay / 3, (deck + head) * 0.5, -0.048, bay / 3, head - deck, 0.45, brick, F.Brick);
    m.tier(1);
    for (let k = -1; k <= 1; k++)
      m.box(
        x - bay / 6 + (k * bay) / 6,
        (deck + sill) * 0.5,
        -0.16,
        0.092,
        sill - deck,
        0.191,
        frames,
        F.Steel,
      );
    m.tier(0);
  }
  for (let j = 0; j <= bays * 6; j++) {
    const x = (j * bay) / 6 - half;
    const end = j === 0 || j === bays * 6;
    m.box(x, (head + sill) * 0.5, -0.025, end ? 0.31 : 0.228, head - sill, 0.62, cream);
    if (j % 3 === 0)
      m.box(x, (head + eaves) * 0.5, -0.048, 0.36, eaves - head, 0.53, oxide, F.Brick);
    else {
      m.tier(1);
      m.box(x, (head + eaves) * 0.5, -0.169, 0.065, eaves - head, 0.16, frames, F.Steel);
      m.tier(0);
    }
  }
  for (const h of [sill, belt, head]) {
    m.box(0, h, -0.024, w + 0.32, 0.48, 0.72, cream);
    m.tier(1);
    m.box(0, h + 0.207, 0.34, w + 0.38, 0.092, 0.16, marble, F.Granite);
    m.box(0, h - 0.31, -0.089, w, 0.15, 0.28, frames, F.Steel);
    m.tier(0);
  }
  m.tier(1);
  for (const h of [deck + 1.86, sill + 2.72, belt + 2.86, head + 1.46])
    m.box(0, h, -0.155, w, 0.081, 0.135, frames, F.Steel);
  m.tier(0);
}

function pavilion(m: Model, i: number) {
  const { face, half } = pavilions[i]!;
  const depth = 13.76;
  m.frame(face);
  m.box(0, (deck + eaves) / 2, -depth / 2, half * 2, eaves - deck, depth - 0.8, brick, F.Brick);
  for (const side of [-1, 1]) {
    for (const h of [sill, belt, head])
      m.box(side * (half - 0.028), h, -depth / 2, 0.149, 0.29, depth - 0.54, cream);
  }
  upper(m, face, half);
  upper(m, offset(face, 0, -depth, Math.PI), half);
  hip(m, face, half);
}

// Glazed circulation cores join the inset side walls. The ends of these
// slabs tuck behind the two adjoining brick returns, below their eaves.
function link(m: Model, front: Pose, span: number) {
  m.frame(front);
  m.box(0, (eaves + deck) / 2, -5.4, span, eaves - deck - 0.16, 10.44, pane, F.Glass);
  for (const h of [sill, belt, head, eaves - 0.35])
    m.box(0, h, -5.42, span + 0.24, 0.71, 10.96, concrete, F.Granite);
  m.tier(1);
  for (const z of [-0.157, -10.65]) {
    for (const s of [-1, 0, 1])
      m.box(span * s * 0.25, (deck + eaves) * 0.5, z, 0.094, eaves - deck, 0.16, frames, F.Steel);
    for (const h of [sill, belt, head]) m.box(0, h - 1.08, z, span, 0.11, 0.14, frames, F.Steel);
  }
  m.tier(0);
}

function glazing(
  m: Model,
  centre: number,
  width: number,
  base: number,
  height: number,
  door = false,
) {
  const y = base + height / 2;
  m.box(centre, y, 0.028, width, height, 0.17, pane, F.Glass);
  for (const side of [-1, 1])
    m.box(centre + (side * width) / 2, y, 0.11, 0.135, height, 0.25, frames, F.Steel);
  m.tier(1);
  for (const fraction of [-0.25, 0, 0.25])
    m.box(centre + fraction * width, y, 0.155, 0.091, height, 0.181, frames, F.Steel);
  for (const h of [
    base + 0.04,
    base + height - 0.046,
    door ? 2.47 : base + height * 0.61,
    base + height * 0.79,
  ])
    m.box(centre, h, 0.15, width, 0.092, 0.171, frames, F.Steel);
  m.tier(2);
  if (door)
    for (const s of [-1, 1]) {
      const leaf = centre + (s * width) / 8;
      m.box(leaf, 1.19, 0.187, width / 4 - 0.08, 2.37, 0.093, pane, F.RecessedGlass);
      m.box(leaf, 0.128, 0.24, width / 4 - 0.07, 0.126, 0.031, concrete, F.Steel);
      m.box(centre + s * 0.164, 1.12, 0.324, 0.047, 0.82, 0.051, marble, F.Steel);
      for (const h of [0.755, 1.49])
        m.box(centre + s * 0.164, h, 0.258, 0.061, 0.069, 0.13, marble, F.Steel);
    }
  m.tier(0);
}

// Brick piers alternate with the large ground-floor bays. Keep the door
// lights continuous to the sill only at the principal arrivals.
function groundFloor(m: Model, face: Pose, w: number, entry = false, arch = false) {
  m.frame(face);
  const bay = w / bays;
  const gate = -0.5 * bay;
  const centres = arch ? [gate, -gate, 1.25 * bay] : [-bay, 0, bay];
  let left = -w / 2;
  if (arch) {
    // Narrow round-headed lights mark the break between the outer wings.
    const width = 4.23,
      x = left + width / 2;
    m.place("arcade", x, 2.68, 0.041, width, 5.36, 0.658, brick, F.Brick);
    m.place("arch", x, 3.54, 0.373, width * 0.756, 1.03, 0.122, oxide, F.Brick);
    glazing(m, x, width * 0.68, 0, 4.39);
    m.box(x, (deck + 5.36) / 2, 0.041, width, deck - 5.36, 0.658, brick, F.Brick);
    left += width;
  }
  for (const x of centres) {
    const width = (x > bay ? 0.39 : arch ? 0.53 : 0.61) * bay;
    const start = x - width / 2,
      last = x + width / 2;
    m.box((left + start) / 2, deck * 0.5, 0.041, start - left, deck, 0.658, brick, F.Brick);
    const base = entry && x === gate ? 0 : 0.59;
    if (base) {
      m.box(x, base / 2, 0.041, width, base, 0.658, brick, F.Brick);
      m.box(x, base - 0.04, 0.117, width + 0.12, 0.12, 0.65, marble, F.Granite);
    }
    glazing(m, x, width, base, 5.22 - base, !base);
    m.box(x, (deck + 5.22) / 2, 0.041, width, deck - 5.22, 0.658, brick, F.Brick);
    left = last;
  }
  m.box((left + w / 2) * 0.5, deck * 0.5, 0.041, w / 2 - left, deck, 0.658, brick, F.Brick);
  m.box(0, deck - 0.42, 0.042, w, 0.28, 0.82, brick, F.Brick);
  m.tier(1);
  const plinth = (a: number, b: number) =>
    m.box((a + b) / 2, 0.171, 0.245, b - a, 0.32, 0.37, concrete, F.Granite);
  if (entry) {
    plinth(-w / 2, gate - bay * 0.265);
    plinth(gate + bay * 0.265, w / 2);
  } else plinth(-w / 2, w / 2);
  m.tier(0);
}

function podium(m: Model, i: number) {
  const { front, width: w, base } = exchange[i]!;
  m.frame(base);
  m.box(0, deck / 2, 0, w - 0.012, deck, 14.31, brick, F.Brick);
  groundFloor(m, front, w, i === 3 || i === 4, i >= 2);
  groundFloor(m, offset(base, 0, -7.5, Math.PI), w);
  m.frame(base);
  m.box(0, deck - 0.074, 0, w + 0.04, 0.472, 16.43, slate, F.Slate);
  m.box(0, deck + 0.12, -8.15, w + 0.1, 0.27, 0.17, marble, F.Granite);
  if (i === 0) {
    const end = offset(base, -w / 2, 0, -Math.PI / 2);
    groundFloor(m, end, 15);
    m.frame(end);
    for (const s of [-1, 1]) m.box(s * 6.08, 3.05, 0.38, 0.91, 6.1, 0.75, brick, F.Brick);
  }
  m.frame(front);
  const covered = front === terrace.front;
  const out = covered ? terrace.out : 1.45;
  const span = covered ? terrace.span : w + 0.49;
  m.box(0, deck - 0.104, out / 2, span, 0.51, out + 0.09, edge, F.Slate);
  m.box(0, deck + 0.052, out, span + 0.07, 0.426, 0.185, cream);
  m.tier(1);
  m.box(0, deck - 0.231, out - 0.09, span, 0.08, 0.26, frames, F.Steel);
  m.tier(0);
  if (covered) {
    for (const x of terrace.posts) {
      m.column(x, (deck - 0.291) / 2, terrace.postZ, 0.48, deck - 0.27, marble);
      m.column(x, deck - 0.4, terrace.postZ, 0.62, 0.21, concrete);
    }
  }
}

// A two-storey gallery between the taller stair enclosures. The back wall
// is set behind the porch, with the glazed entrance facing the drop-off.
function arrival(m: Model) {
  const {
    front,
    half,
    setback,
    soffit,
    posts,
    postZ,
    postWidth,
    footWidth,
    joistDepth,
    towerWidth,
    towerReturn,
    rear,
  } = exchangePorch;
  const span = half * 2;
  m.frame(offset(front, 0, -setback - 0.23));
  m.box(0, soffit / 2, -5.36, span, soffit, 10.64, brick, F.Brick);
  for (const x of [-7.52, -2.5, 2.5, 7.52]) {
    glazing(m, x, 4.86, 0, 5.56, Math.abs(x) < 4);
    m.box(x, 6.56, 0.035, 4.99, 2, 0.27, pane, F.RecessedGlass);
    m.box(x + Math.sign(x) * 2.48, soffit / 2, 0.13, 0.16, soffit, 0.24, frames, F.Steel);
  }
  for (const s of [-1, 1])
    m.box(s * (half - 0.3), soffit / 2, 0.028, 0.67, soffit, 0.55, brick, F.Brick);
  m.box(0, 5.57, 0.12, span, 0.31, 0.41, concrete, F.Granite);
  m.frame(front);
  // Flush granite landing and two recessed door mats. These lie within
  // a centimetre of the same ground plane as the approach.
  m.box(0, -0.047, -2.37, span, 0.102, 4.99, marble, F.Granite);
  for (const s of [-1, 1]) m.box(s * 2.5, 0, -3.66, 2.58, 0.016, 1.57, slate, F.Slate);
  for (const x of posts) {
    m.column(x, soffit * 0.5, postZ, postWidth, soffit + 0.08, marble);
    m.column(x, 0.14, postZ, footWidth, 0.32, concrete);
    m.box(x, soffit - joistDepth / 2, -2.43, 0.56, joistDepth + 0.02, 4.8, marble);
  }
  m.box(0, soffit + 0.25, -7.67, span + 0.28, 0.5, 15.54, slate, F.Slate);
  m.box(0, soffit + 0.309, 0.073, span, 0.41, 0.18, cream);
  m.box(0, 9.47, -8.66, span, 3.01, 12.88, pane, F.RecessedGlass);
  for (let k = -2; k <= 2; k++) {
    m.box(k * 4.78, 9.49, -0.68, 0.32, 2.93, 0.36, oxide, F.Brick);
    m.tier(1);
    m.box(k * 4.78, 9.46, -2.108, 0.088, 2.98, 0.18, frames, F.Steel);
    m.tier(0);
  }
  m.box(0, 10.78, -7.6, span, 0.35, 15.46, edge, F.Granite);
  for (const s of [-1, 1])
    m.box(0, 13.34, -7.6 + s * 4.14, span, 0.21, 8.8, greenTile, F.Tile, 0, s * 0.606);
  m.box(0, 15.83, -7.6, span, 0.31, 2.12, slate, F.Slate);
  for (let k = -3; k <= 3; k++) m.box(k * 3.07, 16.02, -7.6, 0.16, 0.24, 2.11, marble);
  for (const s of [-1, 1]) m.box(0, 15.98, -7.6 + s * 1.02, span, 0.34, 0.23, marble);
  for (const s of [-1, 1]) {
    const x = s * (half + towerWidth / 2);
    m.frame(offset(front, x, -7.48));
    m.box(0, 11.32, -towerReturn / 2, towerWidth, 22.64, 15.76 + towerReturn, brick, F.Brick);
    m.box(-s * 0.58, 11.75, 7.935, 2.03, 21.66, 0.164, pane, F.Glass);
    m.box(-s * 2.201, 16.7, -2.65, 0.13, 11.52, 7.53, pane, F.Glass);
    for (let k = 1; k <= 5; k++) {
      const h = k * 3.86 - 0.2;
      m.box(0, h, -towerReturn / 2, 4.49, 0.133, 16.04 + towerReturn, marble, F.Granite);
      m.box(-s * 0.58, h, 7.975, 2.19, 0.45, 0.22, marble, F.Granite);
      m.box(-s * 2.235, h, -2.65, 0.18, 0.44, 7.54, concrete, F.Granite);
    }
    m.box(0, 22.62, -towerReturn / 2, 4.58, 0.22, 16.03 + towerReturn, slate, F.Slate);
    for (const side of [-1, 1]) {
      const tall = side === s;
      const height = tall ? 2.85 : 1.65;
      m.box(
        side * 2.11,
        22.6 + height / 2,
        -1.77 - towerReturn / 2,
        0.22,
        height,
        12.3 + towerReturn,
        cream,
      );
      for (let k = 0; k < 5; k++) {
        const rise = height * (1 - 0.15 * k);
        m.box(side * 2.11, 22.6 + rise * 0.5, 4.68 + k * 0.71, 0.23, rise, 0.71, cream);
      }
    }
    m.box(0, 23.18, -7.83 - towerReturn, 4.35, 1.18, 0.2, marble);
    for (let k = 0; k < 5; k++)
      m.box(0, 22.77 + k * 0.145, 7.54 - k * 0.7, 4.36, 0.19 + k * 0.29, 0.7, cream);
    m.box(0, 22.99, 7.88, 4.32, 0.88, 0.23, marble);
  }
  rearLanding(m, rear);
}

// The rear approach passes beneath a landing with a low flat roof.
function rearLanding(m: Model, rear: typeof exchangePorch.rear) {
  m.frame(rear.front);
  m.box(0, 6.1, 0, 30, 0.46, 8, marble, F.Granite);
  m.box(0, 6.24, 3.95, 30.08, 0.31, 0.17, cream);
  for (const x of rear.posts) m.column(x, 2.96, rear.postZ, 0.51, 6, marble);
  m.box(0, 8.91, -0.21, 21.18, 5.24, 7.1, pane, F.Glass);
  for (let k = -3; k <= 3; k++) m.box(k * 3.44, 8.83, 3.36, 0.53, 5.18, 0.48, brick, F.Brick);
  m.box(0, 11.58, -0.08, 21.33, 0.39, 8.01, slate, F.Slate);
  m.tier(1);
  m.box(0, 9.71, 3.43, 21.24, 0.17, 0.21, frames, F.Steel);
  m.tier(0);
  for (const s of [-1, 1]) {
    m.box(12.74 * s, 8.83, 1.42, 4.32, 5.18, 4.99, brick, F.Brick);
    m.box(12.74 * s, 11.49, 1.41, 4.58, 0.4, 5.22, slate, F.Slate);
    m.box(14.92 * s, 11.89, 1.51, 0.18, 0.78, 5.12, marble);
  }
  m.box(0, 11.85, 3.84, 29.84, 0.68, 0.19, marble);
}

// The eastern stair has a narrow daylight slot in the return. The covered
// walk turns around its base and ends opposite the auditorium.
function terminal(m: Model) {
  m.frame(terrace.corner);
  m.box(3.26, deck / 2, 0.5, 6.68, deck, 18.52, brick, F.Brick);
  m.box(3.26, deck - 0.08, 0.5, 7.06, 0.38, 19.24, edge, F.Slate);
  m.box(3.44, deck + 0.055, 0.5, 6.81, 0.27, 19.37, cream);
  m.box(2.54, 14.1, 0, 5.2, 15.62, 13.8, brick, F.Brick);
  m.box(5.17, 14.1, 1.21, 0.16, 15.5, 1.6, pane, F.RecessedGlass);
  m.box(2.25, 14.1, 6.91, 2.92, 15.48, 0.23, pane, F.Glass);
  for (const x of [0.64, 2.25, 3.86]) m.box(x, 14.1, 7.03, 0.24, 15.45, 0.23, cream);
  for (let k = 0; k <= 4; k++) {
    const h = deck + k * 3.842;
    m.box(2.57, h, 0, 5.34, 0.18, 13.97, marble);
    m.box(2.25, h, 7.02, 3.17, 0.37, 0.32, cream);
  }
  m.box(2.58, 22.1, 0, 5.39, 0.32, 14.21, slate, F.Slate);
  for (const z of [-6.94, 6.94]) m.box(2.58, 22.65, z, 5.42, 1.16, 0.27, cream);
  for (const side of [-1, 1]) m.box(2.56 + side * 2.56, 22.64, 0, 0.26, 1.14, 13.94, cream);
  m.box(3.92, 23.39, -4.85, 2.49, 2.53, 3.54, concrete, F.Slate);
  m.box(3.92, 24.71, -4.85, 2.64, 0.19, 3.76, ivory);
  m.box(1.79, deck - 0.12, 0.95, 4.23, 0.52, 21.52, concrete, F.Granite);
  m.box(3.89, deck + 0.041, 1.05, 0.26, 0.39, 21.66, ivory);
  const [x, z] = terrace.endPost;
  m.column(x, (deck - 0.29) / 2, z, 0.54, deck - 0.23, marble);
}

function centre(m: Model) {
  for (const i of [0, 2, 3, 4]) {
    podium(m, i);
    pavilion(m, i);
    if (i > 2) {
      const a = pavilions[i - 1]!,
        b = pavilions[i]!;
      const p = local(a.face, a.half - 0.28, -2.2),
        q = local(b.face, 0.28 - b.half, -2.2);
      link(m, along(p, q), distance(p, q));
    }
  }
  // At both ends of the gallery the stairs connect to the recessed sides
  // of the adjacent pavilions. The west wing meets its stair at a sharper turn.
  link(m, offset(exchangePorch.front, -17.61, -4.18), 5.84);
  link(m, offset(exchangePorch.front, 17.71, -1.96), 5.87);
  arrival(m);
  terminal(m);
  // The raised arc wraps the lawn between the drop-off and the parking courts.
  for (let i = 1; i < promenade.length; i++) {
    const a = promenade[i - 1]!,
      b = promenade[i]!;
    m.frame(along(a, b));
    const w = distance(a, b);
    m.box(0, 3, 0, w + 0.14, 0.44, 1.54, concrete, F.Granite);
    m.box(0, 3.32, 0.75, w + 0.11, 0.48, 0.15, ivory);
    m.column(w / 2, 1.43, 0, 0.34, 2.94, marble, F.Granite, "pole");
  }
}

function auditorium(m: Model) {
  m.frame(concert);
  m.place("cap", 0, 8.57, -1, 40.8, 17.14, 24.42, wall);
  m.box(0, 17.24, -1, 41.2, 0.47, 25.16, edge, F.Slate);
  m.box(0, 17.52, -1, 40.44, 0.09, 24.64, concrete, F.Slate);
  for (const sign of [-1, 1]) {
    m.frame(offset(concert, 0, sign * 12.26 - 1, sign < 0 ? Math.PI : 0));
    m.box(0, 3.22, 0.05, 40.72, 6.44, 0.42, pane, F.Glass);
    for (let i = -7; i <= 7; i++) {
      m.place("arcade", i * 2.72, 3.75, 2.17, 2.72, 7.5, 0.56, marble, F.Granite);
      if (i % 2 === 0) m.box(i * 2.72, 11.57, 0.19, 0.42, 7.24, 0.53, edge);
    }
    m.box(0, 7.7, 1.27, 41.3, 0.32, 3.13, red, F.Wood, 0, 0.31);
    m.box(0, 7.95, 1.27, 41.61, 0.2, 3.32, tile, F.Tile, 0, 0.31);
    for (let i = 0; i < 5; i++) m.box(0, 17.68, -1 - i * 2.58, 40.32, 0.13, 0.087, ivory);
  }
  m.frame(concert);
  for (let i = -7; i <= 7; i++) m.box(i * 2.7, 17.68, -1, 0.081, 0.12, 24.9, marble);
  for (const f of concertFins) {
    m.frame(f);
    m.box(0, 7.6, 2.6, 2.96, 15.2, 0.91, marble, F.Granite);
    m.box(0, 16.44, 2.6, 3.03, 4.55, 1.22, ivory);
    m.box(0, 18.96, 2.6, 3.04, 0.39, 1.71, 0xf0efec);
  }
}

// Two different profiles in the campus drawing: a broad flared skirt
// above the octagonal gallery and a rounded crown on the steel lattice.
function tower(m: Model) {
  const oxide: Paint = [0xa23328, 0xb43339],
    trim: Paint = [0x88251c, 0x842932];
  const y = pedestal;
  m.site("tower");
  m.frame(redTower);
  m.column(0, y - 0.42, 0, 12.92, 1.19, concrete, F.Granite, "drum");
  m.column(0, y + 2.36, 0, 4.32, 4.72, marble, F.Granite);
  m.column(0, y + 5.24, 0, 12.31, 0.46, ivory, F.Granite, "drum");
  m.column(0, y + 5.49, 0, 12.61, 0.16, trim, F.Steel, "drum");
  const at = (angle: number, r: number, h: number): XYZ => [
    Math.sin(angle) * r,
    y + h,
    Math.cos(angle) * r,
  ];
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4,
      b = a + Math.PI / 4;
    m.beam(at(a, 5.62, -0.68), at(a, 5.62, 10.81), 0.31, oxide);
    m.beam(at(a, 5.64, 5.1), at(b, 5.64, 5.1), 0.36, trim);
    m.beam(at(a, 5.64, 1.92), at(b, 5.64, 4.9), 0.105, oxide);
    m.beam(at(b, 5.64, 1.92), at(a, 5.64, 4.9), 0.105, oxide);
    m.quad(
      at(a, 5.46, 5.42),
      at(b, 5.46, 5.42),
      at(b, 5.46, 10.68),
      at(a, 5.46, 10.68),
      pane,
      F.Glass,
    );
    for (const h of [5.56, 6.6, 10.4]) m.beam(at(a, 5.68, h), at(b, 5.68, h), 0.13, oxide);
    m.beam(at(a, 5.57, 10.24), at(a, 6.96, 10.64), 0.19, trim);
    m.beam(at(a, 4.73, 13.42), at(a, 1.92, 30.55), 0.39, oxide);
    for (let i = 0; i < 4; i++) {
      const r = 4.73 - i * 0.7,
        h = 13.42 + 4.27 * i;
      m.beam(at(a, r, h), at(b, r - 0.7, h + 4.27), 0.132, trim);
      m.beam(at(b, r, h), at(a, r - 0.7, h + 4.27), 0.132, oxide);
      m.beam(at(a, r, h), at(b, r, h), 0.166, oxide);
    }
    m.tier(1);
    for (let i = 0; i < 6; i++) {
      const f = i / 6;
      const u = at(a, 5.89, 5.56),
        v = at(b, 5.89, 5.56);
      m.column(
        u[0] * (1 - f) + v[0] * f,
        y + 6.07,
        u[2] * (1 - f) + v[2] * f,
        0.065,
        1.11,
        red,
        F.Steel,
        "pole",
      );
    }
    m.tier(0);
  }
  m.place("flared", 0, y + 12.32, 0, 14.45, 3.58, 14.45, oxide, F.Steel);
  m.column(0, y + 21.41, 0, 1.38, 17.02, trim, F.Steel);
  m.column(0, y + 29.29, 0, 4.37, 1.48, trim, F.Steel);
  m.column(0, y + 30.31, 0, 8.69, 0.68, oxide, F.Steel, "drum");
  m.column(0, y + 31.79, 0, 8.17, 2.31, oxide, F.Steel);
  for (const h of [30.69, 31.91, 32.79])
    m.column(0, y + h, 0, 8.55, 0.134, trim, F.Steel, "annulus");
  m.place("cupola", 0, y + 35.03, 0, 9.9, 4.09, 9.9, oxide, F.Steel);
  m.column(0, y + 37.14, 0, 2.19, 0.15, frames, F.Steel);
  m.tier(1);
  for (let j = 0; j < 24; j++) {
    const a = (Math.PI * j) / 12;
    m.beam(at(a, 4.16, 30.16), at(a, 4.16, 33.1), 0.074, trim);
    m.beam(at(a, 7.12, 10.63), at(a, 4.9, 14.02), 0.083, trim);
  }
  m.tier(0);
}

export function westernCampus(m: Model) {
  m.site("B");
  centre(m);
  m.site("concert");
  auditorium(m);
  m.site();
  tower(m);
}
