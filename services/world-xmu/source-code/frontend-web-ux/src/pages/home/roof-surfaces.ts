import * as T from "three";

// Keep only references to architectural instances, never a copy of the large
// triangle soup. A parachute or a footstep only probes its local eight metres.
type Part = {
  mesh: T.Mesh;
  instance: number;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  top: number;
};

const key = (x: number, z: number) => x * 8192 + z;
const cell = (v: number) => Math.floor(v / 8);

export function roofSurfaces() {
  const cells = new Map<number, Part[]>();
  // Upright fixtures can be much narrower than a footstep. Keep their
  // clearance separate so a mast never becomes a walkable floor.
  const posts = new Map<number, T.Box3[]>();
  function addPost(box: T.Box3) {
    const bounds = box.clone().expandByVector(new T.Vector3(0.68, 0, 0.68));
    for (let i = cell(bounds.min.x); i <= cell(bounds.max.x); i++)
      for (let j = cell(bounds.min.z); j <= cell(bounds.max.z); j++) {
        const k = key(i, j);
        const list = posts.get(k);
        if (list) list.push(bounds);
        else posts.set(k, [bounds]);
      }
  }
  const model = new T.Matrix4();
  const inverse = new T.Matrix4();
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  const ray = new T.Ray(),
    hit = new T.Vector3();

  function add(mesh: T.Mesh, instance: number, { min, max }: T.Box3) {
    if (max.y < 2 || max.x - min.x < 0.5 || max.z - min.z < 0.5) return;
    const part = { mesh, instance, x0: min.x, x1: max.x, z0: min.z, z1: max.z, top: max.y };
    for (let i = cell(min.x); i <= cell(max.x); i++)
      for (let j = cell(min.z); j <= cell(max.z); j++) {
        const k = key(i, j);
        const list = cells.get(k);
        if (list) list.push(part);
        else cells.set(k, [part]);
      }
  }

  // Test the original faces in local coordinates. This handles rotated hips,
  // concave footprints, narrow courtyards and sloping roofs without turning
  // their coarse flight-clearance boxes into invisible floors.
  function height(x: number, z: number, requireClearance = false) {
    const parts = cells.get(key(cell(x), cell(z)));
    if (!parts) return;
    let y = -Infinity;
    for (const p of parts) {
      if (p.top <= y || x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
      const { mesh, instance } = p;
      if (mesh instanceof T.InstancedMesh) mesh.getMatrixAt(instance, model);
      else model.copy(mesh.matrixWorld);
      inverse.copy(model).invert();
      ray.origin.set(x, p.top + 1, z).applyMatrix4(inverse);
      ray.direction.set(0, -1, 0).transformDirection(inverse);
      const { index, attributes } = mesh.geometry;
      const pos = attributes.position!;
      const total = index?.count ?? pos.count;
      for (let i = 0; i < total; i += 3) {
        a.fromBufferAttribute(pos, index ? index.getX(i) : i);
        b.fromBufferAttribute(pos, index ? index.getX(i + 1) : i + 1);
        c.fromBufferAttribute(pos, index ? index.getX(i + 2) : i + 2);
        if (ray.intersectTriangle(a, b, c, false, hit)) y = Math.max(y, hit.applyMatrix4(model).y);
      }
    }
    if (!Number.isFinite(y)) return;
    if (requireClearance) {
      const nearby = posts.get(key(cell(x), cell(z)));
      if (
        nearby?.some(
          ({ min, max }) =>
            min.x <= x &&
            x <= max.x &&
            min.z <= z &&
            z <= max.z &&
            max.y > y + 0.12 &&
            min.y < y + 2.1,
        )
      )
        return;
    }
    return y;
  }
  return { add, addPost, height };
}
