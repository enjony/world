import type { Campus } from "./campus";
import { detailRange, Form, type XYZ } from "./nature-geometry";
import { songbird, type Songbird } from "./nature-birds";
import { canopy } from "./plants";
import { terrainHeight } from "./relief";

const leaves = ["#547432", "#466d3e", "#89a34b", "#345735", "#65843d"];
const bark = "#85684f";
function shoot(f: Form, at: XYZ, azimuth: number, scale = 1) {
  const [x, y, z] = at,
    u = Math.cos(azimuth) * scale,
    v = Math.sin(azimuth) * scale;
  const top: XYZ = [x + 0.15 * u, y + 0.074 * scale, z + 0.15 * v];
  f.twig("#836638", at, top, 0.0028 * scale, 0.001 * scale);
  for (let i = 1; i <= 5; i++) {
    const s = i % 2 ? 1 : -1,
      k = i * 0.2;
    const p: XYZ = [x + 0.15 * u * k, y + 0.074 * scale * k, z + 0.15 * v * k];
    f.leaf(
      leaves[i % leaves.length]!,
      p,
      [
        p[0] + 0.056 * u + 0.069 * s * v,
        p[1] + (0.025 - 0.06 * Math.sin(i + azimuth)) * scale,
        p[2] + 0.056 * v - 0.069 * s * u,
      ],
      0.027 * scale,
      s * 0.55,
    );
  }
}

// The same fork supports the feet, the short twigs and the leaf rosettes.
// The bare portion below the tail is kept free of foliage in both tiers.
function perch(
  c: Campus,
  tree: Form,
  x: number,
  z: number,
  y: number,
  kind: Songbird,
  sign: number,
) {
  const left: XYZ = [sign * 0.19, y + 0.16, -0.09],
    elbow: XYZ = [sign * 0.96, y - 0.26, 0.35];
  const top: XYZ = [sign * 2, y, 0.84],
    last: XYZ = [sign * 2.53, y + 0.079, 1.08];
  tree.sweep(bark, [
    [...left, 0.099],
    [...elbow, 0.068],
    [1.47 * sign, y - 0.13, 0.61, 0.04],
    [...top, 0.014],
    [...last, 0.007],
  ]);
  for (let i = 0; i < 8; i++) {
    const k = i / 8;
    const p: XYZ = [sign * (0.96 + 0.51 * k), y - 0.26 + 0.13 * k, 0.35 + 0.26 * k];
    const q: XYZ = [sign * (1.14 + 0.41 * k), y - 0.24 + 0.71 * k, 0.52 - 0.67 * k];
    tree.twig("#736040", p, q, 0.011, 0.004);
    shoot(tree, q, i * 2.4, 1.48);
  }
  const outer = kind === "redstart" ? 5 : c.high ? 11 : 7;
  for (let i = 0; i < outer; i++) {
    const angle = i * 2.412,
      radius = 0.13 + 0.12 * (i % 4);
    const p: XYZ = [
      last[0] + 0.205 * Math.cos(angle),
      last[1] + 0.37 * Math.sin(angle),
      last[2] - radius,
    ];
    tree.twig("#775b3c", last, p, 0.005, 0.0016);
    shoot(tree, p, angle, 1.2);
    if (c.high) shoot(tree, p, angle + 1, 1.05);
  }
  for (const [k, n] of [
    [0.53, 4],
    [0.28, 2],
  ] as const) {
    const base: XYZ = [sign * (1.47 + 0.53 * k), y - 0.13 + 0.13 * k, 0.61 + 0.23 * k];
    const tip: XYZ = [base[0] - 0.13 * sign, base[1] + 0.21, base[2] - 0.18];
    tree.twig("#725234", base, tip, 0.007, 0.003);
    for (let i = 0; i < n; i++) shoot(tree, tip, i * 2.4, 0.92);
  }
  c.scene.add(
    detailRange(
      songbird(
        c.high,
        kind,
        [x + top[0], terrainHeight(x, z) + y + 0.013, z + top[2]],
        sign < 0 ? 2.76 : -0.26,
      ),
      64,
    ),
  );
}

