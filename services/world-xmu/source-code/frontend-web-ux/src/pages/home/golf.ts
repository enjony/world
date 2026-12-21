import { type Campus, post, round } from "./campus";
import { gallery } from "./golf-grade";
import { galleryPoint, rangeOutline, onRange } from "./golf-plan";
import { GradedPaving } from "./graded-paving";
import { distanceToSegment, edgeDistance, inside, map } from "./geography";
import { terrainHeight } from "./relief";

const bays = 18;
const step = (gallery.end - gallery.start) / bays;
const white = "#f3f2e7",
  stone = "#d7d6c9",
  green = "#175846",
  steel = "#414d4c";
const storey = 4.26;

// The distant aerial crowns fade at street level. Keep a broken belt
// of trees on the flanks of the gully when standing at a tee.
function treeLine(c: Campus) {
  const { seed } = c;
  c.seed = 152570613;
  c.place();
  for (let i = 0; i < rangeOutline.length; i++) {
    const [x, z] = rangeOutline[i]!,
      [u, v] = rangeOutline[(i + 1) % rangeOutline.length]!;
    const d = Math.hypot(u - x, v - z);
    if (d < 7) continue;
    const m = 7 + c.rnd() * 4;
    const px = (x + u) / 2 - ((v - z) * m) / d,
      pz = (z + v) / 2 + ((u - x) * m) / d;
    if (onRange(px, pz) || c.game.solid(px, pz, 3.8)) continue;
    if (
      map.roads.some(([, w, , p]) =>
        p.some((a, j) => j > 0 && distanceToSegment(px, pz, a, p[j - 1]!) < w / 2 + 3),
      )
    )
      continue;
    c.tree(px, pz, false, 1.45 + c.rnd() * 0.81);
  }
  c.seed = seed;
}

function fairway(c: Campus) {
  const paint = new GradedPaving(c);
  (c.scene.userData.pavedAreas ??= []).push(rangeOutline);
  c.game.areas.push({
    name: "高尔夫教学练习场",
    en: "Golf Practice Range",
    outline: rangeOutline,
    color: "#a4cc62",
  });
  paint.polygon(rangeOutline, 0, "#70a442", (x, z) => {
    const rough = Math.min(1, edgeDistance(rangeOutline, x, z) / 9);
    return (
      (0.64 + 0.36 * rough) *
      (1 + 0.073 * Math.cos(0.51 * x - 0.35 * z) + 0.042 * Math.sin(z * 0.22))
    );
  });
  // Concentric drainage strip and the fine white arc in front of the tees.
  for (let i = 0; i < bays; i++) {
    const a = gallery.start + i * step,
      b = a + step;
    for (const [r, w, y, tint] of [
      [63.4, 1, 0.014, "#807d57"],
      [62.9, 0.14, 0.021, stone],
      [56.8, 0.09, 0.018, "#ede9cb"],
    ] as const) {
      paint.quad(
        [galleryPoint(a, r), galleryPoint(a, r + w), galleryPoint(b, r + w), galleryPoint(b, r)],
        y,
        0.012,
        tint,
      );
    }
  }
  c.place(-82.93, -666.8, -0.055);
  paint.box(0, 0, 0, 3.3, 0.028, 7.1, "#b7b19c");
  paint.finish();
  // Distance boards along the centre line, in metres from the front apron.
  const heading = 0.574;
  for (const distance of [50, 100, 150]) {
    c.place(-56.5 - Math.sin(heading) * distance, -674.5 - Math.cos(heading) * distance, heading);
    c.base = terrainHeight(c.ox, c.oz);
    for (const s of [-1, 1]) c.support(0.72 * s, 0.47, 0, 0.075, 1.05, 0.08, steel);
    c.box(0, 0.89, 0, 2.02, 1.05, 0.09, "#eeac43");
    c.sign(String(distance), 0, 0.89, 0.052, 1.89, 0.92, "#ffdc75", "#853d23");
    c.solid(0, 0, 2, 0.12, 1.4);
  }
  c.base = undefined;
  for (const [x, z] of [
    [-50, -709],
    [-119, -737],
  ] as const) {
    c.place(x, z, 0.54);
    c.add(post, 0, 1.16, 0, 0.028, 2.36, 0.028, white);
    for (let j = 0; j < 6; j++)
      c.box(
        0.075 + j * 0.14,
        2.1 + 0.013 * j,
        0.038 * Math.sin(j),
        0.15,
        0.45 - 0.065 * j,
        0.027,
        "#e23729",
      );
  }
  if (!c.high) return;
  // A separate sequence keeps other districts' planting deterministic.
  for (let i = 1; i <= 280; i++) {
    const x = -27 - ((i * 37.37) % 99),
      z = -679 - ((i * 56.61) % 91);
    if (!inside(rangeOutline, x, z) || Math.hypot(x - gallery.x, z - gallery.z) > 54) continue;
    c.place(x, z);
    c.add(round, 0, 0.026, 0, 0.032, 0.032, 0.032, "#ffffee");
  }
}

