import * as T from "three";
import { noise } from "./survey";

type Vec = T.Vector3;
function point(x = 0, y = 0, z = 0) {
  return new T.Vector3(x, y, z);
}
function horizontal(a: number) {
  return point(Math.cos(a), 0, Math.sin(a));
}
const up = point(0, 1);
const tau = 2 * Math.PI;
const golden = Math.PI * (3 - Math.sqrt(5));

// Compact attributed mesh for one branching pattern. Reused for every instance.
export class Form {
  pos: number[] = [];
  norm: number[] = [];
  color: number[] = [];
  uv: number[] = [];
  index: number[] = [];
  point(p: Vec, n: Vec, u: number, v: number, c: T.Color) {
    this.pos.push(p.x, p.y, p.z);
    this.norm.push(n.x, n.y, n.z);
    this.color.push(c.r, c.g, c.b);
    this.uv.push(u, v);
  }
  row(segments: number) {
    const k = this.pos.length / 3 - (segments + 1) * 2;
    for (let i = k; i < k + segments; i++) {
      const j = i + segments + 1;
      this.index.push(i, j, i + 1, j, j + 1, i + 1);
    }
  }
  mesh() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(this.pos, 3));
    geometry.setAttribute("normal", new T.Float32BufferAttribute(this.norm, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(this.color, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.index);
    geometry.computeBoundingSphere();
    return geometry;
  }
  // Tapered smooth rings transported along the tangent, with a bark UV seam.
  tube(path: Vec[], radius: number[], rings: number, colour: number) {
    let d = 0;
    const ref =
      Math.abs(path[0]!.x - path[path.length - 1]!.x) >
      0.95 * path[0]!.distanceTo(path[path.length - 1]!)
        ? point(0, 0, 1)
        : point(1, 0, 0);
    let side = ref;
    const tint = new T.Color(colour);
    for (let i = 0; i < path.length; i++) {
      const p = path[i]!;
      const t = path[Math.min(i + 1, path.length - 1)]!.clone()
        .sub(path[Math.max(0, i - 1)]!)
        .normalize();
      const b = point().crossVectors(side, t).normalize();
      side = point().crossVectors(t, b).normalize();
      if (i) d += p.distanceTo(path[i - 1]!);
      for (let j = 0; j <= rings; j++) {
        const a = (tau * j) / rings;
        const normal = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a));
        this.point(
          p.clone().addScaledVector(normal, radius[i]!),
          normal,
          j / rings,
          d * 0.39,
          tint,
        );
      }
      if (i) this.row(rings);
    }
  }
  // Bent spray pinned to a branch. The normals follow the crown as well as the spray.
  spray(p: Vec, axis: Vec, aim: Vec, w: number, l: number, c: T.Color, fold: boolean) {
    const side = point()
      .crossVectors(axis, Math.abs(axis.y) > 0.98 ? point(1, 0, 0) : up)
      .normalize();
    const tangent = point().crossVectors(side, axis).normalize();
    const m = fold ? 2 : 1;
    for (let j = 0; j <= m; j++) {
      const v = j / m;
      for (let k = 0; k <= m; k++) {
        const u = k / m;
        const a = p
          .clone()
          .addScaledVector(axis, (v - 0.44) * l)
          .addScaledVector(side, (u - 0.5) * w);
        const n = aim
          .clone()
          .addScaledVector(side, (u - 0.5) * 0.8)
          .addScaledVector(axis, (v - 0.5) * 0.55);
        if (fold) a.addScaledVector(tangent, (0.2 - ((u - 0.5) ** 2 + (v - 0.5) ** 2)) * 0.43 * l);
        this.point(a, n.normalize(), u, v, c);
      }
      if (j) this.row(m);
    }
  }
}

export type Tier = 0 | 1 | 2;

