import { passageRoof, rearWall, roomFace, roomRoof, serviceRooms, westPassage } from "./grandstand";
import { gateCars, railSpans } from "./forecourt";
import { arms, islands, lampHeight, lampReach, medianLights } from "./perimeter";
import { redTower, pedestal } from "./hill";
import {
  foyer,
  gallery,
  behindReception,
  insideHall,
  porticoColumns,
  vestibuleJamb,
  lyBeds,
  gate,
  checkpoint,
  nameStone,
  stairReturn,
} from "./survey";
import { pitch, terrace, aisles, passage, basket, hallBay } from "./athletics";
import {
  d6Inner,
  d6Columns,
  along,
  stairDividers,
  blocks,
  distance,
  inverse,
  library,
  local,
  offset,
  pose,
  rise,
  statue,
  type Point,
  type Pose,
} from "./survey";
import {
  bridge,
  bridgeLength,
  bridgeWidth,
  deckAt,
  island,
  islandSpring,
  islandFloor,
  islandRails,
  lakeDistance,
  support,
} from "./landform";
import {
  cornerFence,
  activity,
  poolEntrance,
  promenade,
  concertFins,
  sportsLane,
  sideGate,
  fitness,
  lingyunRoof,
  hostelPlan,
  parked,
  concert,
  courts,
  d6,
  exchange,
  exchangePorch,
  exchangeTerrace,
  hostels,
  ly3,
  stand,
  towers,
  track,
} from "./districts";

type Obstacle = Pose & {
  w: number;
  d: number;
  floor: number;
  top: number;
  c: number;
  s: number;
  rounded: boolean;
};
export type Tree = Point & { r: number; top?: number };
const step = 16;
const key = (x: number, z: number) => Math.floor(x / step) + 256 * Math.floor(z / step);
// Clip to the OUTER footways. A horizontal padding on the centreline
// leaves no room to cross a road that runs almost east-west. Use the
// same stations, flare and normals as the pavement, plus a narrow verge.
const edge = arms
  .slice(0, 4)
  .flatMap(({ path, verge }) => path.map((q) => local(q, 0, verge(q.at, 1).walk + 3.15)));
const circles = islands.map((r, i) => ({ ...arms[i]!.path[0]!, radius: r + 13.4 }));
type Crossing = { low: number; high: number; x: number; dx: number };
const rows = new Map<number, Crossing[]>();
for (let i = 0; i < edge.length; i++) {
  const a = edge[i]!,
    b = edge[(i + 1) % edge.length]!;
  if (a.z === b.z) continue;
  const [low, high] = a.z < b.z ? [a, b] : [b, a];
  const span = { low: low.z, high: high.z, x: low.x, dx: (high.x - low.x) / (high.z - low.z) };
  for (let row = Math.floor(low.z); row < high.z; row++) {
    const line = rows.get(row);
    if (line) line.push(span);
    else rows.set(row, [span]);
  }
}
export function onCampus(x: number, z: number) {
  let enclosed = false;
  const spans = rows.get(Math.floor(z));
  if (spans)
    for (const s of spans) {
      if (z >= s.low && z < s.high && x < s.x + (z - s.low) * s.dx) enclosed = !enclosed;
    }
  if (enclosed) return true;
  // The chords at each road junction are inside the circular pavement.
  for (const q of circles) if ((x - q.x) ** 2 + (z - q.z) ** 2 <= q.radius * q.radius) return true;
  return false;
}

