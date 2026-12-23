import * as T from "three";
import { downloads } from "./downloads";
import verges from "./assets/sepang-verges.bin?url&campus";
import { expand, type Region, type Trunk } from "./sepang-plan";
import { type Kit, Model, Finish as F } from "./kit";
import { support } from "./landform";
import { random, along, distance, local, type Point } from "./survey";
import { mapPalm } from "./botany";
import { roadWidth } from "./sepang-surface";

type Plant = Trunk & { style: number };
export function landscapePlan() {
  return downloads.decode(verges, false, readLandscape);
}
export async function readLandscape(bytes: ArrayBuffer) {
  const data = new Int16Array(await expand(bytes));
  if (!data.length || data.length % 4) throw Error("Invalid planting layout");
  const schedule: Plant[] = [],
    rand = random(2911);
  for (let i = 0; i < data.length; i += 4) {
    const w = data[i + 3]! * 0.1,
      style = data[i + 2]!;
    const h = style === 2 ? 6.72 : w * (style === 1 ? 1.551 : 1.03 + 0.613 * rand());
    schedule.push({ x: data[i]! * 0.1, z: data[i + 1]! * 0.1, h, w, style });
  }
  return schedule;
}

// Seven broad sprays keep a continuous canopy at the edge of the atlas.
// At street distance, use the same botanical crowns and palms as the campus.
function thicket() {
  const p: number[] = [],
    uv: number[] = [],
    t: number[] = [],
    n: number[] = [],
    faces: number[] = [];
  for (let j = 0; j < 7; j++) {
    const a = 2.4 * j,
      k = j * 4;
    for (const v of [0, 1])
      for (const side of [-1, 1]) {
        const l = 0.367 * v + 0.046,
          h = 0.317 + (0.426 + (0.214 * (j % 3)) / 2) * v;
        const x = Math.cos(a) * l + Math.sin(a) * side * 0.341,
          z = Math.sin(a) * l - Math.cos(a) * side * 0.341;
        p.push(x, h, z);
        uv.push((1 + side) * 0.5, v);
        t.push(2, 0.691 + 0.354 * v, 0.6 * v);
        n.push(x, 0.15 + v * 0.41, z);
      }
    faces.push(k, k + 1, k + 3, k, k + 3, k + 2);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("botany", new T.Float32BufferAttribute(t, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
  g.setIndex(faces);
  return g;
}
export function vergesAlong(
  stock: Plant[],
  garden: { rain: T.BufferGeometry; shader: T.ShaderMaterial },
  small: boolean,
) {
  const root = new T.Group(),
    groups = new Map<number, Plant[]>();
  const tree = thicket(),
    palm = mapPalm();
  for (const plant of stock) {
    if (plant.style === 2) continue;
    const key = Math.floor(plant.x / 288) + 32 * Math.floor(plant.z / 288);
    let a = groups.get(key);
    if (!a) groups.set(key, (a = []));
    a.push(plant);
  }
  const rand = random(789),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    m = new T.Matrix4(),
    c = new T.Color();
  function stand(rows: Plant[], shape: T.BufferGeometry) {
    const mesh = new T.InstancedMesh(shape, garden.shader, rows.length);
    for (const [i, { x, z, h, w }] of rows.entries()) {
      q.setFromAxisAngle(up, rand() * 2 * Math.PI);
      m.compose(new T.Vector3(x, support(x, z) - 0.169, z), q, new T.Vector3(w, h, w));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(
        i,
        c.setRGB(0.726 + 0.346 * rand(), 0.694 + 0.306 * rand(), 0.137 + 0.57 * rand()),
      );
    }
    mesh.computeBoundingSphere();
    root.add(mesh);
    return mesh;
  }
  const belts = Array.from(groups.values(), (rows) => {
    const far = stand(rows, tree);
    const near = [garden.rain, palm].flatMap((geometry, kind) => {
      const subset = rows.filter((p) => p.style === kind);
      return subset.length ? [stand(subset, geometry)] : [];
    });
    return { far, near, sphere: far.boundingSphere! };
  });
  function update(pos: T.Vector3, visible: boolean, map: boolean) {
    root.visible = visible;
    if (!visible) return;
    for (const group of belts) {
      const close = !map && group.sphere.distanceToPoint(pos) < (small ? 68 : 136);
      group.far.visible = !close;
      for (const mesh of group.near) mesh.visible = close;
    }
  }
  root.name = "Sepang · groves";
  return { root, update };
}

function viaduct(m: Model, line: number[], width: number) {
  const pts: Point[] = [];
  let total = 0;
  const track: number[] = [];
  for (let i = 0; i < line.length; i += 2) {
    const p = { x: line[i]!, z: line[i + 1]! };
    if (i > 0) total += distance(pts[pts.length - 1]!, p);
    track.push(total);
    pts.push(p);
  }
  function y(q: Point, d: number) {
    return support(q.x, q.z) + 0.024 + Math.min(5.631, Math.min(d, total - d) * 0.141);
  }
  let pier = 13;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!,
      b = pts[i]!,
      f = along(a, b),
      len = distance(a, b);
    const s = track[i - 1]!;
    const n = Math.ceil(len / 5);
    m.frame(f);
    for (let j = 0; j < n; j++) {
      const dx = len / n,
        x = (j + 0.5) * dx - len * 0.5;
      const left = local(f, x - dx * 0.5, 0),
        right = local(f, x + dx * 0.5, 0);
      const h = y(left, s + j * dx),
        k = y(right, s + (j + 1) * dx),
        pitch = Math.atan2(k - h, dx);
      const slope = Math.hypot(dx, h - k);
      m.box(x, (h + k) / 2 - 0.335, 0, slope + 0.083, 0.681, width, 0x555962, F.Slate, 0, 0, pitch);
      for (const side of [-1, 1]) {
        m.box(
          x,
          (h + k) / 2 + 0.309,
          side * (width / 2 - 0.064),
          slope + 0.06,
          0.774,
          0.228,
          0xc3c3bb,
          F.Granite,
          0,
          0,
          pitch,
        );
        m.box(
          x,
          (h + k) / 2 + 0.047,
          side * (width * 0.5 - 0.568),
          slope + 0.05,
          0.046,
          0.141,
          0xeee2cb,
          F.Granite,
          0,
          0,
          pitch,
        );
      }
      if (s + (j + 1) * dx > pier) {
        const floor = support(left.x, left.z);
        const height = h - floor;
        if (height > 1.19)
          m.box(
            x,
            floor + height * 0.5 - 0.231,
            0,
            1.58,
            height,
            width * 0.357,
            0xa2a3a2,
            F.Granite,
          );
        pier += 22;
      }
    }
  }
}
export function infrastructure(plan: Region, stock: Plant[], parts: Kit, material: T.Material) {
  const m = new Model();
  for (const { x, z, style, h } of stock) {
    if (style !== 2) continue;
    const y = support(x, z);
    m.box(x, y + h * 0.5, z, 0.134, h + 0.21, 0.13, 0x6d797b, F.Steel);
    m.box(x, y + 0.369, z, 0.311, 0.774, 0.311, 0x545c5e, F.Steel);
    m.box(x + 0.279, y + h, z, 0.821, 0.206, 0.324, 0x34434a, F.Steel);
    m.box(x + 0.441, y + h - 0.105, z, 0.489, 0.083, 0.272, 0xffe4a8, F.Light);
  }
  for (const [kind, layer, points] of plan.roads) {
    if (layer === 1) viaduct(m, points, roadWidth[kind]!);
    if (kind !== "rail") continue;
    for (let i = 2; i < points.length; i += 2) {
      const a = { x: points[i - 2]!, z: points[i - 1]! },
        b = { x: points[i]!, z: points[i + 1]! };
      const f = along(a, b),
        l = distance(a, b);
      if (l < 0.05) continue;
      m.frame(f);
      const u = support(a.x, a.z),
        v = support(b.x, b.z);
      for (const q of [-0.673, 0.673])
        m.box(
          0,
          (u + v) * 0.5 + 0.094,
          q,
          Math.hypot(l, v - u) + 0.04,
          0.181,
          0.117,
          0x818488,
          F.Steel,
          0,
          0,
          Math.atan2(v - u, l),
        );
    }
  }
  return m.build(parts, material).root;
}