// Four intersecting branch sprays keep a distant crown legible. At this
// scale even the widest trunks subtend less than a pixel.
export function distantCrown(species: Species) {
  const leaf = new Form(),
    wood = new Form();
  const height = species === "banyan" ? 8.4 : 9.5;
  const wide = species === "banyan" ? 8.3 : 6.87;
  const top = point(0, height * 0.753, 0);
  const axis = point(0, 1, 0.03);
  for (let i = 0; i < 4; i++) {
    const dir = horizontal(i * Math.PI * 0.5);
    const normal = dir.clone().addScaledVector(up, 0.23);
    const center = top.clone().addScaledVector(dir, wide * 0.134);
    axis.copy(dir).multiplyScalar(0.41).addScaledVector(up, 0.94).normalize();
    leaf.spray(
      center,
      axis,
      normal,
      wide * 0.917,
      5.28,
      new T.Color(i % 2 ? 0x627a36 : 0x517429),
      false,
    );
  }
  wood.tube([point(0, -0.24, 0), top], [0.26, 0.066], 3, 0x72655a);
  return { wood: wood.mesh(), leaf: leaf.mesh() };
}
export type Species = "palm" | "bay" | "laurel" | "banyan" | "pine" | "shrub" | "topiary";
export function palm(tier: Tier) {
  const random = noise(7061);
  const wood = new Form(),
    leaf = new Form();
  const crown = point(0.27, 9.2, 0.16);
  const path: Vec[] = [],
    radii: number[] = [];
  const slices = tier === 0 ? 87 : tier === 1 ? 12 : 3;
  for (let i = 0; i <= slices; i++) {
    const t = i / slices;
    path.push(point(t * 0.27 - 0.17 * Math.sin(t * 3), t * 9.39 - 0.19, 0.16 * t));
    radii.push(0.202 + 0.154 * Math.exp(-t * 21) + 0.092 * t ** 9 + (i % 2 ? 0.016 : 0));
  }
  wood.tube(path, radii, tier === 0 ? 12 : tier === 1 ? 8 : 5, 0x897a68);
  // The fronds consist of independent pinnae on an arched central spine.
  for (let i = 0; i < 27; i++) {
    const t = (i + 0.5) / 27;
    const a = i * golden + random() * 0.29;
    const r = horizontal(a),
      side = horizontal(a + Math.PI / 2);
    const radius = 3.7 * (1 - t ** 2) * (0.85 + random() * 0.38);
    const depth = 1.68 + radius * 0.28;
    const drop = -2.18 + t * 6 + random() * 0.38;
    const begin = crown
      .clone()
      .addScaledVector(r, 0.16)
      .addScaledVector(up, t * 0.62);
    const twist = random() * 0.52 - 0.26;
    const color = new T.Color().setHSL(
      0.206 + random() * 0.056,
      0.54 + random() * 0.2,
      0.26 + random() * 0.18,
      T.SRGBColorSpace,
    );
    const div = tier === 0 ? 12 : tier === 1 ? 6 : 3;
    if (tier === 2 && i % 3 === 1) continue;
    const spine: Vec[] = [];
    for (let j = 0; j <= div; j++) {
      const s = j / div;
      const p = begin
        .clone()
        .addScaledVector(r, radius * (s + 0.065 * Math.sin(Math.PI * s)))
        .addScaledVector(up, drop * s + depth * 3.38 * s * (1 - s))
        .addScaledVector(side, twist * s * s);
      spine.push(p);
      for (let k = -1; k <= 1; k++) {
        const q = p.clone().addScaledVector(side, k * (tier === 2 ? 0.92 : 0.75));
        q.y -= Math.abs(k) * (0.38 + 0.25 * s) + k * twist;
        const n = up
          .clone()
          .addScaledVector(side, k * 0.76)
          .addScaledVector(r, (s - 0.5) * 1.8 - drop * 0.2);
        leaf.point(q, n.normalize(), (k + 1) / 2, s, color.clone().multiplyScalar(0.57 + s * 0.78));
      }
      if (j) leaf.row(2);
    }
    if (tier === 0)
      wood.tube(
        spine,
        spine.map((_, i) => 0.043 - i * 0.003),
        4,
        0x6e742d,
      );
  }
  if (tier !== 2) {
    wood.tube(
      [crown.clone().addScaledVector(up, -0.49), crown, crown.clone().addScaledVector(up, 1.2)],
      [0.29, 0.5, 0.19],
      8,
      0x6d622b,
    );
    for (let j = 0; j < 17; j++) {
      const dir = horizontal(golden * j),
        p = crown.clone().addScaledVector(dir, 0.33);
      wood.tube(
        [
          crown,
          p,
          p
            .clone()
            .addScaledVector(up, -0.32 - random() * 0.68)
            .addScaledVector(dir, 0.3),
        ],
        [0.11, 0.14, 0.025],
        5,
        0x69502d,
      );
    }
  }
  return { wood: wood.mesh(), leaf: leaf.mesh() };
}

