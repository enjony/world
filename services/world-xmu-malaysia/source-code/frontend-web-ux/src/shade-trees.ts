// Roadside rain trees. Each fork grows from a sampled section of its parent.
// The low forks spread out over the path, the short leader fills the centre.
// All three distances use the same scaffold for the colour and shadow passes.
import { Color, InstancedMesh, Matrix4, Vector3, type BufferGeometry } from "three";
import { BotanicalMesh, palmStem, point } from "./botany";
import { random } from "./survey";
export { surroundings } from "./surroundings";

// A grove can straddle both the roadside and the far shore. Keep the
// original instanced mesh intact for the map and for single-tier groves.
// Only split a group when its trees span multiple distances. Repack the
// short draw lists only on a tier change, never once per reflection.
export function groveLevels(
  source: InstancedMesh,
  near: BufferGeometry,
  middle: BufferGeometry,
  far: BufferGeometry,
  small: boolean,
  ranges?: { close: number; horizon: number; retreat: number },
) {
  const forms = [far, middle, near];
  const retreat = ranges?.retreat ?? 5;
  const count = source.count;
  const level = new Int8Array(count).fill(-1);
  const matrix = new Matrix4(),
    tint = new Color(),
    centre = new Vector3();
  const crowns = Array.from({ length: count }, (_, i) => {
    source.getMatrixAt(i, matrix);
    const h = matrix.elements[5]!;
    const radius = Math.hypot(matrix.elements[0]!, matrix.elements[2]!);
    const scale =
      Math.min(1.4, Math.max(0.74, Math.max(h * 0.107, radius * 0.175))) * (small ? 0.71 : 1);
    return {
      x: matrix.elements[12]!,
      y: matrix.elements[13]! + 0.58 * h,
      z: matrix.elements[14]!,
      close: ranges?.close ?? 39 * scale,
      horizon: ranges?.horizon ?? 122 * scale,
    };
  });
  // The map has its own common crown mesh. Retain its original bounds
  // and fit each walking draw to the actual trees it contains.
  const mapBounds = source.boundingSphere!.clone();
  function fit(mesh: InstancedMesh) {
    mesh.computeBoundingSphere();
    mesh.boundingSphere!.radius += 0.08; // maximum motion of a leaf tip
  }
  const groups: InstancedMesh[] = [];
  let split = false;
  function showOriginal() {
    if (split) {
      source.visible = true;
      for (const mesh of groups) mesh.visible = false;
      split = false;
    }
  }
  return function update(eye: Vector3, map: boolean) {
    if (map) {
      showOriginal();
      source.boundingSphere!.copy(mapBounds);
      level.fill(-1);
      return;
    }
    let dirty = false,
      uniform = true;
    for (let i = 0; i < count; i++) {
      const { x, y, z, close, horizon } = crowns[i]!;
      const d = centre.set(x, y, z).distanceToSquared(eye);
      const old = level[i]!;
      const next =
        d < (close + (old === 2 ? retreat : 0)) ** 2
          ? 2
          : d < (horizon + (old > 0 ? 9 : 0)) ** 2
            ? 1
            : 0;
      if (old !== next) {
        level[i] = next;
        dirty = true;
      }
      if (next !== level[0]) uniform = false;
    }
    if (!dirty) return;
    if (uniform) {
      showOriginal();
      source.geometry = forms[level[0]!]!;
      fit(source);
      return;
    }
    if (!groups.length)
      for (const form of forms) {
        const mesh = new InstancedMesh(form, source.material, count);
        mesh.name = source.name + "/tier" + groups.length;
        source.parent!.add(mesh);
        groups.push(mesh);
      }
    source.visible = false;
    split = true;
    for (const mesh of groups) mesh.count = 0;
    for (let i = 0; i < count; i++) {
      source.getMatrixAt(i, matrix);
      source.getColorAt(i, tint);
      const mesh = groups[level[i]!]!;
      mesh.setMatrixAt(mesh.count, matrix);
      mesh.setColorAt(mesh.count++, tint);
    }
    for (const mesh of groups) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      fit(mesh);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  };
}

export function flowerLevels(close: BufferGeometry, middle: BufferGeometry) {
  return {
    close,
    middle,
    // Resolve the nearest shrubs first instead of switching the whole
    // bed at once. Use a shorter return band than the large rain trees.
    levels(source: InstancedMesh, far: BufferGeometry, small: boolean) {
      return groveLevels(source, close, middle, far, small, {
        close: small ? 12.25 : 16.85,
        horizon: small ? 36 : 46,
        retreat: 1.8,
      });
    },
  };
}

