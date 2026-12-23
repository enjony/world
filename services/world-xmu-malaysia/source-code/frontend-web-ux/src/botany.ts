import * as T from "three";
import { random } from "./survey";
const V = T.Vector3;
type Vec = T.Vector3;
export const point = (a: number, h: number, r: number) =>
  new V(Math.sin(a) * r, h, Math.cos(a) * r);
export class BotanicalMesh {
  points: number[] = [];
  normals: number[] = [];
  tags: number[] = [];
  uv: number[] = [];
  faces: number[] = [];
  vertex(p: Vec, n: Vec, u: number, v: number, type: number, light: number, weight: number) {
    this.points.push(p.x, p.y, p.z);
    this.normals.push(n.x, n.y, n.z);
    this.tags.push(type, light, weight);
    this.uv.push(u, v);
  }
  span(n: number, r = 2) {
    this.faces.push(n, n + 1, n + r, n + r, n + 1, n + r + 1);
  }
  // Sweep a tapered pipe along a stem. Use parallel transport at bends to
  // preserve the ring seam, and inset first nodes into the parent branch.
  stem(path: Vec[], radii: number[], segments: number, palm = false) {
    let side = new V(1, 0, 0.32).normalize();
    const up = new V(0, 1, 0);
    let run = 0;
    for (const [j, p] of path.entries()) {
      const previous = path[Math.max(0, j - 1)]!;
      const next = path[Math.min(path.length - 1, j + 1)]!;
      const axis = next.clone().sub(previous).normalize();
      if (Math.abs(axis.dot(side)) > 0.96) side.copy(up);
      side.addScaledVector(axis, -axis.dot(side)).normalize();
      const normal = axis.clone().cross(side);
      const row = this.points.length / 3;
      run += p.distanceTo(previous);
      for (let k = 0; k <= segments; k++) {
        const angle = (k / segments) * Math.PI * 2;
        const n = side
          .clone()
          .multiplyScalar(Math.cos(angle))
          .addScaledVector(normal, Math.sin(angle));
        const r = radii[j]! * (1 + 0.053 * Math.sin(3 * angle + j * 0.32));
        this.vertex(p.clone().addScaledVector(n, r), n, k / segments, run, palm ? 1 : 0, 0.89, 0);
        if (j > 0 && k < segments) {
          const a = row - segments - 1 + k,
            b = row + k;
          this.faces.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    }
  }
  limb(a: Vec, b: Vec, w: number, r: number, segments: number, palm = false) {
    const n = this.points.length / 3;
    const d = b.clone().sub(a).normalize();
    const s = new V(1, 0, 0).cross(d).normalize(),
      f = d.clone().cross(s);
    for (let i = 0; i <= segments; i++) {
      const u = i / segments,
        t = u * Math.PI * 2;
      const norm = s.clone().multiplyScalar(Math.cos(t)).addScaledVector(f, Math.sin(t));
      this.vertex(a.clone().addScaledVector(norm, w), norm, u, a.y, palm ? 1 : 0, 0.82, 0);
      this.vertex(b.clone().addScaledVector(norm, r), norm, u, b.y, palm ? 1 : 0, 0.94, 0);
      if (i < segments) this.span(n + i * 2);
    }
  }
  // Root at the woody fork. A folded rachis keeps the two halves
  // facing slightly different directions even when viewed edge on.
  leaf(p: Vec, dir: Vec, len: number, spin: number, shade: number, spread = 1, flat = false) {
    const i = this.points.length / 3;
    const side = new V(0, 1, 0)
      .cross(dir)
      .normalize()
      .applyAxisAngle(dir, (spin - 1.57) * 0.41)
      .multiplyScalar(len * 0.53);
    const upper = dir.clone().cross(side).normalize();
    // A distant spray replaces several terminal leaves. Increase its area
    // in plan without multiplying its depth, curvature or flutter amplitude.
    side.x *= spread;
    side.z *= spread;
    const top = p.clone().addScaledVector(dir, len * spread);
    top.y = p.y + dir.y * len;
    for (const v of [0, 1]) {
      const center = v ? top : p;
      for (const sign of flat ? [-1, 1] : [-1, 0, 1]) {
        const a = center.clone().addScaledVector(side, sign);
        a.y -= Math.abs(sign) * 0.083 * len;
        const n = upper
          .clone()
          .multiplyScalar(0.56)
          .addScaledVector(side, (sign * 2.8) / spread)
          .add(new V(a.x * 0.36, (a.y - 0.62) * 0.65, a.z * 0.36))
          .normalize();
        this.vertex(a, n, 0.5 + 0.5 * sign, v, 5, shade * (0.71 + 0.36 * v), v * len);
      }
    }
    if (flat) this.span(i);
    else {
      this.span(i, 3);
      this.span(i + 1, 3);
    }
  }
  bough(p: Vec, dir: Vec, len: number, spin: number, shade: number, vertical = 1) {
    const i = this.points.length / 3;
    const side = point(spin, 0.31, 1)
      .cross(dir)
      .normalize()
      .multiplyScalar(len * 0.62);
    const top = p.clone().addScaledVector(dir, len);
    // Broad sprays occupy the same layer as the twigs they replace.
    side.y *= vertical;
    top.y = p.y + (top.y - p.y) * vertical;
    for (const v of [0, 1]) {
      for (const sign of [-1, 1]) {
        const a = (v ? top : p).clone().addScaledVector(side, sign);
        const n = new V(a.x * 0.45, Math.max(-0.11, (a.y - 0.57) * 1.35), a.z * 0.45)
          .addScaledVector(dir, 0.15)
          .normalize();
        this.vertex(a, n, sign > 0 ? 1 : 0, v, 2, shade * (0.64 + 0.5 * v), v * len);
      }
    }
    this.span(i);
  }
  export() {
    const g = new T.BufferGeometry();
    for (const [key, values, stride] of [
      ["position", this.points, 3],
      ["normal", this.normals, 3],
      ["botany", this.tags, 3],
      ["uv", this.uv, 2],
    ] as const)
      g.setAttribute(key, new T.Float32BufferAttribute(values, stride));
    g.setIndex(this.faces);
    g.computeBoundingSphere();
    return g;
  }
}
export function palmStem(tier: 0 | 1 | 2) {
  const tree = new BotanicalMesh();
  if (!tier) {
    tree.stem(
      [new V(0, -0.035, 0), new V(0.023, 0.54, -0.016), new V(0.061, 0.91, -0.029)],
      [0.072, 0.057, 0.076],
      4,
      true,
    );
    return tree;
  }
  const full = tier === 2;
  const neck = new V(0.061, 0.889, -0.029);
  const points: Vec[] = [],
    radii: number[] = [];
  const count = full ? 15 : 4;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    points.push(new V(neck.x * t * t, t * 0.925 - 0.035, neck.z * t));
    radii.push(0.051 + 0.046 * Math.exp(-20 * t) + 0.012 * Math.sin(t * 6) + 0.021 * t * t);
  }
  tree.stem(points, radii, full ? 11 : 6, true);
  tree.limb(neck, new V(0.061, 0.95, -0.029), 0.103, 0.041, 9, true);
  for (let j = 0; j < (full ? 16 : 6); j++) {
    const az = j * 2.39996,
      y = 0.857 - (0.048 * j) / 16;
    const base = point(az, y, 0.049).add(new V(0.061, 0, -0.029));
    const end = point(az, y + 0.067, 0.119).add(new V(0.061, 0, -0.029));
    tree.limb(base, end, 0.042, 0.021, full ? 5 : 3, true);
  }
  return tree;
}

// The illustrated map keeps a separate, low-detail crown.
export function mapPalm() {
  const tree = palmStem(1),
    rand = random(98);
  // Rachis bends under its own weight. The two halves hinge independently
  // and share all midrib vertices, preserving the radial crown silhouette.
  const fronds = 18;
  for (let i = 0; i < fronds; i++) {
    const t = (i + 0.45) / fronds,
      az = i * 2.39996 + rand() * 0.45;
    const length = 0.26 + 0.83 * Math.sin(Math.pow(t, 0.76) * 2.15);
    const n = 5;
    const incline = 0.42 - 0.81 * t;
    const light = 0.6 + rand() * 0.39 + (1 - t) * 0.27;
    const wind = rand() * 0.27 - 0.14;
    const curve = 0.59 + 0.36 * t;
    for (let j = 0; j <= n; j++) {
      const u = j / n;
      const p = point(
        az + wind * u * u,
        0.91 + u * incline + curve * u * (1 - u) * 0.82,
        u * length,
      ).add(new V(0.061, 0.002, -0.029));
      const normal = point(az, 1, -incline - curve * 0.82 * (1 - 2 * u)).normalize();
      const row = tree.points.length / 3;
      for (let k = -1; k <= 1; k++) {
        const v = p.clone().add(point(az + Math.PI * 0.5, -Math.abs(k) * 0.064, k * 0.204));
        const norm = normal
          .clone()
          .add(point(az + Math.PI * 0.5, 0, 0.54 * k))
          .normalize();
        tree.vertex(v, norm, 0.5 + k * 0.5, u, 3, light * (0.67 + 0.46 * u), u * u * 0.37);
      }
      if (j < n) {
        tree.span(row, 3);
        tree.span(row + 1, 3);
      }
    }
  }
  return tree.export();
}

// The open, layered crowns on the parking islands have a clear bole below
// the first fork. Branches sweep outwards then turn up towards the sun.
// Heights are fractions of tree height, radii fractions of the bed's crown
// allowance. All three tiers reuse the same leader and outermost shoots.
export function medianTree(tier: 0 | 1 | 2) {
  const tree = new BotanicalMesh(),
    rand = random(35896);
  const stem = [
    new V(0, -0.035, 0),
    new V(0, 0.013, 0),
    new V(0.012, 0.071, 0.002),
    new V(0.027, 0.224, 0.016),
    new V(0.029, 0.411, 0.029),
    new V(-0.015, 0.512, 0.043),
    new V(-0.036, 0.617, 0.015),
    new V(0.011, 0.737, -0.021),
    new V(0.036, 0.845, -0.014),
    new V(0.004, 0.936, 0.021),
  ];
  const radii = [0.058, 0.042, 0.032, 0.029, 0.025, 0.019, 0.015, 0.011, 0.007, 0.0014];
  tree.stem(stem, radii, tier === 2 ? 9 : tier === 1 ? 5 : 4);
  for (let j = 0; j < 5; j++) {
    const a = j * 2.39996;
    if (tier === 2)
      tree.stem(
        [stem[2]!, point(a, 0.009, 0.046), point(a + 0.29, -0.013, 0.102)],
        [0.015, 0.013, 0.003],
        4,
      );
  }
  for (let layer = 0; layer < 5; layer++) {
    const order = [0, 1, 2, 3];
    for (let j = 3; j > 0; j--) {
      const i = Math.floor(rand() * (j + 1));
      [order[j], order[i]] = [order[i]!, order[j]!];
    }
    for (let j = 0; j < 4; j++) {
      const s = layer + 4;
      const t = (j + rand() * 0.78) * 0.21;
      const start = stem[s]!.clone().lerp(stem[s + 1]!, t);
      const a = layer * 2.39996 + ((order[j]! + rand() * 0.56) * Math.PI) / 2;
      const w = radii[s]! * (0.36 + rand() * 0.078);
      const reach = (0.348 + rand() * 0.178) * (1 - 0.037 * layer * layer);
      const rise = 0.041 + 0.046 * rand();
      const bend = rand() * 0.91 - 0.43;
      const middle = start.clone().add(point(a - bend, 0.71 * rise, reach * 0.45));
      const end = middle.clone().add(point(a + bend, 0.29 * rise, reach * 0.55));
      const keep = tier !== 0 || j % 2 === 0;
      if (tier === 2) tree.stem([start, middle, end], [w, 0.63 * w, 0.19 * w], 5);
      else if (keep) tree.limb(start, end, w, 0.3 * w, 3);
      for (let k = 0; k < 3; k++) {
        const yaw = a + (k === 2 ? bend : (k ? 1 : -1) * (0.74 + 0.46 * rand()));
        const bud = k === 2 ? end : middle.clone().lerp(end, 0.14 + 0.57 * k);
        const tip = bud
          .clone()
          .add(point(yaw, 0.016 + 0.033 * rand(), (0.076 + 0.099 * rand()) * (1 - 0.14 * layer)));
        if (tier === 2) tree.limb(bud, tip, 0.31 * w, 0.0006, 3);
        for (let l = 0; l < 3; l++) {
          const phi = yaw + (l - 1) * 1.28 + rand() * 0.61;
          const dir = point(phi, 0.08 + 0.39 * rand(), 0.85).normalize();
          const light = 0.82 + 0.42 * rand() + 0.052 * layer;
          const length = (0.158 + 0.105 * rand()) * (1 - 0.061 * layer);
          const spin = rand() * Math.PI;
          if (tier === 2) tree.leaf(l === 0 ? bud : tip, dir, 1.15 * length, spin, light * 1.16);
          else if (l === 1 && keep && (tier === 1 || k !== 0)) {
            const root = k === 2 ? end : start.clone().lerp(end, 0.44 + 0.31 * k);
            tree.bough(
              root,
              dir,
              length * (tier === 1 ? 2.1 : 2.73),
              phi + 1.19 + spin * 0.59,
              light * 1.13,
              tier === 1 ? 0.427 : 0.38,
            );
          }
        }
      }
    }
  }
  return tree.export();
}

// The narrow trees along the brick walks carry short, steep, overlapping
// sprays from a single tapered leader. Always start a branch on the stem,
// even on the two sides of a bend. Retain terminal shoots at every tier.
export function cypress(tier: 0 | 1 | 2) {
  const tree = new BotanicalMesh(),
    rand = random(987);
  const trunk = [
    new V(0, -0.03, 0),
    new V(0.001, 0.023, 0),
    new V(0.017, 0.091, 0.014),
    new V(0.023, 0.236, 0.009),
    new V(0.007, 0.42, -0.013),
    new V(-0.013, 0.623, 0.021),
    new V(-0.019, 0.783, -0.006),
    new V(0.008, 0.884, 0.012),
    new V(0, 0.974, 0),
  ];
  const r = [0.091, 0.061, 0.046, 0.039, 0.033, 0.024, 0.016, 0.009, 0.002];
  tree.stem(trunk, r, tier === 2 ? 8 : tier === 1 ? 5 : 4);
  for (let i = 0; i < 40; i++) {
    const roll = i * 2.39996 + (rand() - 0.5) * 1.58;
    const t = (i + rand() * 0.95) / 40;
    const node = 3 + 4.5 * t;
    const k = Math.floor(node);
    const start = trunk[k]!.clone().lerp(trunk[k + 1]!, node - k);
    const reach = (0.25 + rand() * 0.19) * (1 - 0.91 * t * t);
    const rise = (0.115 + rand() * 0.085) * (1 - 0.84 * t);
    const knee = start.clone().add(point(roll + rand() * 0.46 - 0.23, rise * 0.44, reach * 0.68));
    const tip = knee.clone().add(point(roll, rise * 0.56, reach * 0.32));
    const w = r[k]! * (0.26 + rand() * 0.11);
    const summer = 0.7 + rand() * 0.19 + 0.2 * t;
    if ((tier === 0 && i % 4 > 0) || (tier === 1 && i % 2 > 0)) continue;
    if (tier === 2) tree.stem([start, knee, tip], [w, 0.59 * w, 0.14 * w], 4);
    else tree.limb(start, tip, w, 0.21 * w, 3);
    const size = (0.365 - 0.215 * t) * (tier === 2 ? 1 : tier === 1 ? 1.38 : 1.91);
    for (let l = 0; l < (tier === 2 ? 4 : 2); l++) {
      const mid = tier === 2 && l > 1;
      const a = roll + (l % 2 ? 1 : -1) * (mid ? 0.93 : 0.39);
      const d = point(a, 0.62, (mid ? 0.51 : 0.237) * (1 - 0.49 * t)).normalize();
      tree.bough(
        mid ? knee : tip,
        d,
        size * (mid ? 0.81 : 1),
        a + l * 1.05,
        summer * (mid ? 0.85 : 1),
        tier === 2 ? 1 : tier === 1 ? 0.81 : 0.64,
      );
    }
  }
  return tree.export();
}

// Short weeping trees on the lake edge. The pendant shoots start along
// the outer arch and carry narrow pairs of leaves down to the water side.
export function willow(tier: 0 | 1 | 2) {
  const tree = new BotanicalMesh(),
    rand = random(11067);
  const spine = [
    new V(0, -0.042, 0),
    new V(0, 0.022, 0),
    new V(0.019, 0.12, 0.012),
    new V(0.032, 0.41, 0.016),
    new V(0.012, 0.56, -0.014),
    new V(-0.036, 0.71, 0.023),
    new V(0.02, 0.846, 0.049),
  ];
  tree.stem(spine, [0.097, 0.068, 0.048, 0.031, 0.024, 0.013, 0.003], tier === 2 ? 8 : 5);
  for (let i = 0; i < 11; i++) {
    const t = (i + rand() * 0.75) / 11;
    const h = 3 + t * 3,
      k = Math.floor(h);
    const base = spine[k]!.clone().lerp(spine[k + 1]!, h - k);
    const a = 2.39996 * i + rand() * 0.69;
    const reach = (0.51 + 0.26 * rand()) * (1 - 0.75 * t * t);
    const shoulder = base.clone().add(point(a - 0.25, 0.242 - 0.17 * t, reach * 0.56));
    const high = shoulder.clone().add(point(a + 0.21, 0.066, reach * 0.44));
    const w = 0.014 - 0.009 * t;
    if (tier === 2) tree.stem([base, shoulder, high], [w, 0.63 * w, 0.001], 4);
    else tree.limb(base, high, w, 0.002, 3);
    for (let j = 0; j < 4; j++) {
      const b = a + (j - 1.65) * 0.86 + 0.31 * rand();
      const joint = tier === 2 ? shoulder.clone().lerp(high, (j + 1) / 4) : high;
      const outer = joint.clone().add(point(b, 0.037 + 0.048 * rand(), 0.244 + 0.118 * rand()));
      const end = outer.clone().add(point(b, 0.003 - 0.108 * rand(), 0.165));
      const length = 0.358 + 0.276 * rand();
      const tone = 0.85 + rand() * 0.48;
      if (tier === 0 && j % 2) continue;
      if (tier > 0) {
        tree.stem([joint, outer, end], [0.005, 0.0026, 0.0012], 3);
        tree.bough(joint, point(b, 0.245, 0.75).normalize(), 0.394, b + 1.54, tone, 0.41);
      }
      for (let l = 0; l < (tier === 2 ? 4 : 2); l++) {
        const angle = b + (l % 2 ? 1 : -1) * 0.63;
        const dir = point(angle, -1, 0.13 + 0.084 * l).normalize();
        const start = tier === 0 ? high : l >= 2 ? outer : end;
        tree.bough(
          start,
          dir,
          length * (tier === 2 ? 0.79 : tier === 1 ? 1 : 1.4),
          angle + l * 0.84,
          tone * (l % 2 ? 0.96 : 0.79),
          tier === 2 ? 1 : tier === 1 ? 0.83 : 0.54,
        );
      }
    }
  }
  return tree.export();
}

// These small shrubs are clipped to a level crown. Leave dense foliage
// around the sides and grow new leaves in the light at the top.
export function boxHedge(full: boolean) {
  const tree = new BotanicalMesh(),
    rand = random(67521);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + rand() * 0.55;
    const foot = point(a, -0.04, 0.07);
    const top = point(a, 0.534 + 0.062 * rand(), i === 8 ? 0 : 0.44 + 0.07 * rand());
    if (full) {
      tree.limb(foot, top, 0.037, 0.008, 3);
      const low = foot.clone().lerp(top, 0.32);
      for (let j = 0; j < 3; j++) {
        const dir = point(a + (j - 1) * 0.75, 0.52 + j * 0.25, 0.88).normalize();
        tree.bough(low, dir, 0.72, a + j * 0.86 + 1.32, 0.65 + 0.12 * j);
      }
    }
    for (let k = 0; k < 4; k++) {
      const side = k === 0;
      const start = side ? foot.clone().lerp(top, 0.55) : top;
      const b = a + (k - 2) * 1.38 + rand() * 0.42;
      const dir = point(side ? a : b, side ? 0.15 : 0.73, side ? 0.92 : 0.51).normalize();
      const tone = 0.66 + 0.34 * rand() + 0.119 * k;
      if (!full && k % 2) continue;
      tree.bough(start, dir, (full ? 0.55 : 0.7) + rand() * 0.085, b + 1.34, tone);
    }
  }
  return tree.export();
}

