import * as T from "three";
import parts from "../../../data/survey/museum-parts.json" with { type: "json" };
import { local, museumGate, type Point, type Vec } from "./geography";
import { Glass, Lime } from "./finishes";
import { distance, type Batch } from "./mesh";

type Part = [
  id: number,
  ring: Point[],
  top: number,
  bottom: number,
  rise: number,
  shape: string,
  direction: number,
  wall: string,
  roof: string,
  wallColour: string,
  roofColour: string,
];
export const components = parts as Part[];
const stone = 0x474849;
const plaster = 0xf8f5e9;
function paint(material: string, colour: string) {
  if (material === "glass") return colour === "#f2e8cd" ? 0xc4b8a0 : 0x749699;
  if (material === "roof_tiles") return 0x676767;
  if (colour === "#ffffff") return plaster;
  return colour ? parseInt(colour.slice(1), 16) : stone;
}

function projection(points: Point[], angle: number) {
  const dot = ([x, z]: Point) => x * Math.sin(angle) - z * Math.cos(angle);
  const projected = points.map(dot);
  const start = Math.min(...projected);
  const width = Math.max(...projected) - start;
  return { width, ratio: (p: Point) => (dot(p) - start) / width };
}

// Cut the actual surveyed polygon through the ridge. Gable ends need
// their own vertex at the apex, including non-rectangular skylights.
function split(points: Point[], distance: (point: Point) => number) {
  const sides: [Point[], Point[]] = [[], []];
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!,
      b = points[(i + 1) % points.length]!;
    const u = distance(a),
      v = distance(b);
    if (u <= 0) sides[0].push(a);
    if (u >= 0) sides[1].push(a);
    if (u * v >= 0) continue;
    const t = u / (u - v);
    const meet: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    sides[0].push(meet);
    sides[1].push(meet);
  }
  return sides;
}

export function roofPlan([, points, top, bottom, rawRise, shape, direction]: Part) {
  const rise = Math.min(rawRise, top - bottom);
  const eave = top - rise;
  const flat = () => top;
  if (shape === "flat" || !rise) return { rims: [points], level: flat };
  // OSM slope azimuth is the downhill direction clockwise from true north.
  if (shape === "skillion") {
    const { ratio } = projection(points, (direction * Math.PI) / 180);
    return { rims: [points], level: (p: Point) => top - rise * ratio(p) };
  }
  // The gallery wings and entrance run on the gate's orthogonal axes.
  // The rear pavilion and its lantern use the edges of their own squares.
  const a =
    shape === "pyramidal"
      ? Math.atan2(points[1]![1] - points[0]![1], points[1]![0] - points[0]![0])
      : museumGate.angle;
  let u = projection(points, a),
    v = projection(points, a + Math.PI / 2);
  if (u.width > v.width) [u, v] = [v, u];
  const cross = (p: Point) => u.ratio(p) - 0.5;
  const halves = split(points, cross);
  if (shape === "gabled")
    return { rims: halves, level: (p: Point) => top - rise * 2 * Math.abs(cross(p)) };
  // For the long hip, the ridge ends half a short span from each end.
  // Clip each half against both hip planes so no triangle crosses a fold.
  const hip = shape === "hipped" ? v.width / u.width : 1;
  const endSlope = (p: Point) => 0.5 - Math.min(v.ratio(p), 1 - v.ratio(p)) * hip;
  const rims = halves.flatMap((half) => {
    const [left, rest] = split(half, (p) => v.ratio(p) * hip + Math.abs(cross(p)) - 0.5);
    const [right, middle] = split(rest, (p) => (1 - v.ratio(p)) * hip + Math.abs(cross(p)) - 0.5);
    return [left, right, middle].filter((poly) => poly.length > 2);
  });
  return {
    rims,
    level: (p: Point) => Math.max(eave, top - rise * 2 * Math.max(Math.abs(cross(p)), endSlope(p))),
  };
}

function patch(b: Batch, contour: Point[], y: (p: Point) => number, tint: number, upside = true) {
  const vertices = contour.map(([x, z]): Vec => [x, y([x, z]), z]);
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(
    contour.map((p) => new T.Vector2(...p)),
    [],
  )) {
    const a = vertices[i!]!,
      c = vertices[j!]!,
      d = vertices[k!]!;
    if (Math.abs((a[0] - c[0]) * (a[2] - d[2]) - (a[2] - c[2]) * (a[0] - d[0])) < 0.00001) continue;
    if (upside) b.tri(d, c, a, tint);
    else b.tri(a, c, d, tint);
  }
}