function tree(c: Campus, x: number, z: number, old: boolean) {
  const base = terrainHeight(x, z);
  c.place(x, z);
  c.base = base;
  const f = new Form(c.high);
  const r = old ? 0.53 : 0.29;
  c.solid(0, 0, 1.93 * r, 1.93 * r, 3.7);
  f.sweep("#8b7962", [
    [0.01, -0.18, 0, 1.46 * r],
    [-0.03, 0.33, 0, r],
    [0.11, 1.5, -0.06, 0.78 * r],
    [0, 2.33, 0.12, 0.88 * r],
    [0.17, 3.36, 0.13, 0.6 * r],
    [0.21, 5, 0, 0.22 * r],
  ]);
  for (let i = 0; i < (old ? 13 : 7); i++) {
    const a = i * 2.4,
      reach = old ? 1.74 + 0.48 * Math.cos(3 * a) : 0.86;
    const u = Math.cos(a),
      v = Math.sin(a);
    const ground = (t: number) => terrainHeight(x + u * t, z + v * t) - base;
    f.sweep(
      i % 2 ? "#8e7860" : "#7d654d",
      [
        [0.18 * u, 0.87 + 0.42 * Math.sin(a), 0.18 * v, 0.36 * r],
        [0.67 * r * u, 0.36, 0.67 * r * v, 0.42 * r],
        [0.47 * reach * u, ground(0.47 * reach) + 0.05, 0.47 * reach * v, 0.22 * r],
        [reach * u, ground(reach) - 0.02, reach * v, 0.015],
      ],
      7,
    );
  }
  const spread = old ? 4.06 : 2.51;
  for (let i = 0; i < (old ? 12 : 8); i++) {
    const a = 2.4 * i + x,
      u = spread * Math.cos(a),
      v = spread * Math.sin(a),
      h = 4.92 + Math.sin(i * 5.62) * 0.85;
    const p: XYZ = [u * 0.45, h * 0.72, v * 0.45];
    f.sweep(i % 2 ? "#79654c" : "#806748", [
      [0.02, 2.16 + i * 0.081, 0.02, r * 0.49],
      [...p, r * 0.32],
      [u * 0.84, h * 0.76, v * 0.84, r * 0.17],
      [u, h, v, r * 0.063],
    ]);
    for (let j = 0; j < 3; j++) {
      const q: XYZ = [u + 0.84 * Math.sin(2.4 * j), h + 0.6, v + 0.91 * Math.cos(2.4 * j)];
      f.twig(bark, p, q, 0.077, 0.019);
      const size = (old ? 4.75 : 3.44) + Math.sin(a + j) * 0.74;
      c.add(
        canopy,
        q[0],
        q[1],
        q[2],
        size,
        size * 0.74,
        1,
        leaves[(j + i) % 5]!,
        a + j * 1.04,
        0.21 * Math.cos(j),
        0.59 * (j - 1),
      );
    }
    if (!old || i % 3 === 2) continue;
    const n = c.high ? 9 : 4;
    for (let j = 0; j < n; j++) {
      const k = (j / n) * 0.64;
      const root: XYZ = [u * (0.45 + 0.39 * k), h * (0.72 + 0.04 * k), v * (0.45 + 0.39 * k)];
      if (Math.abs(Math.abs(root[0]) - 2) < 0.48 && root[2] > 0.55) continue;
      const length = (1.69 + 0.93 * Math.sin(5 * a + j * 0.36)) * (1 - 0.32 * k);
      f.sweep(
        j % 2 ? "#7c5934" : "#71513a",
        [
          [...root, 0.013],
          [root[0] - 0.018, root[1] - length * 0.43, root[2] + 0.027, 0.008],
          [root[0] + 0.054, root[1] - length, root[2] - 0.052, 0.001],
        ],
        5,
      );
    }
  }
  for (let i = 0; i < 6; i++)
    c.add(
      canopy,
      0.95 * Math.cos(i),
      6.74,
      0.95 * Math.sin(i),
      spread * 1.62,
      3.88,
      1,
      "#7b9d54",
      i * 1.42,
      0,
      i * 0.48,
    );
  if (old) {
    // A side shoot at eye level makes the short pointed leaves readable.
    const fork: XYZ = [-2.82, 1.93, 1.61];
    f.twig("#8a6d45", [-2.53, 2.259, 1.08], fork, 0.006, 0.0034);
    for (let i = 0; i < 5; i++) shoot(f, fork, i * 1.28, 1.27);
    perch(c, f, x, z, 1.24, "redstart", 1);
    perch(c, f, x, z, 2.18, "whiteEye", -1);
  } else perch(c, f, x, z, 2.49, "bulbul", 1);
  c.scene.add(f.mesh(old ? "榕树与垂根" : "湖畔乔木", [x, base, z]));
}