function woodland(tree: BotanicalMesh) {
  const rand = random(6821);
  const trunk = [
    new V(0, -0.036, 0),
    new V(0.001, 0.028, -0.002),
    new V(0.022, 0.128, 0.013),
    new V(0.015, 0.221, 0.025),
    new V(-0.036, 0.323, 0.03),
    new V(-0.028, 0.432, 0.008),
    new V(0.032, 0.614, 0.066),
    new V(0.13, 0.773, 0.146),
  ];
  tree.stem(trunk, [0.099, 0.068, 0.051, 0.043, 0.04, 0.031, 0.018, 0.008], 5);
  for (let i = 0; i < 9; i++) {
    const yaw = i * 2.39996 + rand() * 0.42,
      t = (i + 0.2) / 9;
    const join = 2.58 + 3.63 * t;
    const origin = trunk[Math.floor(join)]!.clone().lerp(trunk[Math.ceil(join)]!, join % 1);
    const radius = 0.65 - 0.33 * t;
    const fork = point(yaw, 0.535 + t * 0.21, radius);
    const middle = origin
      .clone()
      .lerp(fork, 0.53)
      .add(point(yaw + 1.25, -0.013, 0.051));
    const limb = 0.021 - 0.008 * t;
    tree.stem([origin, middle, fork], [limb, limb * 0.78, limb * 0.39], 3);
    for (let j = 0; j < 4; j++) {
      const a = yaw + (j % 2 ? 1 : -1) * (0.38 + rand() * 0.64);
      const at = (j + rand() * 0.43) * 0.29;
      const joint = middle.clone().lerp(fork, at);
      // Advance past two branch-tip offsets omitted in this tier.
      rand();
      rand();
      // This low detail crown is also used by the illustrated map.
      // Keep the survey seed sequence independent of the local shade trees.
      for (let k = 0; k < 4; k++) {
        const angle = a + k * 1.571 + rand() * 0.88;
        const dir = point(angle, 0.165 + rand() * 0.65, 0.74 + rand() * 0.27).normalize();
        const len = 0.346 + rand() * 0.151;
        const light = 0.71 + rand() * 0.44 + 0.14 * t;
        if (k === 0) {
          tree.bough(joint, dir, len * 1.73, angle + 1.18, light);
          tree.bough(joint, dir, len * 1.55, angle + 0.23, light);
          tree.bough(
            joint,
            point(angle + 1.7, 0.78, 0.89).normalize(),
            len * 1.59,
            angle + 2.64,
            light * 0.93,
          );
        }
      }
    }
  }
}