export function broadleaf(species: Exclude<Species, "palm">, tier: Tier) {
  const wood = new Form(),
    leaf = new Form();
  const shrub = species === "shrub",
    clipped = species === "topiary";
  const needle = species === "pine";
  const wide = species === "banyan";
  const rng = noise(
    { bay: 825, laurel: 752, banyan: 299, shrub: 517, pine: 733, topiary: 517 }[species],
  );
  const height = shrub ? 1.46 : clipped ? 2.39 : needle ? 10.1 : wide ? 8.1 : 9.3;
  const width = shrub ? 1.04 : clipped ? 1.21 : needle ? 1.1 : wide ? 5.06 : 3.52;
  const scale = height / 9.3;
  function trunk(t: number) {
    const g = needle ? 0 : scale;
    return point((0.19 * Math.sin(8 * t) + 0.16 * t) * g, height * t, 0.43 * t * t * g);
  }
  const m = tier === 2 ? 3 : tier === 1 ? 7 : 12;
  const path: Vec[] = [];
  const radii: number[] = [];
  for (let j = 0; j <= m; j++) {
    const t = j / m;
    const p = trunk(t);
    if (j === 0) p.y -= 0.21;
    path.push(p);
    radii.push((0.27 * (1 - t * 0.965) ** 0.78 + (j === 0 ? 0.17 : 0)) * scale * (wide ? 1.34 : 1));
  }
  wood.tube(path, radii, tier === 0 ? 10 : tier === 1 ? 6 : 4, 0x72655a);
  const n = needle ? 24 : shrub ? 12 : clipped ? 11 : 10;
  for (let i = 0; i < n; i++) {
    const q = (i + rng() * 0.6) / n;
    const base = shrub ? 0.028 : clipped ? 0.36 : needle ? 0.138 : wide ? 0.257 : 0.338;
    const t = base + q * (0.963 - base);
    const a = golden * i + rng() * 0.62;
    const target = shrub
      ? 0.46 + q * 0.59
      : clipped
        ? 0.6 + q * 0.38
        : needle
          ? t + 0.15
          : 0.555 + q * 0.42;
    const d = width * (needle ? 0.94 - q * 0.53 : Math.sqrt(1 - q * q)) * (0.73 + rng() * 0.3);
    const start = trunk(t),
      dir = horizontal(a);
    const mid = start.clone().addScaledVector(dir, 0.49 * d);
    mid.y += (target - t) * 0.37 * height;
    const end = trunk(target).addScaledVector(dir, d * 0.84);
    const k = (0.5 + (1 - q) * 0.7) * scale;
    const r = [0.139 * k, 0.088 * k, 0.035 * k];
    if (tier < 2) wood.tube([start, mid, end], r, tier === 0 ? 7 : 4, 0x6b6254);
    const limbs = needle ? 3 : 4;
    for (let j = 0; j < limbs; j++) {
      const b = a + (j - (limbs - 1) * 0.5) * 0.91 + rng() * 0.71;
      const branch = mid.clone().lerp(end, (j + rng() * 0.73) / limbs);
      const tip = branch
        .clone()
        .addScaledVector(horizontal(b), width * (0.23 + rng() * 0.35) * (needle ? 0.74 : 1));
      tip.y += ((clipped ? 0.044 : shrub ? 0.12 : 0.044) + rng() * 0.12) * height;
      if (tier === 0) {
        const bend = branch
          .clone()
          .lerp(tip, 0.64)
          .addScaledVector(up, -0.2 * scale);
        wood.tube([branch, bend, tip], [0.066 * k, 0.031 * k, 0.012 * k], 5, 0x63503b);
      }
      const normal = horizontal(b).addScaledVector(up, 0.26 + q * 0.8);
      const mass = (needle ? 0.95 : 1) * (0.66 + rng() * 0.62);
      const tone = new T.Color().setHSL(
        0.224 + rng() * 0.058,
        0.36 + rng() * 0.37,
        (0.24 + q * 0.085) * mass,
        T.SRGBColorSpace,
      );
      // Preserve the outer scaffold tips when thinning at a distance.
      const seed = noise(i * 1031 + j * 13 + 37);
      const count = tier === 0 ? (needle ? 4 : 8) : tier === 1 ? 3 : 1;
      if (tier === 2 && j % 2 === 0) continue;
      for (let l = 0; l < count; l++) {
        const phi = b + golden * l + seed() * 0.51;
        const axis = horizontal(phi)
          .addScaledVector(up, seed() * 2.25 - 0.56)
          .normalize();
        const junction = tip.clone().lerp(branch, seed() * 0.61);
        const size =
          (tier === 0 ? 0.34 : tier === 1 ? 0.58 : 1.16) * width * (0.76 + seed() * 0.46);
        const p = junction.clone().addScaledVector(axis, size * 0.23);
        if (tier === 0) {
          wood.tube([junction, p], [0.014 * scale, 0.006 * scale], 3, 0x63503b);
        }
        leaf.spray(p, axis, normal, size, size * (needle ? 1.7 : 1), tone, tier === 0);
      }
    }
  }
  return { wood: wood.mesh(), leaf: leaf.mesh() };
}
