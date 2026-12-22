import * as T from "three";
import { sample, type Vec } from "../geography";
import { Batch, tone } from "../mesh";
import { foliage, Leaves, shrub, tree } from "../foliage";

// The near profile is the same branch and leaf system used in Pingjiang.
// At the two outer rings, prune the secondary forks and widen their sprays.
// The root, primary scaffold and species never depend on the observer.
type Plant = { x: number; y: number; z: number; seed: number; d: number; wet: boolean };
type Form = "willow" | "canopy" | "upright" | "shrub";
type Tier = 0 | 1 | 2;
const habit = {
  canopy: { radius: 1, height: 1, lift: 1, tip: 1.49, tint: 0x60833e },
  willow: { radius: 0.94, height: 1.09, lift: 0.8, tip: 1.53, tint: 0x809541 },
  upright: { radius: 0.54, height: 1.29, lift: 1.41, tip: 0.94, tint: 0x466d3a },
};
const leafClock = { value: 0 };
let atlas: T.Material | undefined;
const wood = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
const specimens = new Map<string, T.Group>();

function reduced(b: Batch, sprays: Leaves, kind: Exclude<Form, "shrub">, distant: boolean) {
  const shape = habit[kind];
  const trunk = 0x635243;
  const n = distant ? 5 : 9;
  b.pole(0, -0.16, 0, 0.25, 5.6, trunk, distant ? 5 : 7, 0.051);
  for (let j = 0; j < n; j++) {
    const a = j * 2.39996 + sample(j * 17) * 0.45;
    const s = Math.cos(a),
      t = Math.sin(a),
      k = (j + 0.5) / n;
    const y = 1.8 + k * 2.85,
      u = 2.48 + sample(j) * 0.69 - k * 0.45;
    const lift = (1.58 + sample(j + 9) * 0.64) * shape.lift;
    const tip: Vec = [s * u, y + lift, t * u];
    const tint = tone(shape.tint, 0.72 + sample(433 + j) * 0.36 + k * 0.24);
    const join: Vec = [s * u * 0.49 - t * 0.21, y + lift * 0.39, t * u * 0.49 + s * 0.21];
    if (distant) b.beam([0, y, 0], tip, 0.118, 0.098, trunk);
    else {
      b.beam([0, y, 0], join, 0.174, 0.146, trunk);
      b.beam(join, tip, 0.117, 0.09, trunk);
    }
    const count = distant ? 3 : 5;
    for (let i = 0; i < count; i++) {
      const angle = a + i * 2.36;
      const r = (distant ? 1.25 : 0.88) * shape.tip;
      sprays.spray(tip, angle, 0.39 + sample(i + j) * 1.31, 2.5 * r, 1.89 * r, tint);
    }
    if (kind === "willow") {
      for (let i = 0; i < (distant ? 1 : 3); i++)
        sprays.spray(tip, a + i * 1.54, Math.PI - 0.15, 2.5, 2.1 + sample(j) * 1.22, tint, true);
    }
  }
  for (let k = 0; k < 5; k++)
    sprays.spray([0, 5.36, 0], k * 2.39, 0.9, 3.5, 2, tone(shape.tint, 1.15));
}
function specimen(kind: Form, tier: Tier) {
  const id = kind + tier;
  let root = specimens.get(id);
  if (root) return root;
  const stem = new Batch(),
    leaves = new Leaves();
  if (kind === "shrub") shrub(leaves, [0, -0.03, 0], 1.29, 408);
  else if (tier === 0)
    tree(
      stem,
      leaves,
      0,
      0,
      kind === "willow" ? 374 : kind === "canopy" ? 412 : 139,
      1,
      kind === "willow",
    );
  else reduced(stem, leaves, kind, tier === 2);
  root = new T.Group();
  if (stem.count) root.add(stem.finish("树干", wood));
  leaves.addTo(root, (atlas ??= foliage(leafClock)));
  specimens.set(id, root);
  return root;
}
export function setBreeze(t: number) {
  leafClock.value = t;
}
export function grove(root: T.Group, plants: Plant[], coarse: boolean) {
  const batches = new Map<T.Group, { tier: Tier; matrices: T.Matrix4[]; colors: T.Color[] }>();
  function add(
    kind: Form,
    tier: Tier,
    x: number,
    y: number,
    z: number,
    size: number,
    seed: number,
  ) {
    const form = specimen(kind, tier);
    let batch = batches.get(form);
    if (!batch) batches.set(form, (batch = { tier, matrices: [], colors: [] }));
    const shape = kind === "shrub" ? { height: 0.86, radius: 1 } : habit[kind];
    const matrix = new T.Matrix4().makeRotationY(sample(seed + 87) * Math.PI * 2);
    const width = size * shape.radius * (0.85 + sample(seed + 111) * 0.25);
    matrix.scale(new T.Vector3(width, size * shape.height, width));
    batch.matrices.push(matrix.setPosition(x, y, z));
    const hour = sample(seed + 67);
    batch.colors.push(
      new T.Color(
        0.69 + hour * 0.5,
        0.78 + sample(seed + 90) * 0.35,
        0.72 + sample(seed + 4) * 0.39,
      ),
    );
  }
  for (const { x, y, z, seed, d, wet } of plants) {
    const kind = wet ? "willow" : sample(seed + 13) > 0.788 ? "upright" : "canopy";
    const scale = 0.72 + sample(seed) * 0.52;
    add(kind, coarse || d > 118 ? 2 : d > 43 ? 1 : 0, x, y, z, scale, seed);
    if (d < 86 && !coarse && sample(seed + 69) > 0.33) {
      for (let i = 0; i < 3; i++) {
        const a = i * 2.4 + seed;
        add(
          "shrub",
          1,
          x + 0.49 * Math.cos(a),
          y,
          z + 0.49 * Math.sin(a),
          0.71 + sample(i + seed) * 0.76,
          seed + i,
        );
      }
    }
  }
  for (const [form, { tier, matrices, colors }] of batches)
    for (const child of form.children) {
      if (!(child instanceof T.Mesh)) continue;
      const group = new T.InstancedMesh(child.geometry, child.material, matrices.length);
      for (let i = 0; i < matrices.length; i++) {
        group.setMatrixAt(i, matrices[i]!);
        group.setColorAt(i, colors[i]!);
      }
      group.name = child.name;
      group.castShadow = tier === 0;
      group.receiveShadow = tier !== 2;
      group.computeBoundingSphere();
      root.add(group);
    }
  root.userData.trees = plants.length;
}