// Roadside trees in the low strip between the cycle path and carriageway.
// Each tier keeps the same high forks. The outer leaves overhang the
// kerb, with a clear walking line beneath them on both sides of the tree.
export function vergeTree(tier: 0 | 1 | 2) {
  const tree = new BotanicalMesh(),
    rand = random(4786);
  const trunk = [
    new V(0, -0.043, 0),
    new V(0.001, 0.041, 0),
    new V(0.013, 0.247, -0.009),
    new V(0.005, 0.426, -0.016),
    new V(0.032, 0.534, 0.025),
    new V(0.023, 0.682, -0.019),
  ];
  tree.stem(trunk, [0.076, 0.051, 0.034, 0.029, 0.023, 0.009], tier === 2 ? 8 : tier === 1 ? 5 : 3);
  for (let j = 0; j < 12; j++) {
    const t = j / 11;
    const a = j * 2.39996 + 0.43 * rand();
    const origin = trunk[3 + Math.floor(t * 2)]!;
    const fork = point(a - 0.21, 0.536 + t * 0.189, (0.278 + rand() * 0.149) * (1 - t * 0.71));
    const tip = point(a + 0.16, 0.589 + 0.24 * t, (0.586 + rand() * 0.119) * (1 - t * t * 0.91));
    if (tier === 2) tree.stem([origin, fork, tip], [0.015, 0.009, 0.0026], 5);
    else if (tier === 1 || j % 3 === 0) tree.limb(origin, tip, 0.018, 0.005, 3);
    for (let k = 0; k < 5; k++) {
      const yaw = a + (k - 2) * 0.71 + rand() * 0.31;
      const root = k === 2 ? tip : fork.clone().lerp(tip, 0.16 + 0.66 * rand());
      const twig = root.clone().add(point(yaw, 0.031 + 0.059 * rand(), 0.114 + 0.048 * rand()));
      const tint = 0.89 + 0.42 * rand() + t * 0.15;
      if (tier === 2) tree.limb(root, twig, 0.0056, 0.0009, 3);
      for (let i = -1; i <= 1; i++) {
        const direction = point(
          yaw + 0.84 * i,
          0.29 + t * 0.26 + 0.53 * rand(),
          0.91 - 0.35 * t,
        ).normalize();
        const spin = rand() * 3.14;
        const len = 0.271 + 0.137 * rand();
        if (tier === 2) tree.leaf(twig, direction, len, spin, tint, 1.06);
        else if (i === 0 && (tier === 1 || k === 1 || k === 3)) {
          tree.bough(
            root,
            direction,
            len * (tier === 1 ? 1.68 : 2.24),
            spin,
            tint * 0.9,
            tier === 1 ? 0.555 : 0.435,
          );
        }
      }
    }
  }
  return tree.export();
}

