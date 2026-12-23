import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { downloads } from "./downloads";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import url from "./assets/architecture.glb?url&campus";
import { local, origin, type XYZ, type Pose, type UV } from "./survey";

export type Part =
  | "masonry"
  | "kerb"
  | "cap"
  | "pole"
  | "column"
  | "foot"
  | "capital"
  | "arcade"
  | "arch"
  | "bay"
  | "lintel"
  | "pediment"
  | "hip"
  | "ridge"
  | "drum"
  | "annulus"
  | "lantern"
  | "trunk"
  | "bollard"
  | "rib"
  | "flared"
  | "cupola";
export type Kit = Map<Part, T.BufferGeometry>;
export async function components() {
  return downloads.decode(url, false, readComponents);
}
function normalisePart(geometry: T.BufferGeometry) {
  geometry.computeBoundingBox();
  const centre = geometry.boundingBox!.getCenter(new T.Vector3());
  const span = geometry.boundingBox!.getSize(new T.Vector3());
  // A single panel may have zero thickness along one axis.
  span.set(span.x || 1, span.y || 1, span.z || 1);
  geometry.translate(-centre.x, -centre.y, -centre.z);
  geometry.scale(1 / span.x, 1 / span.y, 1 / span.z);
  return { geometry, centre, span };
}
export async function readComponents(bytes: ArrayBuffer) {
  const data = await new GLTFLoader().parseAsync(bytes, "");
  const parts: Kit = new Map();
  data.scene.traverse((n) => {
    if (!(n instanceof T.Mesh)) return;
    const g: T.BufferGeometry = n.geometry;
    normalisePart(g);
    parts.set(n.name as Part, g);
  });
  return parts;
}
export const enum Finish {
  Plaster,
  Granite,
  Glass,
  Tile,
  Wood,
  Steel,
  Light,
  Brick,
  Earth,
  Palm,
  Bark,
  Slate,
  Field,
  Bronze,
  Turf,
  RecessedGlass,
  Wire,
  HonedStone,
  RailGlass,
  RadialPaving,
  Seating,
  NameBand,
  AtriumGlass,
  FlutedStone,
  WindowLiner,
  WindowPier,
  RoofScreen,
  Coping,
  RoofDeck,
}
export type Paint = number | readonly [number, number];
// First colour is the walk material, second colour the illustrated map finish.
export const wall: Paint = [0xe2ddcf, 0xb3b1b5],
  marble: Paint = [0xd4c9b8, 0xc0bdba],
  ivory: Paint = [0xf6efe1, 0xd2cfd1],
  edge: Paint = [0xb6ac9d, 0x8b898f],
  cavity: Paint = [0x514b44, 0x48434a],
  red: Paint = [0x99402a, 0x962920],
  tile: Paint = [0xbd5027, 0xb84e31],
  bronze: Paint = [0x533623, 0x593939],
  pane: Paint = [0x243139, 0x344352],
  frames: Paint = [0x312e2a, 0x3f3d40],
  brick: Paint = [0xb15639, 0xb7553f],
  zinc: Paint = [0x797c7c, 0x777982],
  concrete: Paint = [0xaca798, 0x888890],
  tarmac: Paint = [0x54535a, 0x414958];
export const num = (color: number): XYZ => [
  ((color >> 16) & 255) / 255,
  ((color >> 8) & 255) / 255,
  (color & 255) / 255,
];
function tint(c: Paint, kind: Finish) {
  return [...num(typeof c === "number" ? c : c[0]), ...num(typeof c === "number" ? c : c[1]), kind];
}
type Level = 0 | 1 | 2;
type PanelPart = ReturnType<typeof normalisePart> & { name: string };
type Batch = { part: Part | PanelPart; matrices: number[]; data: number[]; level: Level };
const vertical = new T.Vector3(0, 1, 0),
  up = new T.Vector3(0, 1, 0);
const pos = new T.Vector3(),
  size = new T.Vector3(),
  spin = new T.Quaternion(),
  az = new T.Quaternion(),
  rot = new T.Euler(),
  mat = new T.Matrix4();