// Pink clusters are the three papery bracts around a much smaller flower.
// Alternate long sprays and dense knots instead of billboarded flower decals.
function spray(f: Form, p: XYZ, phase: number, high: boolean) {
  const [x, y, z] = p;
  const bright = ["#f66aab", "#ca1b72", "#ef4c86", "#af1b65", "#e92881"];
  for (let i = 0; i < (high ? 6 : 4); i++) {
    const a = i * 2.4 + phase;
    const bud: XYZ = [
      x + 0.048 * Math.cos(a),
      y + 0.05 * Math.sin(a * 1.72),
      z + 0.043 * Math.sin(a),
    ];
    f.twig("#715a31", p, bud, 0.0017, 0.001);
    for (let j = 0; j < 3; j++) {
      const azimuth = a + j * 2.094;
      f.leaf(
        bright[(i + 2 * j) % 5]!,
        bud,
        [
          bud[0] + 0.047 * Math.sin(azimuth),
          bud[1] + 0.016 + 0.03 * Math.sin(azimuth + phase),
          bud[2] + 0.051 * Math.cos(azimuth),
        ],
        0.025,
        azimuth,
      );
    }
    if (!i) {
      f.twig("#efe0a6", bud, [bud[0] + 0.016, bud[1] + 0.021, bud[2]], 0.0017, 0.0028);
      f.oval("#fffadf", bud[0] + 0.016, bud[1] + 0.022, bud[2], 0.004, 0.006, 0.004);
    }
  }
}

function bougainvillea(c: Campus, x: number, z: number, sign: number) {
  c.place(x, z);
  const base = terrainHeight(x, z);
  c.base = base;
  c.solid(0, 0, 0.43, 0.48, 1.4);
  const f = new Form(c.high),
    far = new Form(false);
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4;
    const tip: XYZ = [
      0.43 * Math.sin(a),
      1.14 + 0.49 * Math.cos(2 * a),
      sign * (0.42 + 0.46 * Math.cos(a)),
    ];
    f.sweep(
      "#89643c",
      [
        [0, -0.11, 0, 0.04],
        [tip[0] * 0.5, 0.63, tip[2] * 0.34, 0.026],
        [...tip, 0.013],
      ],
      6,
    );
    c.add(
      canopy,
      tip[0] - 0.25,
      tip[1] - 0.24,
      tip[2] + 0.18 * sign,
      1.45,
      1.32,
      1,
      "#4e7531",
      a,
      0.37,
      0.44 * Math.sin(a),
    );
    const n = c.high ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const b = a + i * 2.4;
      const q: XYZ = [
        tip[0] + 0.29 + 0.26 * Math.sin(b),
        tip[1] + 0.33 * Math.cos(b) + 0.12,
        tip[2] + 0.32 * Math.cos(b * 1.5),
      ];
      f.twig("#725434", tip, q, 0.007, 0.002);
      shoot(f, q, b, 1.4);
      spray(f, q, b, c.high);
      far.leaf(
        i % 2 ? "#bd286a" : "#eb4e9a",
        [q[0], q[1] - 0.082, q[2] - 0.02],
        [q[0] + 0.012, q[1] + 0.086, q[2] + 0.04],
        0.075,
        1.57,
      );
      if (i % 2 === 0) {
        const end: XYZ = [q[0] + 0.088, q[1] - 0.093, q[2] - 0.048];
        f.twig("#835632", q, end, 0.002);
        spray(f, end, b + 2, c.high);
      }
    }
  }
  if (sign < 0) {
    const focal: XYZ = [1.04, 1.38, -0.35];
    f.twig("#835632", [0.32, 1.31, -0.29], focal, 0.004, 0.002);
    // A spray facing out from the hedge shows the cream corollas.
    for (let i = 0; i < 8; i++) {
      const a = 2.4 * i,
        r = 0.033 * Math.sqrt(i);
      const p: XYZ = [focal[0] - 0.009 * i, focal[1] + r * Math.sin(a), focal[2] + r * Math.cos(a)];
      if (i) f.twig("#855b31", focal, p, 0.0017);
      for (let j = 0; j < 3; j++) {
        const t = a + j * 2.094;
        f.leaf(
          ["#dc246a", "#ec4b99", "#b52a6d"][j]!,
          p,
          [p[0] + 0.018, p[1] + 0.043 * Math.sin(t), p[2] + 0.043 * Math.cos(t)],
          0.021,
          0.18,
        );
      }
      f.twig("#eac48e", p, [p[0] + 0.025, p[1], p[2]], 0.0019);
      f.oval("#fffbcc", p[0] + 0.026, p[1], p[2], 0.003, 0.0045, 0.0045);
    }
  }
  c.scene.add(
    detailRange(
      f.mesh("三角梅", [x, base, z]),
      c.high ? 34 : 22,
      far.mesh("三角梅远景", [0, 0, 0]),
    ),
  );
}

export function natureTrees(c: Campus) {
  tree(c, -604, -287, true);
  tree(c, -538, -297, false);
  bougainvillea(c, -536, -286.65, -1);
  bougainvillea(c, -536, -285.4, 1);
}