export function broadleaf(kind: "woodland" | "bush" | "flower" | "buds") {
  const tree = new BotanicalMesh(),
    rand = random(65);
  if (kind === "woodland") {
    woodland(tree);
    return tree.export();
  }
  const n = 8;
  for (let i = 0; i < n; i++) {
    const yaw = i * 2.39996 + rand() * 0.45;
    const t = (i + 0.45) / n;
    const b = point(yaw, 0.23 + t * 0.2, (1 - t * 0.64) * 0.47);
    const shoulder = point(yaw, -0.024, 0.084);
    tree.limb(shoulder, b, 0.028, 0.018, 4);
    for (let j = 0; j < 3; j++) {
      const joint = b.clone().lerp(shoulder, rand() * 0.29);
      const angle = yaw + (j % 2 ? 1 : -1) * (0.23 + rand() * 0.86);
      for (let l = 0; l < 2; l++) {
        const out = point(angle + (rand() - 0.5) * 2.4, rand() + 0.29, 1 - t * 0.26).normalize();
        tree.bough(
          joint,
          out,
          0.93 + rand() * 0.19,
          angle + l * 1.36 + j * 0.29,
          0.71 + rand() * 0.36 + 0.16 * t,
        );
      }
      if (kind === "bush") continue;
      const center = joint.clone().add(point(angle, 0.43 + rand() * 0.265, 0.39));
      if (kind === "flower") tree.limb(joint, center, 0.012, 0.006, 3);
      for (let f = 0; f < 6; f++) {
        const a = f * 2.4;
        const p = center.clone().add(point(a, 0.043 + rand() * 0.082, rand() * 0.13));
        const color = rand();
        if (kind === "buds") {
          // At walking distance the five petals merge into a small cup.
          // Keep the attachment point, hue and tilt of each blossom.
          const first = tree.points.length / 3;
          tree.vertex(p, new V(0, 1, 0), 0, 0, 4, color, 0);
          for (let k = 0; k < 3; k++) {
            const theta = a + k * ((Math.PI * 2) / 3);
            tree.vertex(
              p.clone().add(point(theta, 0.029, 0.071)),
              point(theta, 1, 0.42),
              0,
              0,
              4,
              color,
              0,
            );
            tree.faces.push(first, first + k + 1, first + ((k + 1) % 3) + 1);
          }
          continue;
        }
        tree.limb(center, p, 0.005, 0.003, 3);
        for (let q = 0; q < 5; q++) {
          const angle = q * Math.PI * 0.4;
          const idx = tree.points.length / 3;
          for (const [r, h, delta] of [
            [0, 0, 0],
            [0.037, 0.019, -0.66],
            [0.059, 0.027, 0],
            [0.037, 0.019, 0.66],
          ] as const)
            tree.vertex(
              p.clone().add(point(angle + delta, h, r)),
              point(angle, 1, 0.42),
              0,
              0,
              4,
              color,
              0,
            );
          tree.faces.push(idx, idx + 2, idx + 1, idx, idx + 3, idx + 2);
        }
      }
    }
  }
  return tree.export();
}