// The four short walls around each skylight are separate survey strips.
// Cut one diamond through both long faces and line the reveal in dark stone.
function lanternWall(b: Batch, sides: [Point, Point][], low: number, high: number) {
  const [front, back] = sides.sort(([a, c], [d, e]) => distance(d, e) - distance(a, c));
  const mid = high - 1.43;
  const cut = (edge: [Point, Point]) => {
    const [a, c] = edge;
    const w = distance(a, c) / 2;
    const place = (x: number, y: number): Vec => {
      const t = 0.5 + x / (2 * w);
      return [c[0] + (a[0] - c[0]) * t, y, c[1] + (a[1] - c[1]) * t];
    };
    const rim = [
      new T.Vector2(-w, low),
      new T.Vector2(w, low),
      new T.Vector2(w, high),
      new T.Vector2(-w, high),
    ];
    const hole = [
      new T.Vector2(0, mid - 0.477),
      new T.Vector2(0.455, mid),
      new T.Vector2(0, mid + 0.477),
      new T.Vector2(-0.455, mid),
    ];
    const vertices = [...rim, ...hole].map((p) => place(p.x, p.y));
    b.surface = Lime;
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(rim, [hole]))
      b.tri(vertices[i!]!, vertices[j!]!, vertices[k!]!, plaster);
    return vertices.slice(4);
  };
  const outer = cut(front!);
  const inside = cut(back!);
  // The inside face looks in the opposite direction.
  const inner = [inside[0]!, inside[3]!, inside[2]!, inside[1]!];
  b.surface = 0;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    b.quad(outer[i]!, outer[j]!, inner[j]!, inner[i]!, 0x30373b);
    b.beam(outer[i]!, outer[j]!, 0.1, 0.095, stone);
  }
  b.surface = Glass;
  b.quad(inner[0]!, inner[1]!, inner[2]!, inner[3]!, 0x293c47);
}

export function museumShell(b: Batch, recessedEntry = false) {
  // Trim shared edges only once. Draw no internal gable across a ridge.
  const members = new Set<string>();
  function seam(a: Vec, c: Vec, w: number, tint = stone) {
    const ends = [a.join(","), c.join(",")].sort().join("/");
    if (members.has(ends) || Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]) < 0.045) return;
    members.add(ends);
    b.surface = 0;
    b.beam(a, c, w, w, tint);
  }
  for (const part of components) {
    const [id, ring, top, bottom, rise, shape, , wall, roof, wallColour, roofColour] = part;
    const { rims, level } = roofPlan(part);
    const cap = paint(roof, roofColour),
      face = paint(wall, wallColour);
    const sheet = bottom > 0 && rise > 0;
    // Keep the glass canopies open from below. Solid raised masonry
    // and columns keep their tagged min_height.
    const base = (p: Point) => (sheet ? level(p) - 0.104 : bottom);
    const edges = new Map<string, [Point, Point]>();
    for (const rim of rims) {
      b.surface = roof === "glass" ? Glass : 0;
      patch(b, rim, level, cap);
      if (bottom > 0) {
        b.surface = sheet && roof === "glass" ? Glass : 0;
        patch(b, rim, base, sheet ? cap : stone, false);
      }
      const clockwise = T.ShapeUtils.isClockWise(rim.map((p) => new T.Vector2(...p)));
      for (let j = 0; j < rim.length; j++) {
        const a = rim[j]!,
          c = rim[(j + 1) % rim.length]!;
        const key = [a.join(","), c.join(",")].sort().join("/");
        if (!edges.delete(key)) edges.set(key, clockwise ? [c, a] : [a, c]);
      }
    }
    if (!bottom) {
      b.surface = 0;
      patch(b, ring, base, stone, false);
    }
    const lantern = shape === "flat" && top > 16 && wall === "plaster";
    if (lantern) {
      const sides = [...edges.values()].filter(([a, c]) => distance(a, c) > 4);
      lanternWall(b, sides, 0.56, top - rise);
    }
    for (const [a, c] of edges.values()) {
      const dx = c[0] - a[0],
        dz = c[1] - a[1],
        length = Math.hypot(dx, dz);
      if (length < 0.002) continue;
      const pa = (h: number): Vec => [a[0], h, a[1]],
        pc = (h: number): Vec => [c[0], h, c[1]];
      const ha = level(a),
        hc = level(c);
      const outer = (p: Point) =>
        Math.abs(local(...p, museumGate, museumGate.angle)[1] + 23.16) < 0.1;
      // The measured canopy projects from a glazed door, not a masonry end.
      const entry = id === 1498433396 && outer(a) && outer(c);
      const tint = entry || sheet ? stone : face;
      const curb =
        bottom === 0 && !entry && Math.min(ha, hc) > 2.5 && wall === "plaster" ? 0.56 : 0;
      const lowA = base(a) + curb,
        lowC = base(c) + curb;
      b.surface = 0;
      if (curb) b.quad(pc(0), pa(0), pa(curb), pc(curb), stone, 0x343435);
      b.surface = wall === "glass" || entry ? Glass : wall === "plaster" ? Lime : 0;
      const band = shape === "flat" && rise > 0 && top - rise > lowA + 0.1 ? rise : 0;
      // The game supplies an inset vestibule and a circular stone screen.
      // The unadorned white model keeps the full front plane instead.
      if (!(entry && recessedEntry) && !(lantern && length > 4))
        b.quad(pc(lowC), pa(lowA), pa(ha - band), pc(hc - band), entry ? 0x4f696b : tint);
      if (band) {
        b.surface = 0;
        b.quad(pc(hc - band), pa(ha - band), pa(ha), pc(hc), cap);
      }
      if (length > 0.41 && (ha > 2 || hc > 2)) {
        seam(pa(ha), pc(hc), sheet ? 0.111 : 0.143);
        if (!sheet && wall !== "metal" && length > 1.6) seam(pa(bottom), pa(ha), 0.149);
      }
    }
  }
  return members.size;
}
