import { pavedStation } from "./survey";
import { Box3, Vector3, type Frustum } from "three";

// Accurately seat short blades on the *drawn* triangles. Around banks and
// curved steps the interpolated surface differs from the nominal heightfield.
// relief() emits a strip in X order for each pair of rows. Each triangle's
// first two indices form the left boundary of a cross section through it.
export function elevation(points: ArrayLike<number>, index: ArrayLike<number>) {
  const rows: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    if (i === 0 || points[3 * index[i]! + 2] !== points[3 * index[i - 3]! + 2]) rows.push(i);
  }
  rows.push(index.length);
  return (x: number, z: number) => {
    let lo = 0,
      hi = rows.length - 1;
    while (lo + 1 < hi) {
      const m = (lo + hi) >> 1;
      if (points[3 * index[rows[m]!]! + 2]! <= z) lo = m;
      else hi = m;
    }
    let a = rows[lo]!,
      b = rows[hi]!;
    const z0 = points[3 * index[a]! + 2]!,
      z1 = points[3 * index[a + 1]! + 2]!;
    const t = (z - z0) / (z1 - z0);
    while (a + 3 < b) {
      const m = a + 3 * Math.floor((b - a) / 6);
      const left = points[3 * index[m]!]! * (1 - t) + points[3 * index[m + 1]!]! * t;
      if (left <= x) a = m;
      else b = m;
    }
    const i = 3 * index[a]!,
      j = 3 * index[a + 1]!,
      k = 3 * index[a + 2]!;
    const f = points[k + 2] === z0 ? i : j;
    const offset = x - (points[i]! * (1 - t) + points[j]! * t);
    return (
      points[i + 1]! * (1 - t) +
      points[j + 1]! * t +
      (offset * (points[k + 1]! - points[f + 1]!)) / (points[k]! - points[f]!)
    );
  };
}

// Jitter the same world cells when returning on foot, bicycle or by bookmark.
// Advancing the square only replaces cells beyond the visible fade band.
export function scatter(
  roots: Float32Array,
  columns: number,
  spacing: number,
  eyeX: number,
  eyeZ: number,
  sample: (x: number, z: number) => number,
) {
  const left = Math.round(eyeX / spacing) - columns / 2;
  const top = Math.round(eyeZ / spacing) - columns / 2;
  let i = 0;
  for (let r = top; r < top + columns; r++) {
    for (let c = left; c < left + columns; c++) {
      let bits = Math.imul(r, 73856093) ^ Math.imul(c, 19349663) ^ 377510;
      bits = Math.imul(bits ^ (bits >>> 16), 0x7feb352d);
      bits = Math.imul(bits ^ (bits >>> 15), 0x846ca68b);
      bits ^= bits >>> 16;
      const x = (c + ((bits & 1023) + 0.5) / 1024) * spacing;
      const z = (r + (((bits >>> 10) & 1023) + 0.5) / 1024) * spacing;
      roots[i++] = x;
      roots[i++] = sample(x, z);
      roots[i++] = z;
      roots[i++] = (bits >>> 20) / 4096;
    }
  }
}

// Bucket jittered roots by patch on a move. Visibility may change every
// frame, but rebuild the single instanced draw only when a patch enters or
// leaves. The bounds include blade width, maximum bend and wind excursion.
export function lawnPatches(
  columns: number,
  spacing: number,
  reach: number,
  sample: (x: number, z: number) => number,
) {
  const source = new Float32Array(columns * columns * 4);
  const ordered = new Float32Array(source.length);
  const step = 8;
  const patches = Array.from({ length: Math.ceil(columns / step) ** 2 }, () => ({
    box: new Box3(),
    start: 0,
    end: 0,
    visible: false,
  }));
  const root = new Vector3();
  let x = Infinity,
    z = Infinity;
  const radius = columns * spacing * 0.5 - reach - spacing;
  function move() {
    scatter(source, columns, spacing, x, z, sample);
    let n = 0,
      k = 0;
    for (let row = 0; row < columns; row += step)
      for (let col = 0; col < columns; col += step) {
        const patch = patches[k++]!;
        patch.start = n;
        patch.box.makeEmpty();
        for (let j = row; j < Math.min(row + step, columns); j++)
          for (let i = col; i < Math.min(col + step, columns); i++) {
            const index = (j * columns + i) * 4;
            root.fromArray(source, index);
            // Same water cutoff as the grass shader. South of the lake the
            // lower entrance lawn is dry even though its elevation is negative.
            if (root.y < -1.091 && root.z < 0) continue;
            if (pavedStation(root.x, root.z, 0.12) !== undefined) continue;
            patch.box.expandByPoint(root);
            ordered[n++] = root.x;
            ordered[n++] = root.y;
            ordered[n++] = root.z;
            ordered[n++] = source[index + 3]!;
          }
        patch.end = n;
        patch.box.expandByScalar(0.12);
      }
  }
  return function select(eye: Vector3, frustum: Frustum, output: Float32Array) {
    let dirty = Math.max(Math.abs(eye.x - x), Math.abs(eye.z - z)) >= radius;
    if (dirty) {
      x = eye.x;
      z = eye.z;
      move();
    }
    for (const patch of patches) {
      const { box } = patch;
      const dx = Math.max(0, box.min.x - eye.x, eye.x - box.max.x);
      const dz = Math.max(0, box.min.z - eye.z, eye.z - box.max.z);
      const visible =
        patch.start !== patch.end &&
        dx * dx + dz * dz < reach * reach &&
        frustum.intersectsBox(box);
      if (visible !== patch.visible) {
        patch.visible = visible;
        dirty = true;
      }
    }
    if (!dirty) return;
    let cursor = 0;
    for (const patch of patches)
      if (patch.visible) {
        output.set(ordered.subarray(patch.start, patch.end), cursor);
        cursor += patch.end - patch.start;
      }
    return cursor / 4;
  };
}
