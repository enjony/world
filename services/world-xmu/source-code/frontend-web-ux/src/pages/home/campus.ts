import { distantShapes } from "./detail-shapes";
import { footingLevel } from "./foundation";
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
let brush: Promise<FontFace> | undefined;
export class Campus {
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
    if (!this.bins.has(shape)) this.bins.set(shape, []);
    this.bins
      .get(shape)!
      .push({ matrix: this.obj.matrix.clone(), color: new T.Color(c), rooftop: this.rooftop });
  }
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
    this.add(cube, x, y, z, w, h, d, c, ry, rz, rx);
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
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = Math.round((512 * h) / w);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, canvas.height);
    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font =
      "bold " + Math.floor(canvas.height * 0.77) + 'px "Songti SC", "Noto Serif CJK SC", serif';
    ctx.fillText(text, 256, canvas.height * 0.53, 488);
    const map = new T.CanvasTexture(canvas);
    // Local subset of Ma Shan Zheng (OFL). The schedule records the glyph
    // positions in Blender without needing to fetch any browser assets.
    if (
      this.finishKey === "arts" &&
      !this.scene.userData.recordLot &&
      typeof FontFace !== "undefined" &&
      location.protocol.startsWith("http")
    ) {
      brush ??= new FontFace("ArtsInscription", "url(/assets/arts-inscription.ttf)")
        .load()
        .then((face) => {
          document.fonts.add(face);
          return face;
        });
      brush.then(
        () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.font = Math.floor(canvas.height * 0.91) + "px ArtsInscription";
          ctx.fillText(text, 256, canvas.height * 0.5, 488);
          map.needsUpdate = true;
        },
        () => {},
      ); // Keep the system typeface if the font is unavailable.
    }
    map.colorSpace = T.SRGBColorSpace;
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, alphaTest: 0.35 }),
    );
    const at = this.project(x, z);
    mesh.position.set(at.x, y + (this.base ?? terrainHeight(at.x, at.z)), at.z);
    mesh.rotation.y = angle + this.axis;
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

  flush() {
    // One instanced draw for each primitive instead of a draw for every window or tree.
    const matte = masonry(),
      foliage = leafMaterial(),
      leaves = foliageMaterial(false, this.high),
      garden = foliageMaterial(true, this.high);
    for (const [shape, items] of this.bins) {
      const buckets = new Map<string, typeof items>();
      for (const item of items) {
        const e = item.matrix.elements;
        const key = Math.floor(e[12] / 190) + "," + Math.floor(e[14] / 190);
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key)!.push(item);
      }
      for (const chunk of buckets.values()) {
        const mesh = new T.InstancedMesh(
          shape,
          shape === flowers
            ? garden
            : shape === canopy
              ? leaves
              : shape === leaf || shape === fineLeaf
                ? foliage
                : matte,
          chunk.length,
        );
        chunk.forEach(({ matrix, color, rooftop }, i) => {
          if (rooftop) (mesh.userData.roofs ??= []).push(i);
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i, color);
        });
        if (shape === cube || shape === post) mesh.userData.trim = true;
        mesh.receiveShadow = true;
        mesh.castShadow = shape !== disk;
        this.scene.add(mesh);
      }
    }
  }
}