export function shadeTree(seed: number, tier: 0 | 1 | 2, parking = false) {
  const close = tier === 2,
    far = tier === 0;
  const tree = new BotanicalMesh(),
    rand = random(seed);
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
  const lean = rand() * 6.283;
  const stem = [
    v(0, -0.035, 0),
    v(0, 0.019, 0),
    point(lean, 0.083, 0.008),
    point(lean + 0.12, 0.191, 0.015),
    point(lean + 0.7, 0.264, 0.032),
    point(lean + 1.2, 0.381, 0.058),
    point(lean + 1.67, 0.486, 0.073),
    point(lean + 2, 0.636, 0.109),
  ];
  if (parking) for (const p of stem) p.y += Math.max(0, p.y - 0.26) * 1.04;
  tree.stem(
    stem,
    [0.079, 0.051, 0.037, 0.032, 0.028, 0.023, 0.016, 0.009],
    close ? 11 : far ? 3 : 6,
  );
  for (let i = 0; i < 6; i++) {
    const a = i * 2.39996 + lean;
    const reach = 0.119 + rand() * 0.085;
    if (close)
      tree.stem(
        [v(0, 0.078, 0), point(a, 0.013, 0.061), point(a + 0.23, -0.017, reach)],
        [0.026, 0.016, 0.004],
        5,
      );
  }

  function node(axis: Vector3[], t: number) {
    const i = Math.min(Math.floor(t), axis.length - 2);
    return axis[i]!.clone().lerp(axis[i + 1]!, t - i);
  }
  // In the narrow D6 planting strip the outer limbs reach toward
  // the parking bays (+Z). Keep the low forks and prune the wall side.
  const grow = (p: Vector3) => {
    if (parking) {
      p.x *= 1.18;
      p.z = (p.z > 0 ? 2.57 : 0.22) * p.z + 0.42 * Math.abs(p.x);
      p.y *= 1.41;
    }
    return p;
  };
  const slots = [0, 1, 2, 3, 4, 5, 6, 7];
  for (let i = 7; i > 0; i--) {
    const j = Math.floor((i + 1) * rand());
    [slots[i], slots[j]] = [slots[j]!, slots[i]!];
  }
  // Three additional scaffold limbs fill the open side of the two
  // mature trees. Grow them last to retain the same primary forks.
  for (let i = 0; i < (parking ? 12 : 9); i++) {
    const extra = i - 9;
    const a =
      extra >= 0
        ? (extra - 1) * 0.76
        : lean + Math.PI * 0.25 * (i === 8 ? i : slots[i]!) + rand() * 0.41;
    const t = extra >= 0 ? 0.19 + 0.17 * extra : i / 8;
    const origin = node(
      stem,
      extra >= 0 ? 4.48 + 0.5 * extra : i === 8 ? 7 : 3.59 + (i + rand() * 0.61) * 0.39,
    );
    const rise = 0.279 + 0.115 * rand() - 0.175 * t * t;
    const out = (0.52 + 0.21 * rand()) * (1 - 0.73 * t * t);
    const fork = [origin];
    let az = a;
    for (let k = 1; k <= 4; k++) {
      az += 0.5 * rand() - 0.241;
      const h = rise * (0.24 + 0.055 * rand() - 0.014 * k);
      fork.push(fork[k - 1]!.clone().add(grow(point(az, h, out * (0.118 + 0.049 * k)))));
    }
    const r = (0.0147 - 0.0071 * t) * (parking ? 1.36 : 1);
    if (far) tree.limb(origin, fork[4]!, r, r * 0.26, 3);
    else tree.stem(fork, [r, r * 0.91, r * 0.68, r * 0.48, r * 0.26], close ? 6 : 4);
    for (let j = 0; j < 5; j++) {
      const position = j === 4 ? 4 : 1.19 + (j + rand() * 0.73) * 0.67;
      const start = far ? origin.clone().lerp(fork[4]!, position / 4) : node(fork, position);
      const yaw = az + (j === 4 ? 0 : (j % 2 ? 1 : -1) * (0.57 + rand() * 0.72));
      const width = (0.185 + 0.195 * rand()) * (1 - 0.22 * t);
      const joint = start
        .clone()
        .add(grow(point(yaw + 0.43 * rand() - 0.21, 0.052 + 0.05 * rand(), width * 0.45)));
      const end = joint
        .clone()
        .add(grow(point(yaw + 0.52 * rand() - 0.26, 0.029 + 0.069 * rand(), width * 0.55)));
      const w = r * (0.515 - 0.067 * j);
      if (!far) tree.stem([start, joint, end], [w, w * 0.64, w * 0.29], close ? 4 : 3);
      // Two side shoots, then a continuation. Retain all the outer
      // attachment points at a distance, but enlarge fewer leaf clusters.
      for (let k = 0; k < 3; k++) {
        const dir = yaw + (k === 2 ? 0 : (k ? 1 : -1) * (0.8 + rand() * 0.55));
        const bud = k === 2 ? end : joint.clone().lerp(end, k * 0.43);
        const tip = bud
          .clone()
          .add(grow(point(dir, rand() * 0.066 + 0.03, 0.055 + 0.124 * rand())));
        if (close) tree.limb(bud, tip, w * 0.31, 0.00076, 3);
        for (let l = 0; l < 3; l++) {
          const phi = dir + (l - 1) * 1.68 + rand() * 0.97;
          const course = point(phi, rand() * 0.65 - 0.208, 0.79).normalize();
          const length = (0.19 + rand() * 0.127) * (parking && !far ? 1.24 : 1);
          const shade = 0.89 + rand() * 0.48 + 0.086 * t;
          const spin = rand() * Math.PI;
          if (close) tree.leaf(l === 0 ? bud : tip, course, length, spin, shade);
          else if (l === 1 && !far) tree.leaf(bud, course, length * 1.51, spin, shade * 0.893, 1.2);
          else if (l === 1 && k === 2) {
            // At the horizon keep a spreading spray at each original emergence.
            const axis = point(yaw, 0.39 + course.y, 0.9).normalize();
            tree.leaf(start, axis, length * 2, spin, shade * 0.817, 1.71, true);
          }
        }
      }
    }
  }
  const form = tree.export();
  if (parking) form.rotateY(0.63);
  return form;
}

