import { frame, tone } from "./mesh";
import { Flags, Lime, Wood, Grass, Tile, Rock } from "./finishes";
import { gilt, glazed, ivory, vermilion, walnut, joint, skirt } from "./eaves";
import { beds, fieldPiers, galleries, halls, head, kiosks, side, wingEnd } from "./site";
import { nearLine, sample, type Vec } from "./geography";
import { eastWalk, stripRoad } from "./terrain";
import { Leaves, shrub } from "./foliage";
import { Work } from "./workshop";
import type * as T from "three";

function shelter(b: Work, x: number, z: number, r: number, a: number, edges: number) {
  const at = (q: number, t: number, offset = 0): Vec => {
    const s = (q / edges) * Math.PI * 2 + a;
    const l = (r + 1.25) * (1 - t);
    return [x + l * Math.cos(s), 3.865 + t * 0.93 + t * t * 1.663 + offset, z + l * Math.sin(s)];
  };
  for (let i = 0; i < edges; i++) {
    const v = (i / edges) * Math.PI * 2 + a;
    joint(b, [x + Math.cos(v) * r, 3.066, z + Math.sin(v) * r], v - Math.PI / 2, 0.658);
    b.beam(at(i, 0.241, -0.97), at(i + 1, 0.241, -0.97), 0.212, 0.24, vermilion);
    const node = (s: number, t: number, dy = 0): Vec => {
      const [x0, y0, z0] = at(i, t),
        [x1, , z1] = at(i + 1, t);
      return [
        x0 + (x1 - x0) * s,
        y0 + dy + 0.984 * Math.pow(1 - t, 3) * Math.pow(s * 2 - 1, 4),
        z0 + (z1 - z0) * s,
      ];
    };
    for (let j = 0; j < 12; j++) {
      const l = j / 12,
        h = (j + 1) / 12;
      b.surface = Wood;
      b.beam(node(l, 0, -0.14), node(h, 0, -0.14), 0.131, 0.263, vermilion);
      b.beam(node(l, 0), node(l, 0.67, -0.22), 0.098, 0.103, walnut);
      b.surface = Tile;
      for (let k = 0; k < 6; k++) {
        const t = k / 6,
          u = (k + 1) / 6;
        if (k === 5) {
          b.tri(node(l, t), node(h, t), node(h, 1), glazed);
          b.tri(node(h, t, -0.081), node(l, t, -0.081), node(l, 1, -0.081), 0x532b21);
        } else {
          b.quad(node(l, t), node(h, t), node(h, u), node(l, u), glazed);
          b.quad(
            node(h, t, -0.081),
            node(l, t, -0.081),
            node(l, u, -0.081),
            node(h, u, -0.081),
            0x532b21,
          );
        }
        b.beam(
          node(l, t, 0.03),
          node(l, u, 0.03),
          j === 0 ? 0.208 : 0.066,
          j === 0 ? 0.176 : 0.069,
          j === 0 ? 0x57585b : 0x434853,
        );
      }
    }
    b.part("tail", node(0, 0), v, glazed, 0.525);
    b.part("bell", node(0, 0.036, -0.572), 0, gilt, 0.906);
  }
  b.part("finial", at(0, 1), 0, 0x806438);
  b.surface = Flags;
  // Rotate the polygonal plinth with the post grid. A square turned by
  // 45 degrees would otherwise leave each column beyond the slab.
  b.pole(x, 0, z, r + 0.49, 0.069, 0xcbbaa5, edges, r + 0.49, a);
}
function loggias(b: Work) {
  for (const path of galleries) {
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1]!,
        [u, v] = path[i]!;
      const w = Math.hypot(u - x, v - z) * 0.5,
        a = Math.atan2(v - z, u - x);
      const { at, box } = frame(b, (x + u) / 2, (z + v) / 2, a);
      b.surface = Flags;
      // The last column pair stands 0.74 m short of the north wall.
      // Continue the paving under their bases to the south hall sill.
      const apron = path === galleries[0] && i === path.length - 1 ? 0.7 : 0;
      box(apron / 2, 0.006, 0, 2 * w + 0.17 + apron, 0.079, 3.84, 0xc9bba8);
      for (const sign of [-1, 1]) {
        b.surface = Wood;
        box(0, 3.14, sign * 1.47, 2 * w + 0.49, 0.236, 0.221, vermilion);
        box(0, 3.348, sign * 1.47, 2 * w + 0.49, 0.11, 0.175, walnut);
        const roof = (t: number, s: number, dy = 0) =>
          at(
            (w + 0.67) * s,
            3.533 + 0.46 * t + 0.66 * t * t + 0.13 * Math.pow(s, 8) + dy,
            sign * 2.326 * (1 - t),
          );
        b.surface = Tile;
        for (let j = 0; j < 4; j++) {
          const s = j / 2 - 1,
            r = (j + 1) / 2 - 1;
          for (let k = 0; k < 4; k++) {
            const t = k * 0.25,
              q = t + 0.25;
            b.quad(roof(t, s), roof(t, r), roof(q, r), roof(q, s), glazed);
            b.quad(
              roof(t, s, -0.144),
              roof(t, r, -0.144),
              roof(q, r, -0.144),
              roof(q, s, -0.144),
              0x482319,
            );
          }
          b.beam(roof(0, s), roof(0, r), 0.129, 0.162, 0x474953);
          b.beam(roof(0, s, -0.185), roof(0, r, -0.185), 0.102, 0.146, vermilion);
        }
        const n = Math.floor(w * 6.1);
        for (let k = 1; k < n; k++) {
          const p = (2 * k) / n - 1;
          b.beam(roof(0, p, -0.168), roof(0.357, p, -0.25), 0.066, 0.105, walnut);
          b.beam(roof(0, p, 0.037), roof(0.42, p, 0.026), 0.068, 0.072, 0x494b53);
        }
      }
      box(0, 4.717, 0, 2 * w + 1.43, 0.228, 0.25, glazed);
    }
  }
  for (const [x, z] of fieldPiers) {
    b.surface = Wood;
    b.part("plinth", [x, 0.05, z], 0, 0x8c8172, 0.81);
    b.pole(x, 0.241, z, 0.162, 3.221, vermilion, 9, 0.154);
    b.pole(x, 2.974, z, 0.189, 0.062, gilt, 9);
    b.box(x, 3.372, z, 0.46, 0.35, 0.472, walnut);
    b.part("gong", [x, 3.33, z], 0, vermilion, 1.25);
  }
  for (const s of [-1, 1]) {
    const x = head(s);
    const node = (t: number, u: number): Vec => [
      x + u,
      6.91 - 3.46 * t + 1.192 * (1 - Math.pow(Math.abs(u) / 2.401, 0.57)),
      (side + (wingEnd - side) * t) * s,
    ];
    for (const k of [-1, 1]) {
      b.surface = Tile;
      for (let j = 0; j < 6; j++) {
        const q = j * 0.4 * k,
          r = (j + 1) * 0.4 * k;
        b.quad(node(0.005, q), node(0.005, r), node(1.06, r), node(1.06, q), glazed);
      }
      b.beam(node(0, 2.4 * k), node(1.06, 2.4 * k), 0.205, 0.275, walnut);
      b.beam(node(0.005, 0), node(1.06, 0), 0.27, 0.24, glazed);
      for (const t of [0.05, 0.51, 0.96]) {
        const y = 3.342 - 3.322 * t,
          z = (side + (wingEnd - side) * t) * s;
        b.pole(x + k * 1.89, y, z, 0.135, 3.719, vermilion, 10);
        b.beam([x + k * 1.91, y + 3.51, z], [x, y + 4.236, z], 0.21, 0.211, walnut);
      }
    }
  }
  for (const { x, z, r, a, edges } of halls) shelter(b, x, z, r, a, edges);
  for (const { x, z, w, d, a } of kiosks) {
    const { box } = frame(b, x, z, a);
    b.surface = Lime;
    box(0, 1.453, 0, w, 2.906, d, ivory);
    b.surface = Wood;
    for (const k of [-1, 1]) {
      box(k * w * 0.5, 1.74, 0, 0.065, 1.14, d - 0.284, walnut);
      for (let i = 0; i < 5; i++)
        box(
          k * w * 0.5,
          1.74,
          ((i - 2) * (d - 0.577)) / 5,
          0.086,
          0.979,
          (d - 0.577) / 5 - 0.09,
          0x252b2a,
        );
      box(0, 1.435, k * d * 0.5, w - 0.42, 2.82, 0.146, vermilion);
    }
    skirt(
      b,
      x,
      z,
      2.917,
      a,
      w * 0.5 + 0.625,
      d * 0.5 + 0.656,
      0.334,
      d * 0.321,
      0.946,
      0.47,
      "kiosk",
    );
    box(0, 3.831, 0, 0.705, 0.125, d * 0.663, glazed);
  }
}
function forecourt(b: Work, leaves: Leaves) {
  b.surface = Flags;
  b.box(27, 0.011, 0, 32, 0.03, 34.6, 0xd4c6af);
  b.box(30, 0.018, 0, 21.5, 0.036, 13.8, 0xdbcbaf);
  b.box(23.51, 0.013, 0, 7.65, 0.038, 53.213, 0xcab8a1);
  for (const dir of [-1, 1]) {
    b.box(30, 0.032, dir * 6.98, 21.56, 0.02, 0.23, 0x7c7875);
    b.box(30, 0.03, dir * 7.18, 21.56, 0.02, 0.069, 0x906641);
  }
  for (const { x, z, w, d, seed: k } of beds) {
    b.surface = Rock;
    b.box(x, 0.157, z, w, 0.328, d, 0x928a7d);
    b.surface = Grass;
    b.box(x, 0.314, z, w - 0.348, 0.06, d - 0.386, 0x4b6232);
    for (let i = 0; i < 77; i++) {
      const u = x + (sample(2 * i + k) - 0.5) * (w - 0.288),
        v = z + (sample(2 * i + k + 1) - 0.5) * (d - 0.24);
      shrub(
        leaves,
        [u, 0.32, v],
        0.466 + 0.51 * sample(i + 527),
        i + k,
        tone(i % 7 > 3 ? 0x728e43 : 0x526226, 0.78 + 0.32 * sample(i)),
      );
      if (i % 3 === 1) shrub(leaves, [u, 0.793, v], 0.289, i, k > 200 ? 0xf68e63 : 0xe98b92);
    }
  }
  for (let i = 0; i < 280; i++) {
    const u = sample(i + 5401) * 40,
      z = (i % 2 ? 1 : -1) * (27 + 53 * sample(2 * i + 751));
    if (nearLine(u, z, eastWalk, 4.2) || galleries.some((path) => nearLine(u, z, path, 3.18)))
      continue;
    if (
      u > 34 ||
      u < 2 ||
      (Math.abs(u - 26.74) < 7 && Math.abs(z + 61) < 8) ||
      (u < 17 && Math.abs(z - 60) < 4) ||
      (Math.abs(u - 22) < 6 && z < 0)
    )
      continue;
    shrub(leaves, [u, 0, z], 0.656 + sample(i + 938) * 0.557, 2 * i, i % 7 ? 0x5c7a37 : 0x9d4950);
  }
  // Narrow garden approach to the side wing. Keep the crossing open
  // between the masses of clipped azaleas seen in the south facade view.
  b.surface = Flags;
  stripRoad(
    b,
    [
      [2.4, 98.58],
      [11.84, 98.77],
      [18.1, 96.01],
      [23.92, 95.74],
    ],
    2.51,
    0.021,
    0xc7b8a1,
  );
  for (const [a, c, w, n] of [
    [11, 80.1, 4.1, 76],
    [14.56, 84.6, 3.4, 65],
    [9.37, 91.2, 4.6, 84],
    [17.6, 89.6, 3.72, 61],
    [13.9, 104.6, 5.4, 77],
    [6.86, 108.1, 2.6, 58],
    [3.04, 116, 5.2, 51],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const seed = Math.round(308 * a) + i;
      const r = Math.sqrt(sample(seed * 41)),
        theta = sample(seed + 86) * 2 * Math.PI;
      const u = a + w * r * Math.cos(theta),
        v = c + 2.63 * r * Math.sin(theta);
      const size = 0.51 + 0.42 * sample(seed * 18) + 0.64 * (1 - r);
      const tint = sample(seed + 45) > 0.52 ? 0x52652c : a > 12 ? 0x88414b : 0x6c7b3b;
      shrub(leaves, [u, 0.004, v], size, seed, tint);
      if (i % 4 === 2)
        shrub(leaves, [u, size * 0.52, v], 0.249, seed * 3, i % 8 === 2 ? 0xe07485 : 0xc84072);
    }
  }
}
export function park(material: T.Material, leaf: T.Material) {
  const b = new Work(),
    leaves = new Leaves();
  loggias(b);
  forecourt(b, leaves);
  const group = b.build("曲廊与亭", material);
  leaves.addTo(group, leaf);
  return group;
}
