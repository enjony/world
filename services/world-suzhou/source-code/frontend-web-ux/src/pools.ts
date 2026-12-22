import { lerp, sample, type Point, type Vec } from "./geography";
import { tone } from "./mesh";
import { Work } from "./workshop";
import { Earth, Rock } from "./finishes";
import { inPond, onPath, ponds, paths } from "./park";
import { nearHall, roundDoor } from "./park-plan";
import { type Leaves, shrub } from "./foliage";

// Fractured limestone with an offset crest. The bottom ring sinks into
// the pond bank, avoiding gaps along the irregular survey polygons.
export function crag(b: Work, x: number, z: number, y: number, r: number, h: number, id: number) {
  const n = 7;
  const t = 0x858474;
  const pts = [0, 0.48, 0.85, 1].map((v, j) =>
    Array.from({ length: n }, (_, i): Vec => {
      const a = ((i + sample(id + 11 * i + j) * 0.29) * Math.PI * 2) / n;
      const m = [0.94, 1, 0.75, 0.37][j]! * r * (0.65 + sample(id + i * 14 + j) * 0.577);
      return [
        x + m * Math.cos(a) + r * v * 0.193,
        y + h * (v + sample(id * i + j + 9) * 0.16),
        z + 0.829 * m * Math.sin(a),
      ];
    }),
  );
  b.surface = Earth;
  for (let j = 0; j < 3; j++) {
    const a = pts[j]!,
      c = pts[j + 1]!;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      b.tri(a[k]!, a[i]!, c[i]!, tone(t, 0.49 + 0.16 * j + sample(id + i) * 0.32));
      b.tri(a[k]!, c[i]!, c[k]!, tone(t, 0.65 + 0.16 * j + sample(id + i * 3) * 0.24));
      if (j === 2) b.tri(c[i]!, [x + 0.184 * r, y + 1.067 * h, z], c[k]!, 0x95927c);
    }
  }
}

function lotus(b: Work, x: number, z: number, id: number, fine: boolean) {
  const h = -0.41 + sample(id + 7) * 0.524,
    r = 0.236 + 0.222 * sample(id);
  const a = sample(id + 988) * 6.28;
  const n = fine ? 13 : 8,
    green = tone(id % 3 === 2 ? 0x669044 : 0x629151, 0.62 + 0.57 * sample(id + 1));
  b.surface = 0;
  const point = (i: number): Vec => {
    const c = a + (i * (2 * Math.PI - 0.271)) / n;
    const m = r * (1 + Math.sin(i * 6.63) * 0.13);
    return [
      x + Math.cos(c) * m,
      h + 0.07 + Math.sin(c * 4) * 0.014 + Math.cos(c) * r * 0.203,
      z + Math.sin(c) * m,
    ];
  };
  for (let i = 0; i < n; i++) {
    b.tri([x, h, z], point(i + 1), point(i), tone(green, 0.91 + (i % 3) * 0.073));
  }
  if (h > -0.31 && fine) b.pole(x, -0.56, z, 0.009, h + 0.56, 0x365734, 4);
  if (id % 8 || !fine) return;
  const y = h + 0.356;
  b.pole(x + 0.124, -0.55, z, 0.008, y + 0.55, 0x527339, 5);
  for (let j = 0; j < 11; j++) {
    const v = j * 2.3999;
    const length = 0.128 - 0.039 * (j % 2);
    const petal = (s: number, t: number, w: number): Vec => [
      x + 0.124 + length * s * Math.cos(v) - Math.sin(v) * w,
      y + t + 0.108 * (j % 2) * s,
      z + length * s * Math.sin(v) + Math.cos(v) * w,
    ];
    const l = petal(0.562, 0.026, -0.047),
      r = petal(0.562, 0.026, 0.047);
    const c = petal(0.44, 0.079, 0),
      tip = petal(1, 0.151, 0);
    b.tri(petal(0, 0, 0), l, c, 0xffdfda);
    b.tri(c, r, petal(0, 0, 0), 0xffcacd);
    b.tri(l, tip, c, 0xf18494);
    b.tri(c, tip, r, 0xfba3b4);
  }
  b.pole(x + 0.124, y + 0.028, z, 0.042, 0.067, 0xf5bc41, 7);
}

