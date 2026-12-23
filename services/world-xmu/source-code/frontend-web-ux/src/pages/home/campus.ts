import { distantShapes } from "./detail-shapes";
import { footingLevel } from "./foundation";
import { signMaterial } from "./signs";
import { staticBounds, appendBatch, batchBounds, type Batches } from "./static-batches";
import { terrainHeight } from "./relief";
import { masonry } from "./atmosphere";
import { flowers, canopy, foliageMaterial, leaf, fineLeaf, leafMaterial } from "./plants";
import * as T from "three";
import type { Game } from "./game";

// Deterministic scenery lets a saved route or test return to the same view.
export const cube = new T.BoxGeometry();
export const ridge = new T.IcosahedronGeometry(1, 2);
export const round = new T.IcosahedronGeometry(1, 0);
export const post = new T.CylinderGeometry(0.85, 1, 1, 8);
distantShapes.set(post, new T.CylinderGeometry(0.85, 1, 1, 5));
distantShapes.set(ridge, round);
export const disk = new T.CylinderGeometry(1, 1, 1, 48);
export const roof = new T.CylinderGeometry(0.32, 1, 1, 4)
  .rotateY(Math.PI / 4)
  .scale(Math.SQRT2, 1, Math.SQRT2);

// The entrance and its replacement draw the same two kinds of billboard.
// Share the painted maps and their eventual photo upgrades for this visit.
export type FoliageMaterials = Map<T.BufferGeometry, T.MeshLambertMaterial>;

export class Campus {
  private batches?: Batches;
  // District foliage may need a final trim before its transform is packed.
  prepareCanopy?: (matrix: T.Matrix4) => boolean;

  static forWorld(scene: T.Scene, game: Game, high: boolean) {
    const campus = new Campus(scene, game, high);
    campus.batches = new Map();
    return campus;
  }