function tee(c: Campus, y: number, i: number) {
  c.box(0, y + 0.026, -3.02, 2.03, 0.046, 2.41, "#1a6548");
  c.box(-1.03, y + 0.044, -3.02, 0.065, 0.043, 2.42, "#b8c381");
  c.box(1.26, y + 0.39, -3.09, 0.066, 0.67, 2.16, green);
  for (const v of [-4.11, -2.08]) c.box(1.26, y + 0.41, v, 0.07, 0.81, 0.07, steel);
  c.box(1.26, y + 0.78, -3.09, 0.085, 0.074, 2.16, "#adc5ab");
  if (!y) c.solid(1.26, -3.09, 0.066, 2.16, 0.82);
  const column = i % 2 === 0;
  if (column) {
    c.add(post, -1.49, y + 2.02, -0.77, 0.29, 4.15, 0.29, "#fffefa");
    if (!y) c.solid(-1.49, -0.77, 0.58, 0.58, 8.4);
    c.box(0.34, y + 1.16, 4.47, 1.16, 2.32, 0.13, "#78503b");
    c.box(0.35, y + 1.1, 4.38, 1, 2.2, 0.08, "#b97b46");
  }
  if (!column) {
    c.box(0, y + 0.4, 3.47, 2.38, 0.1, 0.51, "#425765");
    for (const x of [-0.82, 0.82]) c.box(x, y + 0.21, 3.5, 0.09, 0.42, 0.16, steel);
  }
  if (!c.high) return;
  // Trays, tee, back row of folding seats and ceiling fixtures.
  c.box(-1.24, y + 0.083, -3.2, 0.32, 0.15, 1.42, "#344842");
  for (let j = 0; j < 5; j++)
    c.add(round, -1.24, y + 0.175, -3.7 + 0.106 * j, 0.048, 0.048, 0.048, white);
  c.add(round, 0.49, y + 0.085, -3.5, 0.043, 0.043, 0.043, white);
  if (column) c.box(-0.03, y + 3.8, 0.17, 1.8, 0.053, 0.24, "#fffde4");
  else {
    for (const x of [-0.82, 0, 0.82]) {
      c.box(x, y + 0.71, 3.74, 0.65, 0.55, 0.12, "#324960", 0, 0, -0.1);
    }
  }
}
function endScreen(c: Campus, a: number) {
  c.place(...galleryPoint(a), a);
  c.box(0, 4.68, 0, 0.21, 0.8, 9.8, white);
  for (const z of [-4.83, -2.415, 0, 2.415, 4.83]) c.box(0, 6.69, z, 0.11, 3.32, 0.12, "#75543a");
  // Two families of diagonals, clipped to the rectangular timber screen.
  const gap = c.high ? 0.52 : 0.91;
  for (let z = -6.32; z < 6.38; z += gap) {
    const lo = Math.max(-1.59, -4.8 - z),
      hi = Math.min(1.59, 4.8 - z),
      mid = (lo + hi) / 2;
    for (const s of [-1, 1])
      c.box(
        0,
        6.69 + s * mid,
        z + mid,
        0.055,
        (hi - lo) * Math.SQRT2,
        0.07,
        "#805e3e",
        0,
        0,
        (s * Math.PI) / 4,
      );
  }
}

function clubhouse(c: Campus) {
  c.base = gallery.floor;
  for (let i = 0; i < bays; i++) {
    const a = gallery.start + (i + 0.5) * step;
    c.place(...galleryPoint(a), a);
    const w = (v: number) => 2 * (gallery.radius + v) * Math.tan(step / 2) + 0.014;
    c.support(0, -0.107, 0, w(5.3), 0.22, 10.5, stone);
    c.box(0, 4.04, 0, w(5.3), 0.44, 10.5, white);
    c.box(0, 4.21, 4.73, w(5), 8.42, 0.38, "#b6b8aa");
    c.box(0, 4.03, -5.24, w(-5.12), 0.46, 0.18, "#fffefb");
    for (const y of [0, storey]) {
      c.box(0, y + 0.26, 4.51, w(4.5), 0.52, 0.09, "#978f7c");
      c.box(0, y + 3.61, 4.34, w(4.5), 0.44, 0.45, "#8b9085");
      c.box(0, y + 3.77, -0.77, w(0.5), 0.25, 0.54, stone);
    }
    c.solid(0, 4.73, w(5), 0.38, 8.5);
    for (const y of [0, storey]) tee(c, y, i);
    if (i % 2) c.solid(0, 3.54, 2.38, 0.57, 0.94);
    // White ribs and recessed clerestory beneath the metal canopy.
    c.box(0, 8.27, -4.45, w(-4.36), 0.31, 0.24, white);
    c.box(0, 8.45, -4.15, w(-4), 0.41, 0.13, steel);
    c.box(-1.43, 8.34, -4.48, 0.14, 0.56, 1.92, white);
    c.box(0, 8.74, -5.69, w(-5.57), 0.29, 0.105, "#ecf0ec");
    c.box(0, 8.56, -0.1, w(5.6), 0.24, 11.15, stone);
    c.rooftop = true;
    c.box(0, 8.77, 0, w(5.7), 0.22, 11.31, "#697276");
    c.rooftop = false;
    for (const s of [-1, 1]) c.box(0, 8.72, 5.65 * s, w(5.7), 0.35, 0.105, white);
    if (c.high) {
      c.box(0, 8.898, 0, 0.072, 0.049, 11.2, "#a4a9aa");
      c.box(-1.38, 8.005, -4.72, 0.3, 0.19, 0.38, steel, 0, 0, -0.21);
      c.box(-1.38, 7.967, -4.926, 0.26, 0.145, 0.04, white, 0, 0, -0.21);
    }
  }
  endScreen(c, gallery.start);
  endScreen(c, gallery.end);
  c.place(...galleryPoint(gallery.start), gallery.start);
  c.box(0, 4.04, 0, 0.18, 0.73, 10.43, white);
  c.sign("高尔夫教学练习场", -0.103, 4.04, 0, 5.42, 0.63, "#225948", "#fff6df", -Math.PI / 2);
}

export function golfRange(c: Campus) {
  const { ox, oz, axis, base, lot, rooftop } = c;
  c.lot = "";
  c.base = undefined;
  c.rooftop = false;
  treeLine(c);
  fairway(c);
  clubhouse(c);
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.rooftop = rooftop;
}