export type Extension = {
  clear?: (x: number, z: number, feet: number, radius: number, height: number) => boolean;
};
export function navigation(trees: Tree[] = [], region: Extension = {}) {
  const bins = new Map<number, Obstacle[]>();
  function block(f: Pose, w: number, d: number, top: number, floor = -5, rounded = false) {
    const volume = {
      ...f,
      w: w / 2,
      d: d / 2,
      top,
      floor,
      rounded,
      c: Math.cos(f.yaw),
      s: Math.sin(f.yaw),
    };
    const reach = Math.hypot(w, d) * 0.5 + 1;
    for (let j = Math.floor((f.z - reach) / step); j <= Math.floor((f.z + reach) / step); j++) {
      for (let i = Math.floor((f.x - reach) / step); i <= Math.floor((f.x + reach) / step); i++) {
        const k = i + 256 * j;
        let cell = bins.get(k);
        if (!cell) {
          cell = [];
          bins.set(k, cell);
        }
        cell.push(volume);
      }
    }
  }
  function bar(a: Point, b: Point, width: number, top: number, rounded = false) {
    block(along(a, b), distance(a, b), width, top, -5, rounded);
  }
  for (const tree of trees) block(pose(tree.x, tree.z), tree.r * 2, tree.r * 2, tree.top ?? 10);
  for (const light of medianLights) {
    block(light, 0.34, 0.34, light.floor + lampHeight - 0.58);
    block(
      light,
      0.39,
      lampReach * 2 + 0.81,
      light.floor + lampHeight + 0.11,
      light.floor + lampHeight - 0.94,
    );
  }
  block(statue, 6.94, 6.94, 5.7);
  // Horizontal strips follow the oval kerb without blocking its corners.
  for (let i = -5; i <= 5; i++) {
    const d = 0.51,
      hw = 4.46 * Math.sqrt(1 - ((Math.max(0, Math.abs(i) - 0.5) * d) / 2.84) ** 2);
    block(offset(nameStone, 0, i * d), hw * 2, d, -rise + (Math.abs(i) < 2 ? 1.84 : 0.4));
  }
  const { house, base, depth, port, leaf, reach, post, wallEnd } = checkpoint;
  for (const s of [-1, 1]) {
    block(offset(gate, s * house, 0), base, depth, -rise + 4.63);
    block(offset(gate, s * house, 0), 10.76, 7.44, -rise + 4.63, -rise + 3.94);
    block(offset(gate, s * port, 0), 1.35, 2.85, -rise + 2.94);
    block(offset(gate, s * leaf, reach / 2), 0.165, reach, -rise + 2.83);
    const rail = (a: number, b: number) =>
      block(offset(gate, (s * (a + b)) / 2, 0), b - a, 0.16, -rise + 2.34);
    rail(port + 0.64, house - base / 2);
    rail(house + base / 2, wallEnd);
    block(offset(gate, s * post, -3.41), 0.29, 0.29, -rise + 7.81);
    const { inner, width, head, tip, height } = stairReturn;
    block(pose(s * (inner + width / 2), (head + tip) / 2), width, tip - head, height);
    for (const { x, z } of porticoColumns) block(pose(s * x, z), 1.68, 1.68, 13.5);
  }
  for (const { x, head, foot, width, end, height } of stairDividers)
    block(pose(x, (head + foot) / 2), width, foot - head + 2 * end, height);
  // Keep the portico and arcaded gallery open to pedestrians at ground level.
  // The entrance alcove ends at the angled reception glazing. Leave its
  // central opening clear for the moving leaves, handled by the player.
  const rear = library.z - 55.43 / 2,
    back = foyer.lobby - foyer.setback;
  block(pose(0, (rear + back) / 2), 60.3, back - rear, 60.5);
  for (const s of [-1, 1]) {
    // Solid core behind the galleries. The low wall at each end
    // keeps the glazed walk separate from the exterior corner arcade.
    const { end, front, back: rearGlass, jamb } = gallery;
    block(
      pose((s * (30.15 + foyer.wall)) / 2, (back + rearGlass) / 2),
      30.15 - foyer.wall,
      rearGlass - back,
      60.5,
    );
    block(pose(s * end, (rearGlass + front) / 2), jamb, front - rearGlass, 6.3);
    block(pose((s * (end + foyer.wall)) / 2, front), end - foyer.wall, 0.18, 6.3);
    for (const { x, z, radius } of gallery.columns)
      block(pose(s * x, z), 0, radius * 2, foyer.ceiling, -5, true);
    block(
      pose((s * (foyer.halfDoor + foyer.wall)) / 2, foyer.door),
      foyer.wall - foyer.halfDoor,
      0.21,
      6.1,
    );
    // At the angled glass joint the two extended rectangles would
    // trap a visitor standing against the centre stile. Round the ends.
    bar(pose(0, foyer.lobby), pose(s * foyer.wall, back), 0.14, foyer.ceiling, true);
    block(pose(s * 5.41, -0.44), 0.29, 1.07, 2.68);
    const j = vestibuleJamb;
    block(pose(s * j.x, j.z), j.w, j.d, j.h);
  }
  block(pose(0, (back + foyer.door) / 2), gallery.end * 2, foyer.door - back, 6.3, foyer.ceiling);
  block(pose(0, foyer.door), 3.38, 0.2, 6.3, 3.12);
  block(library, 67.83, 63.21, 61.91, 6.1);
  block(pose(0, 3), 22.06, 7, 14.27, 12.24);
  for (let j = 0; j < 4; j++) {
    const w = j % 2 ? 61.8 : 66.6,
      n = j % 2 ? 14 : 15;
    const f = offset(library, 0, 0, (j * Math.PI) / 2);
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * w;
      if (j === 0 && Math.abs(x) < 6) continue;
      block(offset(f, x, (j % 2 ? 33.3 : 30.9) - 0.34), 1.53, 1.33, 7);
    }
  }
  for (const b of blocks) {
    block(b.base, b.width + 0.45, b.d + 0.46, 37.5);
    for (let i = 0; i < 4; i++) {
      const f = offset(b.base, 0, 0, (i * Math.PI) / 2);
      for (const x of [-2.41, 2.41])
        block(offset(f, x, (i % 2 ? b.width : b.d) / 2 + 0.73), 0.82, 2.44, 6.6);
    }
  }
  for (const t of towers) {
    const { broad, bay, half, reach, shoulder, top, slope, upperRooms } = lingyunRoof(t);
    const w = t.width + 0.93,
      d = 2 * (t.length + 0.84),
      stair = 2 * (0.11 + bay) + 3.22;
    // The stair head projects above the parapet on each long terrace.
    for (const i of [0, 1]) {
      const wing = offset(t.base, 0, 0, (i * Math.PI) / 2);
      block(wing, w, d, top(i) + 1.41);
      block(wing, stair, d, top(i) + 2.56, top(i));
      block(wing, w, 22.72, top(i) + 3.72, top(i));
      block(wing, w, 19.84, shoulder + 0.18, top(i));
      if (broad && i === 0) block(wing, 10.44, 24.7, shoulder + 0.03, shoulder - 1.8);
      if (broad && i === 1) block(wing, w, 34.09, shoulder - 1.01, top(i));
      if (upperRooms && i === 1)
        block(wing, w, upperRooms.front * 2, top(i) + upperRooms.rise + 0.11, top(i));
      block(wing, 1.64, 6.6, slope(2.71) + 0.9, shoulder);
    }
    // The short diagonal galleries stop at the lift room. Outside that
    // core the canopy is circular, with a walkable space underneath.
    block(t.base, 17.3, 17.3, shoulder, 4.55);
    const centre = t.width / 2 + 1.54;
    for (let i = 0; i < 4; i++) {
      const wing = offset(t.base, 0, 0, (i * Math.PI) / 2);
      block(offset(wing, centre, centre, Math.PI / 4), 5.3, 2.32, top(i), 6.91);
    }
    for (let i = 0; i < 5; i++) {
      const a = 6 + i * 0.84,
        x = 2 * Math.sqrt(14.36 ** 2 - a * a),
        z = 2 * (a + 0.84);
      block(t.base, x, z, 5.64, 4.55);
      block(t.base, z, x, 5.64, 4.55);
    }
    // Follow the fall of the four hips in sub-metre altitude steps.
    for (let j = 0; j < 14; j++) {
      const z = (reach * (j + 1)) / 14,
        y = slope((reach * j) / 14) + 0.16;
      const width = 2 * Math.min(half, z) + 0.14,
        depth = 2 * z + 0.14;
      block(t.base, width, depth, y, shoulder);
      if (width < depth) block(t.base, depth, width, y, shoulder);
    }
    for (const x of [-9.25, 9.25])
      for (const z of [-9.25, 9.25]) block(offset(t.base, x, z), 0.55, 0.55, 5.2);
  }
  for (const b of hostels) {
    const { hall, lift, arms } = hostelPlan(b.base);
    for (const part of [hall, lift])
      block(offset(b.base, part.x, part.z), part.w + 0.42, part.d + 0.42, 32.32);
    for (const a of arms) block(offset(b.base, a.x, a.z), a.w + 1.62, a.d + 1.63, 30);
  }
  block(offset(ly3, 0, -3.49), 43.1, 49.1, 24);
  for (const planter of lyBeds) block(planter, 2.72, 4.94, 2.28);
  for (const s of [-1, 1]) block(offset(ly3, s * 18.25, 25.85), 3.61, 7.78, 5.52);
  block(offset(ly3, 0, 25.6), 42.71, 9.6, 13, 4.38);
  for (const x of [-12, -4, 4, 12]) block(offset(ly3, x, 26.45), 1.09, 1.09, 5.6);
  for (const col of d6Inner) block(col, 0.55, 0.55, 5.36);
  for (const col of d6Columns) block(col, col.w, col.d, 11);
  for (const bay of parked) block(bay, 1.92, 4.41, 1.61 - (gateCars.includes(bay) ? rise : 0));
  for (const { frame, length } of railSpans) block(frame, length, 0.17, 2.16 - rise);
  for (let i = 1; i < cornerFence.length; i++)
    bar(cornerFence[i - 1]!, cornerFence[i]!, 0.308, 2.245);
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    block(offset(d6, 7.56 * Math.sin(a), 7.04 * Math.cos(a), a), 4.15, 15.11, 21.96);
    block(offset(d6, 14 * Math.sin(a), 13.02 * Math.cos(a), a), 8.39, 28.84, 21.96, 4.8);
  }
  // Leave the ground-floor recess open between the two stair towers.
  const {
    front,
    half,
    setback,
    soffit,
    posts,
    postZ,
    footWidth,
    joistDepth,
    towerWidth,
    towerReturn,
    rear: landingBay,
  } = exchangePorch;
  block(offset(front, 0, -(15.5 + setback) / 2), half * 2, 15.5 - setback, soffit);
  block(offset(front, 0, -7.67), half * 2 + 0.28, 15.54, 16.18, soffit);
  for (const s of [-1, 1])
    block(
      offset(front, s * (half + towerWidth / 2), -7.48 - towerReturn / 2),
      towerWidth,
      16.2 + towerReturn,
      25.5,
    );
  block(landingBay.front, 30.12, 8.06, 12.4, 5.87);
  for (const x of landingBay.posts)
    block(offset(landingBay.front, x, landingBay.postZ), 0.51, 0.51, 6.36);
  for (const x of posts) {
    block(offset(front, x, postZ), footWidth, footWidth, soffit);
    block(offset(front, x, -2.43), 0.56, 4.8, soffit, soffit - joistDepth);
  }
  const deck = exchangeTerrace;
  for (const b of exchange) {
    if (b.front === front) continue;
    block(b.base, b.width + 0.16, 15.94, b.h + 4);
    const covered = b.front === deck.front;
    const out = covered ? deck.out : 1.45;
    block(
      offset(b.front, 0, out / 2),
      covered ? deck.span + 0.07 : b.width + 0.56,
      out + 0.22,
      deck.height + 0.27,
      deck.height - 0.36,
    );
  }
  const firstWing = exchange[0]!;
  const outer = offset(firstWing.base, -firstWing.width / 2, 0, -Math.PI / 2);
  for (const side of [-1, 1]) block(offset(outer, side * 6.08, 0.38), 0.91, 0.75, 6.1);
  for (const x of deck.posts) block(offset(deck.front, x, deck.postZ), 0.48, 0.48, deck.height);
  block(offset(deck.corner, 3.26, 0.5), 6.75, 18.62, 24.97);
  block(offset(deck.corner, 1.79, 0.95), 4.5, 21.86, deck.height + 0.24, deck.height - 0.38);
  block(offset(deck.corner, ...deck.endPost), 0.54, 0.54, deck.height);
  for (let i = 1; i < promenade.length; i++) {
    const a = promenade[i - 1]!,
      b = promenade[i]!;
    block(pose(b.x, b.z), 0.34, 0.34, 2.9);
    block(along(a, b), distance(a, b) + 0.14, 1.54, 3.56, 2.78);
  }
  // Keep both arcade passages open beneath the sloping canopies. Each
  // neighbouring pair of Sculta arches shares one 0.84 m pier.
  block(offset(concert, 0, -1), 40.81, 25.05, 19.2);
  for (const s of [-1, 1]) {
    const face = offset(concert, 0, s * 12.26 - 1, s < 0 ? Math.PI : 0);
    for (let i = -8; i < 8; i++) {
      const end = i === -8 || i === 7;
      const x = (i + 0.5) * 2.72;
      block(offset(face, end ? x - Math.sign(x) * 0.211 : x, 2.17), end ? 0.422 : 0.844, 0.56, 7.5);
    }
    block(offset(face, 0, 2.17), 40.8, 0.56, 7.5, 4.275);
    block(offset(face, 0, 1.27), 41.61, 3.32, 8.58, 7.06);
  }
  for (const f of concertFins) {
    block(offset(f, 0, 2.6), 2.96, 0.91, 15.2);
    block(offset(f, 0, 2.6), 3.04, 1.71, 19.16, 14.16);
  }
  // The lookout is visible from the path. The lattice and eaves also
  // occupy space above the narrow central drum.
  for (let i = 0; i < 4; i++)
    block(offset(redTower, 0, 0, (i * Math.PI) / 4), 11.88, 4.922, pedestal + 10.6);
  block(redTower, 14.56, 14.56, pedestal + 14.3, pedestal + 10.45);
  block(redTower, 9.98, 9.98, pedestal + 37.25, pedestal + 14.1);
  // Visitors can stand in the recess under the two planted galleries.
  block(offset(activity, 0, -1.12), 97.6, 38.95, 22.95);
  block(offset(activity, 0, 19.92), 97.6, 3.55, 13.72, 4.14);
  for (let i = -7; i <= 7; i++)
    if (i !== 1) block(offset(activity, i * hallBay, 19.36), 2.21, 2.25, 4.21);
  block(offset(activity, hallBay, 18.64), 6.71, 0.89, 3.25);
  block(offset(activity, hallBay, 20.26), 8.35, 3.95, 3.8, 3.06);
  for (let i = 0; i < 4; i++)
    block(offset(activity, -40.11, -21.5, (i * Math.PI) / 4), 11.97, 5.04, 17.05);
  block(offset(activity, 3.44, -23.03), 78.1, 7.72, 13.67, 11.21);
  for (let i = -5; i <= 6; i++) block(offset(activity, i * hallBay, -24.12), 1.03, 1.05, 11.77);
  for (const s of [-1, 1]) block(offset(poolEntrance, 13.14 + s * 4.8, 4.23), 0.25, 0.25, 3.08);
  block(offset(poolEntrance, 13.15, 2.72), 10.12, 4.47, 3.37, 2.895);
  block(offset(poolEntrance, 13.15, 4.69), 10.23, 0.18, 3.975, 3.065);
  block(offset(sideGate, 0, 3.5), 12.1, 7.13, 4.78);
  for (const side of [-1, 1]) {
    block(offset(fitness, 4.3 * side, 0), 0.16, 6.56, 2.68);
    block(offset(fitness, 0, 1.25 * side), 3.79, 0.16, 1.26);
  }
  for (const [start, end] of [
    [0, 18],
    [19, 39],
    [40, 46],
  ] as const)
    block(
      offset(sportsLane, 15.56, -31 + (start + end) * 1.61),
      0.16,
      (end - start) * 3.22 + 0.15,
      2.07,
    );
  // Walk up the stairs and seating from the pitch. The canopy, rear
  // gallery and side parapets remain solid both when walking and in flight.
  block(offset(stand, 0, (1.82 + rearWall) / 2), 69.54, rearWall - 1.82, 7.78);
  block(offset(stand, 0, -1.55), 70.95, 16.06, 10.82, 6.09);
  block(offset(stand, 0, 4.34), 12.86, 2.72, 6.76, roomRoof);
  for (const { x, width } of serviceRooms) {
    block(
      offset(stand, x, (rearWall + roomFace + 0.14) / 2),
      width,
      roomFace + 0.14 - rearWall,
      roomRoof,
    );
    block(
      offset(stand, x, (rearWall + roomFace) / 2),
      width + 0.48,
      roomFace - rearWall + 1.01,
      roomRoof,
      roomRoof - 0.29,
    );
  }
  const west = serviceRooms[0]!;
  block(
    offset(stand, west.x - west.width / 2 - 0.08, (roomFace + rearWall - 0.22) / 2),
    0.23,
    1.49,
    2.61,
  );
  for (const [i, q] of westPassage.entries()) {
    for (const leg of q.legs) block(offset(stand, leg.x, leg.z), 0.3, 0.3, passageRoof);
    const next = westPassage[i + 1];
    if (!next) continue;
    const f = along(q.centre, next.centre);
    const ends = [q.far, q.near, next.far, next.near].map((p) =>
      inverse(f, local(stand, p.x, p.z)),
    );
    const extent = (key: "x" | "z") =>
      2 * Math.max(...ends.map((end) => Math.abs(end[key]))) + 0.16;
    block(f, extent("x"), extent("z"), passageRoof + 0.13, passageRoof - 0.39);
  }
  for (const side of [-1, 1]) {
    block(offset(stand, side * terrace.half, -2), 0.26, 8.2, 3.6);
    block(offset(stand, side * 7.52, terrace.front - 0.24), 0.56, 0.55, 1.13);
    block(offset(track, side * (pitch.half + 1.37), 0), 0.92, pitch.post * 2, 2.47);
    block(offset(track, side * (pitch.half + 0.31), 0), 0.76, pitch.post * 2, 2.58, 2.41);
    for (const x of aisles)
      block(offset(stand, x + (side * passage) / 2, -2.79), 0.195, 6.56, 3.64);
  }
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      block(offset(track, x * (pitch.half + 0.91), z * pitch.post), 1.97, 0.145, 2.57);
      block(offset(track, x * 55, z * 42), 0.31, 0.31, 18.6);
      block(offset(track, x * 55, z * 42), 4.31, 3.11, 19.86, 16.6);
      for (const f of courts) {
        const w = f.width / 2,
          d = f.depth / 2;
        if (x === 1) block(offset(f, 0, z * d), f.width, 0.1, 4);
        block(offset(f, x * w, z * (d + 1.36) * 0.5), 0.11, d - 1.36, 4);
        block(offset(f, x * (w - 2), z * (d - 0.08)), 0.35, 0.35, 9.89);
        block(offset(f, x * (w - 2), z * (d - 0.08)), 1.95, 1.95, 9.89, 8.99);
        if (x > 0)
          for (const center of f.centers) {
            if (f.basketball) {
              const { post, board, rim, height } = basket;
              block(offset(f, center, z * (d - post)), 0.28, 0.28, 3.66);
              block(
                offset(f, center, z * (d - (post + board) / 2)),
                0.38,
                board - post,
                3.74,
                2.64,
              );
              block(offset(f, center, z * (d - board)), 1.84, 0.16, 4, 2.87);
              block(offset(f, center, z * (d - rim)), 0.54, 0.61, height + 0.06, height - 0.47);
            } else if (z > 0) block(offset(f, center, 0), f.spacing * 0.69 + 0.08, 0.08, 1.08);
          }
      }
    }
  for (const s of [-1, 1]) {
    block(offset(bridge, 0, (s * bridgeWidth) / 2), bridgeLength, 0.135, 2.81);
    block(offset(island, s * 12, 0), 1.91, 4.4, 5);
    // The front ribs spread above the rail. Clear the full boardwalk
    // below them and meet the roof volume at 5.09 m.
    block(offset(island, s * islandSpring.x, islandSpring.z), 1.22, 2.16, 2.3);
    block(offset(island, s * (islandSpring.x - 0.46), islandSpring.z), 1.35, 3.56, 3.8, 2.3);
    block(offset(island, s * (islandSpring.x - 0.96), islandSpring.z), 1.86, 4.9, 5.09, 3.8);
  }
  for (const { x, z, w, d } of islandRails) block(offset(island, x, z), w + 0.21, d + 0.21, 1.27);
  block(offset(island, 0, 5.21), 19.32, 0.48, 4.52);
  block(island, 24.3, 22, 14.1, 5.09);
  for (let i = -14; i < 14; i++) {
    const a = (i * Math.PI) / 28,
      b = ((i + 1) * Math.PI) / 28;
    bar(
      local(island, 10.94 * Math.sin(a), 10.94 * Math.cos(a)),
      local(island, 10.94 * Math.sin(b), 10.94 * Math.cos(b)),
      0.38,
      5.69,
    );
  }
  function clear(x: number, z: number, feet: number, radius = 0.34, height = 1.81) {
    if (!Number.isFinite(x + z + feet)) return false;
    if (region.clear ? !region.clear(x, z, feet, radius, height) : !onCampus(x, z)) return false;
    if (feet <= foyer.ceiling && behindReception(x, z)) return false;
    const volumes = bins.get(key(x, z));
    if (!volumes) return true;
    for (const v of volumes) {
      if (feet > v.top || feet + height < v.floor) continue;
      const dx = x - v.x,
        dz = z - v.z;
      const across = Math.abs(dx * v.s + dz * v.c);
      if (across >= v.d + radius) continue;
      const along = Math.abs(dx * v.c - dz * v.s);
      // Preserve the original box comparison at exact contact, including
      // saved positions at the inside edge of the A3 return.
      if (v.rounded) {
        if (Math.max(0, along - v.w) ** 2 + across * across < (v.d + radius) ** 2) return false;
      } else if (along < v.w + radius) return false;
    }
    return true;
  }
  function dry(x: number, z: number, margin = 0) {
    if (lakeDistance(x, z) > 0.78 + margin) return true;
    const p = { x, z };
    if (deckAt(p) !== undefined) return true;
    return islandFloor(p, 0.54) !== undefined;
  }
  function walk(x: number, z: number, radius = 0.34) {
    return dry(x, z, Math.max(0, radius - 0.46)) && clear(x, z, support(x, z), radius);
  }
  // Use the same body for a single frame and for the entire descent.
  // Even a few centimetres of mismatch can stall a landing on the curb.
  function flightColumn(x: number, z: number, feet: number, travel = 0) {
    return clear(x, z, feet, 0.48, 1.95 + Math.max(0, travel));
  }
  function air(x: number, z: number, feet: number) {
    if (
      feet < foyer.ceiling &&
      (insideHall({ x, z }) || (Math.abs(x) < foyer.halfDoor && Math.abs(z - foyer.door) < 0.61))
    )
      return false;
    return (
      feet >= support(x, z) - 0.08 &&
      feet >= -3.3 &&
      (lakeDistance(x, z) > 0.5 || feet > -0.13) &&
      flightColumn(x, z, feet)
    );
  }
  function landing(x: number, z: number, feet: number) {
    const floor = support(x, z);
    return dry(x, z, 0.02) && flightColumn(x, z, floor, feet - floor);
  }
  return { walk, air, landing, clear, dry, flightColumn };
}
export type Navigation = ReturnType<typeof navigation>;
