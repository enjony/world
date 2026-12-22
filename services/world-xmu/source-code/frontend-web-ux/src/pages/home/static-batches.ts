import * as T from "three";

// Campus batches are in world coordinates, including during reflection
// and shadow passes. A sphere enclosing a long, flat city block intersects
// cameras far outside that block. Keep the box for tighter culling.
export function staticBounds(mesh: T.InstancedMesh, bounds: T.Box3) {
  mesh.boundingBox = bounds;
  mesh.boundingSphere = bounds.getBoundingSphere(new T.Sphere());
  mesh.intersectsFrustum = (frustum) => frustum.intersectsBox(bounds);
}

// Gate and district builds use typed arrays. Rooms and authoring tools
// still inspect the original double-precision entries in Campus.bins.
class Chunk {
  count = 0;
  matrices = new Float32Array(16 * 16);
  colors = new Float32Array(16 * 3);
  roofs?: number[];

  private grow(data: Float32Array) {
    const next = new Float32Array(data.length * 2);
    next.set(data);
    return next;
  }

  push(matrix: T.Matrix4, color: T.Color, rooftop?: boolean) {
    const i = this.count++;
    if (i * 16 === this.matrices.length) {
      this.matrices = this.grow(this.matrices);
      this.colors = this.grow(this.colors);
    }
    matrix.toArray(this.matrices, i * 16);
    color.toArray(this.colors, i * 3);
    if (rooftop) (this.roofs ??= []).push(i);
  }
}

export type Batches = Map<T.BufferGeometry, Map<number, Chunk>>;

export function appendBatch(
  batches: Batches,
  shape: T.BufferGeometry,
  matrix: T.Matrix4,
  color: T.Color,
  rooftop?: boolean,
) {
  let buckets = batches.get(shape);
  if (!buckets) batches.set(shape, (buckets = new Map()));
  const e = matrix.elements;
  // Choose the cell before rounding the position for the GPU.
  const key = Math.floor(e[12] / 190) * 8192 + Math.floor(e[14] / 190);
  let chunk = buckets.get(key);
  if (!chunk) buckets.set(key, (chunk = new Chunk()));
  chunk.push(matrix, color, rooftop);
}

// Each row maps a box to an interval. Keep the same arithmetic order as
// Vector3.applyMatrix4 on all eight corners of an affine transform.
export function batchBounds(local: T.Box3, matrices: Float32Array) {
  const { min, max } = local;
  const box = new T.Box3();
  if (local.isEmpty()) return box;
  for (let axis = 0; axis < 3; axis++) {
    let lo = Infinity,
      hi = -Infinity;
    for (let i = axis; i < matrices.length; i += 16) {
      const x = matrices[i]!,
        y = matrices[i + 4]!,
        z = matrices[i + 8]!,
        t = matrices[i + 12]!;
      const x0 = x * min.x,
        x1 = x * max.x;
      const y0 = y * min.y,
        y1 = y * max.y;
      const z0 = z * min.z,
        z1 = z * max.z;
      lo = Math.min(lo, Math.min(x0, x1) + Math.min(y0, y1) + Math.min(z0, z1) + t);
      hi = Math.max(hi, Math.max(x0, x1) + Math.max(y0, y1) + Math.max(z0, z1) + t);
    }
    box.min.setComponent(axis, lo);
    box.max.setComponent(axis, hi);
  }
  return box;
}
