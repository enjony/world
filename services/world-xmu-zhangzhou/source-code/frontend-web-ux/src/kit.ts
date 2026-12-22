import { resources } from "./resources";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import url from "./assets/architecture.glb?url&chunks";
import { panelCount } from "./finishes";
import { type Pose, local, wings } from "./survey";

export type Part =
  | "block"
  | "slab"
  | "post"
  | "drum"
  | "shaft"
  | "crown"
  | "plinth"
  | "hip"
  | "roof"
  | "gable"
  | "ridge"
  | "bay"
  | "arcade"
  | "lunette"
  | "archivolt"
  | "ring"
  | "cone"
  | "shell"
  | "sail"
  | "fin"
  | "vault"
  | "rib"
  | "foil"
  | "scroll"
  | "barrel";
export type Kit = Map<Part, T.BufferGeometry>;
export async function readKit(): Promise<Kit> {
  const gltf = await new GLTFLoader().parseAsync(await resources.read(url), "");
  const kit: Kit = new Map();
  gltf.scene.traverse((child) => {
    if (!(child instanceof T.Mesh)) return;
    const g = child.geometry as T.BufferGeometry;
    g.computeBoundingBox();
    const size = g.boundingBox!.getSize(new T.Vector3());
    const center = g.boundingBox!.getCenter(new T.Vector3());
    // All placements use full outer dimensions and the centre of the measured box.
    g.translate(-center.x, -center.y, -center.z);
    g.scale(1 / size.x, 1 / size.y, 1 / size.z);
    if (child.name === "bay") {
      // Keep the aperture contour from the actual Sculta mesh. Its narrow
      // jambs and the inside face become subpixel on distant elevations.
      const front: number[] = [],
        inner: number[] = [];
      const indices = g.index!,
        pos = g.getAttribute("position");
      for (let i = 0; i < indices.count; i += 3) {
        const tri = [indices.getX(i), indices.getX(i + 1), indices.getX(i + 2)];
        const target = tri.every((k) => pos.getZ(k) > 0.499) ? front : inner;
        target.push(...tri);
      }
      if (!front.length || !inner.length) throw new Error("Missing bay contour");
      g.setIndex([...front, ...inner]);
      g.userData.front = front.length;
    }
    kit.set(child.name as Part, g);
  });
  return kit;
}
export const stone = 0xdad9d1,
  white = 0xeeeae0,
  reveal = 0x777670,
  trim = 0xb5b3aa,
  dark = 0x373235,
  tiles = 0xbd4b27,
  red = 0x85382a,
  glass = 0x34444a;
export const enum Finish {
  Masonry,
  Tile,
  Glazing,
  Steel,
  Stone,
  Timber,
  Lamp,
  Paint,
  Brick,
}
// Distance tiers use the same silhouettes. Only small trim and fine divisions disappear.
export type Detail = 0 | 1 | 2;
type Group = {
  part: Part;
  tier: Detail;
  matrices: number[];
  tints: number[];
  info: number[];
  addresses: number[];
};
const origin = { x: 0, z: 0, yaw: 0 };
export class Pieces {
  owner = 0;
  panels = 1;
  private batches = new Map<string, Group>();
  private matrix = new T.Matrix4();
  private pos = new T.Vector3();
  private scale = new T.Vector3();
  private rot = new T.Quaternion();
  private euler = new T.Euler();
  private tint = new T.Color();
  private current: Pose = origin;
  private level: Detail = 0;
  private height = 1;
  stretchHeight(ratio: number) {
    this.height = ratio;
  }
  frame(pose: Pose = origin, detail: Detail = 0) {
    this.current = pose;
    this.level = detail;
  }
  tier(n: Detail) {
    this.level = n;
  }
  // Place a solid by centre and full span. Coordinates are metres in the active local frame.
  put(
    part: Part,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    finish = Finish.Masonry,
    yaw = 0,
    rx = 0,
    rz = 0,
  ) {
    const p = local(this.current, x, z);
    y *= this.height;
    h *= this.height;
    const tier = this.level;
    const bucket = part === "bay" ? 110 : tier === 0 ? 480 : tier === 1 ? 160 : 96;
    const key =
      part +
      "/" +
      tier +
      "/" +
      Math.floor((p.x + bucket / 2) / bucket) +
      "/" +
      Math.floor((p.z + bucket / 2) / bucket);
    let batch = this.batches.get(key);
    if (!batch) {
      batch = { part, tier, matrices: [], tints: [], info: [], addresses: [] };
      this.batches.set(key, batch);
    }
    this.matrix.compose(
      this.pos.set(p.x, y, p.z),
      this.rot.setFromEuler(this.euler.set(rx, this.current.yaw + yaw, rz, "YXZ")),
      this.scale.set(w, h, d),
    );
    batch.matrices.push(...this.matrix.elements);
    this.tint.setHex(color);
    batch.tints.push(this.tint.r, this.tint.g, this.tint.b);
    batch.info.push((this.owner << 4) + finish, w, h, d);
    const observed = tier < 2 && this.owner > 0 && this.owner <= wings.length;
    batch.addresses.push(observed ? this.panels : 0);
    if (observed) this.panels += panelCount(w, h, d);
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    finish = Finish.Masonry,
    yaw = 0,
    rx = 0,
    rz = 0,
  ) {
    this.put("block", x, y, z, w, h, d, color, finish, yaw, rx, rz);
  }
  post(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    color: number,
    finish = Finish.Steel,
  ) {
    this.put("post", x, y, z, w, h, w, color, finish);
  }
  build(kit: Kit, material: T.Material) {
    const root = new T.Group();
    const detail: { mesh: T.InstancedMesh; tier: number; sphere: T.Sphere; front?: number }[] = [];
    let total = 0;
    for (const batch of this.batches.values()) {
      const base = kit.get(batch.part);
      if (!base) throw new Error("Missing Sculta module " + batch.part);
      // Share base vertex buffers between districts. Only instance data varies.
      const g = new T.BufferGeometry();
      g.setIndex(base.index);
      for (const [key, attr] of Object.entries(base.attributes)) g.setAttribute(key, attr);
      g.setAttribute(
        "surfaceInfo",
        new T.InstancedBufferAttribute(new Float32Array(batch.info), 4),
      );
      g.setAttribute(
        "firstPanel",
        new T.InstancedBufferAttribute(new Float32Array(batch.addresses), 1),
      );
      const count = batch.tints.length / 3;
      const mesh = new T.InstancedMesh(g, material, count);
      // District transforms live in the instance buffer. The parent and
      // these identity meshes do not need to recompose their matrices.
      mesh.matrixAutoUpdate = false;
      mesh.name = "solid-" + batch.part + "-" + batch.tier;
      mesh.instanceMatrix.array.set(batch.matrices);
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(batch.tints), 3);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      if (batch.tier > 0 || base.userData.front)
        detail.push({
          mesh,
          tier: batch.tier,
          sphere: mesh.boundingSphere!,
          front: base.userData.front,
        });
      root.add(mesh);
      total += count;
    }
    this.batches.clear();
    return {
      root,
      total,
      panels: this.panels,
      update(eye: T.Vector3, small: boolean, aerial = false) {
        for (const { mesh, tier, sphere, front } of detail) {
          const distance = sphere.distanceToPoint(eye);
          if (front)
            mesh.geometry.setDrawRange(
              0,
              !aerial && distance > (small ? 115 : 188) ? front : Infinity,
            );
          if (tier === 0) continue;
          const range = (tier === 2 ? 60 : 160) * (small ? 0.7 : 1);
          mesh.visible = aerial ? tier === 1 : distance < range;
        }
      },
    };
  }
}