// The broad crowns along the forecourt hold their older leaves beneath
// the green fans. Keep the same petioles and curved ribs at each distance.
// Reduce the folds and retain fewer, wider fronds at the far kerb.
export function palmTree(tier: 0 | 1 | 2) {
  const tree = palmStem(tier),
    rand = random(98);
  const steps = tier === 2 ? 7 : tier === 1 ? 4 : 3;
  const stride = tier ? 3 : 2;
  const fronds = 36,
    neck = new Vector3(0.061, 0, -0.029);
  for (let i = 0; i < fronds; i++) {
    const age = Math.pow((i + 0.5) / fronds, 0.921);
    const az = i * 2.39996 + rand() * 0.42;
    const reach = (0.26 + 0.595 * Math.sin(Math.pow(age, 0.81) * 2.381)) * (0.912 + rand() * 0.19);
    const rise = 0.308 - 0.643 * age + 0.09 * (rand() - 0.44);
    const arch = 0.584 + 0.071 * age + rand() * 0.161;
    const bend = 0.54 + 0.313 * age + rand() * 0.371;
    const twist = rand() * 0.373 - 0.18;
    const roll = rand() * 0.126 - 0.064;
    const light = 0.853 + rand() * 0.313;
    const width = (0.217 + rand() * 0.075) * (tier === 2 ? 1 : tier === 1 ? 1.58 : 2.04);
    // Consume the same random sequence before thinning. The far set
    // keeps every third rib, and the middle set adds six more.
    if (i % 3 !== 0 && (tier === 0 || (tier === 1 && i % 6 !== 2))) continue;
    for (let j = 0; j <= steps; j++) {
      const u = j / steps;
      const angle = az + twist * u * u;
      const r = reach * u * (1 + bend * u * (1 - u));
      const h = 0.938 - 0.071 * age + u * (rise + arch * (1 - u));
      const center = point(angle, h, r).add(neck);
      // Use the rib tangent to turn the normals outwards at the bend.
      const radial = reach * (1 + bend * u * (2 - 3 * u));
      const slope = rise + arch * (1 - 2 * u);
      const facing = point(angle, radial, -2 * slope + 0.35 * r).normalize();
      const side = point(angle + Math.PI / 2, 0, 1);
      const fold = Math.sin(u * Math.PI);
      const sag = fold * (0.35 + 0.65 * age);
      const base = tree.points.length / 3;
      for (let k = -1; k <= 1; k += tier ? 1 : 2) {
        const p = center
          .clone()
          .addScaledVector(side, k * width * (0.56 + 0.42 * fold + 0.205 * u));
        p.y += k * roll * sag;
        if (tier && k) {
          p.addScaledVector(facing, -0.035 * sag);
          p.y -= 0.084 * sag;
        }
        const normal = facing
          .clone()
          .addScaledVector(side, 0.49 * k - 3 * roll)
          .normalize();
        // Sweep the leaflets down the sides of the folded fan.
        const v = tier ? u + (k ? -0.221 : 0.057) * fold : u;
        tree.vertex(p, normal, 0.5 + 0.5 * k, v, 3, light * (0.65 + 0.452 * u), u * u * 0.37);
      }
      if (j < steps)
        for (let a = base; a < base + stride - 1; a++) {
          const b = a + stride;
          tree.faces.push(a, b, a + 1, b, b + 1, a + 1);
        }
    }
  }
  return tree.export();
}