const centers: Point[] = [
  [-546, -1272],
  [-535, -1266],
  [-520, -1264],
  [-522, -1273],
  [-500, -1276],
  [-563, -1264],
  [-558, -1253],
  [-549, -1240],
  [-544, -1221],
  [-602, -1272],
  [-424, -1252],
  [-360, -1240],
  [-399, -1246],
  [-407, -1277],
];
export function patch(b: Work, x: number, z: number, id: number, close: boolean) {
  const count = close ? 237 : 88;
  for (let i = 1; i < count; i++) {
    const a = i * 2.39996,
      r = Math.sqrt(i / count) * 6.82;
    const shape =
      r * (1 + 0.26 * Math.cos(a * 3 + id) + 0.11 * Math.sin(a * 7 + 1.394 * id)) +
      0.28 * (0.5 - sample(i + 24));
    const u = x + shape * Math.cos(a),
      v = z + shape * Math.sin(a) * 0.681;
    if (inPond(u, v) && !onPath(u, v, 1.27) && !nearHall(u, v, 0.46))
      lotus(b, u, v, i + id * 273, close);
  }
}
export function lakeBorders(b: Work, plants: Leaves) {
  const all = ponds.flat();
  all.forEach((ring, m) =>
    ring.forEach(([x, z], i) => {
      const [a, d] = ring[(i + 1) % ring.length]!;
      const n = Math.max(1, Math.round(Math.hypot(x - a, z - d) / 1.286));
      for (let j = 0; j < n; j++) {
        const id = m * 12161 + i * 376 + j,
          r = sample(id + 132);
        const u = lerp(x, a, j / n),
          v = lerp(z, d, j / n);
        if (
          onPath(u, v, 1.41) ||
          nearHall(u, v, 0.89) ||
          Math.hypot(u - roundDoor.x, v - roundDoor.z) < 2.55
        )
          continue;
        crag(b, u, v, -0.777, 0.617 + 0.61 * r, 0.76 + 0.52 * sample(id + 3), id);
        if (r > 0.39) shrub(plants, [u, -0.054, v], 0.76 + 0.51 * r, id, 0x6b833e);
      }
    }),
  );
}
export function lotusBeds(add: (x: number, z: number, build: (work: Work) => void) => void) {
  centers.forEach(([x, z], i) => {
    add(x, z, (work) => patch(work, x, z, i, Math.abs(x + 534) < 76));
  });
}
export function crossings(b: Work) {
  b.surface = Rock;
  for (const [id, bridge, line] of paths) {
    if (!bridge || id === 485084818) continue;
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1]!,
        [u, v] = line[i]!;
      const d = Math.hypot(x - u, z - v);
      if (d < 0.27) continue;
      const a = Math.atan2(v - z, u - x);
      b.box((x + u) / 2, -0.063, (z + v) / 2, d + 0.119, 0.242, 1.936, 0x8f836f, a);
      const n = Math.max(1, Math.ceil(d / 2.973));
      for (const side of [-1, 1]) {
        const p = (s: number, y: number): Vec => [
          x + (u - x) * s - side * Math.sin(a) * 0.843,
          y,
          z + (v - z) * s + side * Math.cos(a) * 0.843,
        ];
        b.beam(p(0, 0.136), p(1, 0.136), 0.154, 0.158, 0x978b77);
        for (let j = 0; j < n; j++) {
          const [px, , pz] = p((j + 0.5) / n, 0);
          b.pole(px, -0.732, pz, 0.168, 0.725, 0x767566, 7);
        }
      }
    }
  }
}