// Beyond the resolving distance of a branch, retain the crown, an actual
// trunk and the original alpha-tested leaf textures. Each spray has a
// different inclination so the crown still has depth from flight height.
export function distantPlant(type: "rain" | "shrub" | "flower") {
  const tree = new BotanicalMesh();
  const rand = random(64109);
  if (type === "rain") {
    const mid = new V(-0.016, 0.28, 0.018);
    tree.stem([new V(0, -0.035, 0), mid, new V(0.015, 0.64, 0.049)], [0.065, 0.046, 0.022], 4);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.39996,
        t = (i + 0.1) / 7;
      const joint = point(a, 0.48 + 0.26 * t, 0.49 - 0.24 * t);
      tree.limb(mid, joint, 0.022, 0.007, 3);
      for (let j = 0; j < 3; j++) {
        const yaw = a + (j - 1) * 0.87;
        const line = point(yaw, 0.64 + rand() * 0.47, 0.91).normalize();
        tree.bough(
          joint,
          line,
          0.81 + rand() * 0.18,
          j * 1.19 + a,
          0.74 + rand() * 0.43 + 0.16 * t,
        );
      }
    }
  } else {
    for (let i = 0; i < 8; i++) {
      const a = i * 2.39996;
      const start = point(a, 0.21, 0.22);
      tree.bough(
        start,
        point(a, 0.58 + rand() * 0.68, 0.83).normalize(),
        1.02,
        a,
        0.88 + rand() * 0.31,
      );
      if (type === "flower") {
        // A distant head represents several individual flowers. Keep
        // the reduced projected area of the buds instead of filling the crown.
        const bud = point(a, 0.833 + rand() * 0.165, 0.53);
        const n = point(a, 0.76, 0.73).normalize();
        const across = point(a + Math.PI / 2, 0, 0.119);
        const up = n.clone().cross(across);
        const k = tree.points.length / 3;
        for (const v of [across, up, across.clone().negate(), up.clone().negate()])
          tree.vertex(bud.clone().add(v), n, 0, 0, 4, 0.535, 0);
        tree.faces.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    }
  }
  return tree.export();
}