  constructor(
    readonly scene: T.Scene,
    readonly game: Game,
    readonly high = false,
  ) {}
  // Lots are the dimensional schedule for the offline Blender build. Runtime
  // geometry for those lots comes exclusively from the exported campus GLB.
  lot = "";
  finishKey = "";
  rooftop = false;
  seed = 41;
  readonly bins = new Map<
    T.BufferGeometry,
    { matrix: T.Matrix4; color: T.Color; rooftop?: boolean }[]
  >();
  private readonly colors = new Map<string, T.Color>();
  readonly obj = new T.Object3D();
  rnd() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  base: number | undefined;
  ox = 0;
  oz = 0;
  axis = 0;
  place(x = 0, z = 0, a = 0) {
    this.ox = x;
    this.oz = z;
    this.axis = a;
  }
  project(x: number, z: number) {
    const c = Math.cos(this.axis),
      s = Math.sin(this.axis);
    return { x: this.ox + x * c + z * s, z: this.oz - x * s + z * c };
  }
  add(
    shape: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    ry = 0,
    rz = 0,
    rx = 0,
  ) {
    const structure =
      this.lot && shape !== canopy && shape !== flowers && shape !== leaf && shape !== fineLeaf;
    const record = this.scene.userData.recordLot;
    if (structure && !record) return;
    const at = this.project(x, z);
    this.obj.position.set(at.x, y + (this.base ?? terrainHeight(at.x, at.z)), at.z);
    this.obj.scale.set(w, h, d);
    this.obj.rotation.set(rx, ry + this.axis, rz, "YXZ");
    if (structure) {
      record(this.lot, this.finishKey, shape, this.obj, c);
      return;
    }
    this.obj.updateMatrix();
    if ((shape === canopy || shape === flowers) && this.prepareCanopy?.(this.obj.matrix) === false)
      return;
    let color = this.colors.get(c);
    if (!color) this.colors.set(c, (color = new T.Color(c)));
    if (this.batches) {
      appendBatch(this.batches, shape, this.obj.matrix, color, this.rooftop);
      return;
    }
    let items = this.bins.get(shape);
    if (!items) this.bins.set(shape, (items = []));
    items.push({ matrix: this.obj.matrix.clone(), color, rooftop: this.rooftop });
  }
  block = cube;
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    ry = 0,
    rz = 0,
    rx = 0,
  ) {
    this.add(this.block, x, y, z, w, h, d, c, ry, rz, rx);
  }
  // Only use this for floor-bearing masonry, steps and posts. Balconies,
  // lintels and bridge decks keep their designed clearance via box/add.
  support(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    yaw = 0,
    shape: typeof cube | typeof disk = cube,
  ) {
    if (this.scene.userData.recordLot) {
      this.add(shape, x, y, z, w, h, d, color, yaw);
      return;
    }
    const p = this.project(x, z);
    const base = this.base ?? terrainHeight(p.x, p.z);
    const diameter = shape === cube ? 1 : 2;
    const bottom = footingLevel(p.x, p.z, w * diameter, d * diameter, this.axis + yaw);
    const extra = Math.max(0, base + y - h / 2 - bottom);
    this.add(shape, x, y - extra / 2, z, w, h + extra, d, color, yaw);
  }
  solid(x: number, z: number, w: number, d: number, height = 5) {
    if (this.axis === 0) this.game.obstacles.push({ ...this.project(x, z), w, d, height });
    else {
      const outline = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]) => {
        const v = this.project(x + (i! * w) / 2, z + (j! * d) / 2);
        return [v.x, v.z] as [number, number];
      });
      this.game.obstacles.push({ ...this.project(x, z), w: w + d, d: w + d, height, outline });
    }
  }
  sign(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    bg: string,
    fg: string,
    angle = 0,
    name = "",
  ) {
    const material = signMaterial(
      text,
      w,
      h,
      bg,
      fg,
      this.finishKey === "arts" && !this.scene.userData.recordLot,
    );
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), material);
    const at = this.project(x, z);
    mesh.position.set(at.x, y + (this.base ?? terrainHeight(at.x, at.z)), at.z);
    mesh.rotation.y = angle + this.axis;
    mesh.name = name;
    this.scene.add(mesh);
  }
  clearPlanting?: (x: number, z: number) => boolean;
  tree(x: number, z: number, palm = false, scale = 1) {
    const lot = this.lot;
    const base = this.base;
    const root = this.project(x, z);
    this.base = base ?? terrainHeight(root.x, root.z);
    this.lot = "";
    const s = scale * (0.85 + this.rnd() * 0.38),
      h = (palm ? 6 : 3.3) * s;
    if (this.clearPlanting?.(root.x, root.z)) {
      // Each of the twelve fronds draws both an angle and a length.
      if (palm) for (let k = 0; k < 24; k++) this.rnd();
      this.base = base;
      this.lot = lot;
      return;
    }
    this.solid(x, z, 0.43 * s, 0.43 * s, h);
    this.support(x, h / 2, z, 0.22 * s, h, 0.22 * s, "#594339", 0, post);
    if (palm) {
      this.fronds(x, z, s, h);
    } else {
      this.crown(x, z, s, h);
    }
    this.lot = lot;
    this.base = base;
  }
  crown(x: number, z: number, s: number, h: number) {
    const phase = x * 0.674 + z * 0.347;
    for (let i = 0; i < 8; i++) {
      const a = phase + i * 2.4;
      const radius = (i < 6 ? 1.9 : 0.67) * s;
      const px = x + Math.sin(a) * radius,
        pz = z + Math.cos(a) * radius;
      const rise = s * (i < 6 ? 2.19 + 0.48 * Math.sin(3.7 * a) : 3.48);
      const y = 0.62 * h + rise;
      this.add(
        post,
        (x + px) / 2,
        y - rise * 0.5,
        (z + pz) / 2,
        0.109 * s,
        Math.hypot(radius, rise),
        0.109 * s,
        "#584438",
        a,
        0,
        Math.atan2(radius, rise),
      );
      const size = s * (1 + 0.17 * Math.sin(a * 4.9));
      for (let j = 0; j < 3; j++) {
        const tint = ["#829974", "#718961", "#aac089", "#60815d", "#95a776"][i % 5]!;
        const color = this.high ? tint : "#62904c";
        this.add(
          canopy,
          px,
          y + j * 0.28 * s,
          pz,
          4.18 * size,
          3.48 * size,
          1,
          color,
          a + j * 1.047,
          0.21 * Math.sin(phase + i),
          (j - 1) * 0.81,
        );
      }
    }
  }
  fronds(x: number, z: number, s: number, h: number) {
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4 + this.rnd() * 0.18;
      const color = ["#397c55", "#77a941", "#94bf49", "#458535"][i % 4]!;
      const length = s * (1 - this.rnd() * 0.22);
      this.add(
        this.high ? fineLeaf : leaf,
        x,
        h,
        z,
        s,
        s,
        length,
        color,
        a,
        0,
        0.28 - (i % 4) * 0.21,
      );
    }
    for (let i = 0; i < 16; i++)
      this.add(post, x, h * (0.06 + i * 0.058), z, 0.233 * s, 0.076, 0.233 * s, "#996642");
    this.add(round, x, h - 0.3, z, 0.47 * s, 0.72 * s, 0.47 * s, "#685437");
  }
  lamp(x: number, z: number, dir: number) {
    this.add(post, x, 2.5, z, 0.095, 5, 0.095, "#254752");
    this.box(x + dir * 0.6, 5.1, z, 1.35, 0.09, 0.11, "#254752", 0, dir * 0.22);
    this.box(x + dir * 1.45, 5.21, z, 0.8, 0.14, 0.35, "#ebeee3");
    this.solid(x, z, 0.2, 0.2);
  }

  flush(shared?: FoliageMaterials) {
    // One instanced draw for each primitive instead of a draw for every window or tree.
    const batches: Batches = this.batches ?? new Map();
    if (!this.batches) {
      for (const [shape, items] of this.bins) {
        for (const item of items)
          appendBatch(batches, shape, item.matrix, item.color, item.rooftop);
      }
    }
    if (batches.size === 0) return;
    // A gate or a courtyard may have no plants at all. Create only the
    // materials required by its batches, including the painted leaf maps.
    const matte = masonry(),
      foliage = leafMaterial();
    for (const [shape, buckets] of batches) {
      const frond = shape === leaf || shape === fineLeaf;
      let material: T.Material = frond ? foliage : (shape.userData.finish ?? matte);
      if (shape === canopy || shape === flowers) {
        const leaves = shared?.get(shape) ?? foliageMaterial(shape === flowers, this.high);
        shared?.set(shape, leaves);
        material = leaves;
      }
      if (!shape.boundingBox) shape.computeBoundingBox();
      const local = shape.boundingBox!.clone();
      if (frond) {
        // The vertex shader displaces each tip by at most z² × .009.
        const wind = 0.009 * Math.max(local.min.z ** 2, local.max.z ** 2);
        local.min.y -= wind;
        local.max.y += wind;
      }
      for (const chunk of buckets.values()) {
        // Supply the final attributes directly to skip an identity fill per instance.
        const mesh = new T.InstancedMesh(shape, material, 0);
        mesh.count = chunk.count;
        const matrices = chunk.matrices.slice(0, chunk.count * 16);
        const colors = chunk.colors.slice(0, chunk.count * 3);
        mesh.instanceMatrix = new T.InstancedBufferAttribute(matrices, 16);
        mesh.instanceColor = new T.InstancedBufferAttribute(colors, 3);
        if (chunk.roofs) mesh.userData.roofs = chunk.roofs;
        const bounds = batchBounds(local, matrices);
        staticBounds(mesh, bounds);
        if (shape instanceof T.BoxGeometry || shape === post) mesh.userData.trim = true;
        mesh.receiveShadow = true;
        mesh.castShadow = shape !== disk;
        this.scene.add(mesh);
      }
    }
    batches.clear();
  }
}