function addColors(g: T.BufferGeometry, data: number[], instanced: boolean) {
  const colors = new Float32Array((data.length / 7) * 3),
    finish = new Float32Array((data.length / 7) * 4);
  for (let i = 0, n = 0; i < data.length; i += 7, n++) {
    for (let k = 0; k < 3; k++) colors[n * 3 + k] = data[i + k]!;
    for (let k = 0; k < 4; k++) finish[n * 4 + k] = data[i + 3 + k]!;
  }
  const Attribute = instanced ? T.InstancedBufferAttribute : T.BufferAttribute;
  g.setAttribute("day", new Attribute(colors, 3));
  g.setAttribute("illustration", new Attribute(finish, 4));
}
type QuadUV = [UV, UV, UV, UV];
type Surface = {
  positions: number[];
  data: number[];
  patches: { start: number; corners: QuadUV }[];
};
function geo({ positions, data, patches }: Surface) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  addColors(g, data, false);
  if (patches.length) {
    // Expand only on batches carrying mapped panels. A normalized pair
    // uses four bytes and both triangles share the same diagonal samples.
    const uv = new T.BufferAttribute(new Uint16Array((2 * positions.length) / 3), 2, true);
    const order = [0, 1, 2, 0, 2, 3] as const;
    for (const { start, corners } of patches) {
      let i = start;
      for (const k of order) uv.setXY(i++, ...corners[k]);
    }
    g.setAttribute("uv", uv);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
export type SurveyObserver = (batch: string, place: string) => void;
export class Model {
  // The offline survey can index shared instanced draws by building. No
  // per-instance labels, buffers, or alternate geometry are sent to players.
  private owner = "";
  constructor(private observe?: SurveyObserver) {}
  site(code = "") {
    this.owner = code;
  }
  private frames = new Map<string, Batch>();
  private panels: Surface[] = [0, 1, 2].map(() => ({ positions: [], data: [], patches: [] }));
  private current = origin;
  private detail: Level = 0;
  private batch = "";
  private insert(part: Part | PanelPart, p: Paint | undefined, finish: Finish) {
    const level = this.detail,
      step = level === 0 ? 600 : level === 1 ? 240 : 102;
    const label = typeof part === "string" ? part : "panels-" + part.name;
    const key =
      this.batch ||
      label + "/" + level + "/" + Math.round(pos.x / step) + "/" + Math.round(pos.z / step);
    let b = this.frames.get(key);
    if (!b) {
      b = { part, level, matrices: [], data: [] };
      this.frames.set(key, b);
    } else if (b.part !== part || b.level !== level || b.data.length > 0 !== (p !== undefined))
      throw Error("Inconsistent part " + label);
    mat.compose(pos, spin, size);
    this.observe?.(key, this.owner);
    b.matrices.push(...mat.elements);
    if (p !== undefined) b.data.push(...tint(p, finish));
  }
  // An explicit batch keeps a removable shell in a single draw even
  // when other buildings use the same part and level.
  frame(f: Pose = origin, batch = "") {
    this.batch = batch;
    this.current = f;
    this.detail = 0;
  }
  tier(level: Level) {
    this.detail = level;
  }
  place(
    part: Part,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: Paint,
    finish = Finish.Plaster,
    yaw = 0,
    rx = 0,
    rz = 0,
  ) {
    const q = local(this.current, x, z);
    pos.set(q.x, y, q.z);
    size.set(w, h, d);
    spin.setFromEuler(rot.set(rx, this.current.yaw + yaw, rz, "YXZ"));
    this.insert(part, color, finish);
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: Paint,
    finish = Finish.Plaster,
    yaw = 0,
    rx = 0,
    rz = 0,
  ) {
    this.place("masonry", x, y, z, w, h, d, color, finish, yaw, rx, rz);
  }
  column(
    x: number,
    y: number,
    z: number,
    d: number,
    h: number,
    color: Paint,
    finish = Finish.Granite,
    part: Part = "column",
  ) {
    this.place(part, x, y, z, d, h, d, color, finish);
  }
  // A line member is measured at its joint centres. Local Y follows the span.
  beam(a: XYZ, b: XYZ, r: number, color: Paint, finish = Finish.Steel, part: Part = "pole", d = r) {
    const q = local(this.current, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2);
    pos.set(q.x, (a[1] + b[1]) / 2, q.z);
    up.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = up.length();
    if (len < 0.0001) return;
    size.set(r, len, d);
    spin
      .setFromUnitVectors(vertical, up.normalize())
      .premultiply(az.setFromAxisAngle(vertical, this.current.yaw));
    this.insert(part, color, finish);
  }
  face(a: XYZ, b: XYZ, c: XYZ, color: Paint, finish = Finish.Plaster) {
    this.observe?.("Surfaces " + this.detail, this.owner);
    const dest = this.panels[this.detail]!,
      t = tint(color, finish);
    for (const v of [a, b, c]) {
      const q = local(this.current, v[0], v[2]);
      dest.positions.push(q.x, v[1], q.z);
      dest.data.push(...t);
    }
  }
  quad(a: XYZ, b: XYZ, c: XYZ, d: XYZ, color: Paint, finish = Finish.Plaster, corners?: QuadUV) {
    if (corners) {
      const batch = this.panels[this.detail]!;
      batch.patches.push({ start: batch.positions.length / 3, corners });
    }
    this.face(a, b, c, color, finish);
    this.face(a, c, d, color, finish);
  }
  // Reuse a set of local faces across frames. A named panel part occupies
  // the same normalised cube as a Sculta part for local survey addressing.
  panelPart(name: string, crease?: number): PanelPart {
    const panel = this.panels[0]!;
    if (
      !name ||
      !panel.positions.length ||
      this.frames.size ||
      this.panels.slice(1).some((p) => p.positions.length)
    )
      throw Error("Expected named local faces at level zero");
    const geometry = geo(panel);
    if (crease !== undefined) toCreasedNormals(geometry, crease);
    return { name, ...normalisePart(geometry) };
  }
  // With no uniform paint, share the original per-vertex materials.
  instance(shape: PanelPart, paint?: Paint, finish = Finish.Plaster, lift = 0) {
    const { centre, span } = shape,
      q = local(this.current, centre.x, centre.z);
    pos.set(q.x, centre.y + lift, q.z);
    size.copy(span);
    spin.setFromAxisAngle(vertical, this.current.yaw);
    this.insert(shape, paint, finish);
  }
  build(parts: Kit, material: T.Material) {
    const root = new T.Group();
    const groups: { mesh: T.Mesh; level: number; sphere: T.Sphere }[] = [];
    let solids = 0,
      triangles = 0;
    for (const [name, b] of this.frames) {
      const base = typeof b.part === "string" ? parts.get(b.part) : b.part.geometry;
      if (!base) throw new Error("Missing Sculta part " + b.part);
      const g = new T.BufferGeometry();
      g.setAttribute("position", base.getAttribute("position"));
      g.setAttribute("normal", base.getAttribute("normal"));
      if (base.index) g.setIndex(base.index);
      if (base.hasAttribute("uv")) g.setAttribute("uv", base.getAttribute("uv"));
      if (b.data.length) addColors(g, b.data, true);
      else for (const key of ["day", "illustration"]) g.setAttribute(key, base.getAttribute(key));
      const count = b.matrices.length / 16;
      const mesh = new T.InstancedMesh(g, material, count);
      mesh.instanceMatrix.array.set(b.matrices);
      mesh.name = name;
      mesh.computeBoundingSphere();
      if (b.level) groups.push({ mesh, level: b.level, sphere: mesh.boundingSphere! });
      root.add(mesh);
      solids += count;
      triangles += (count * (g.index?.count ?? g.getAttribute("position").count)) / 3;
    }
    for (const [i, panel] of this.panels.entries())
      if (panel.positions.length) {
        const geometry = geo(panel);
        const mesh = new T.Mesh(geometry, material);
        mesh.name = "Surfaces " + i;
        root.add(mesh);
        triangles += panel.positions.length / 9;
        if (i) groups.push({ mesh, level: i, sphere: geometry.boundingSphere! });
      }
    this.frames.clear();
    this.panels = [];
    return {
      root,
      solids,
      triangles,
      update(eye: T.Vector3, small: boolean, aerial: boolean) {
        for (const { mesh, level, sphere } of groups) {
          mesh.visible = aerial
            ? level === 1
            : sphere.distanceToPoint(eye) < (level === 1 ? 195 : 62) * (small ? 0.7 : 1);
        }
      },
    };
  }
}
