import { pavedStation } from "./survey";
import { Box3, Vector3, type Frustum } from "three";

// Accurately seat short blades on the *drawn* triangles. Around banks and
// curved steps the interpolated surface differs from the nominal heightfield.
// Each strip is stitched between two fixed coordinates. The campus, north
// and south run along X. The west and east verges run along Z, from the
// higher X boundary to the lower one. The first edge spans the entire strip.
export function elevation(points: ArrayLike<number>, index: ArrayLike<number>) {
  type Strip = { start: number; end: number; low: number; from: number; to: number };
  const rows: Strip[] = [],
    columns: Strip[] = [];
  for (let start = 0; start < index.length; ) {
    const i = index[start]! * 3,
      j = index[start + 1]! * 3;
    const across = points[i] === points[j] ? 2 : 0;
    const from = points[i + across]!,
      to = points[j + across]!;
    let end = start + 3;
    while (
      end < index.length &&
      points[index[end]! * 3 + across] === from &&
      points[index[end + 1]! * 3 + across] === to
    )
      end += 3;
    (across === 2 ? rows : columns).push({ start, end, low: Math.min(from, to), from, to });
    start = end;
  }
  for (const strips of [rows, columns]) strips.sort((a, b) => a.low - b.low);
  function strip(strips: Strip[], v: number) {
    let lo = 0,
      hi = strips.length;
    while (lo + 1 < hi) {
      const m = (lo + hi) >> 1;
      if (strips[m]!.low <= v) lo = m;
      else hi = m;
    }
    return strips[lo]!;
  }
  // The first two indices of each triangle form its leading edge. Find
  // the final such edge before the query point, then interpolate in that face.
  function height({ start, end, from, to }: Strip, along: 0 | 2, u: number, v: number) {
    const t = (v - from) / (to - from);
    let a = start,
      b = end;
    while (a + 3 < b) {
      const m = a + 3 * Math.floor((b - a) / 6);
      const left =
        points[3 * index[m]! + along]! * (1 - t) + points[3 * index[m + 1]! + along]! * t;
      if (left <= u) a = m;
      else b = m;
    }
    const i = 3 * index[a]!,
      j = 3 * index[a + 1]!,
      k = 3 * index[a + 2]!;
    const f = points[k + 2 - along] === from ? i : j;
    const offset = u - (points[i + along]! * (1 - t) + points[j + along]! * t);
    return (
      points[i + 1]! * (1 - t) +
      points[j + 1]! * t +
      (offset * (points[k + 1]! - points[f + 1]!)) / (points[k + along]! - points[f + along]!)
    );
  }
  return (x: number, z: number) => {
    const row = strip(rows, z);
    if (
      columns.length &&
      (x < points[3 * index[row.start]!]! || x > points[3 * index[row.end - 1]!]!)
    )
      return height(strip(columns, x), 2, z, x);
    return height(row, 0, x, z);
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
