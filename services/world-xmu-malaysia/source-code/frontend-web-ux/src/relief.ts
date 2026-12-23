import { land } from "./landform";
import { stairEdge } from "./survey";

// Keep the shoreline and stairs dense. On a smooth grade a short chord is
// sufficient within 4 mm. Neighbouring rows share a single line of
// vertices, zipped in increasing X order, so there are no cracks or T-joints.
export function relief(small: boolean) {
  function axis(ranges: [number, number][]) {
    const values: number[] = [];
    let value = -1500;
    for (const [to, step] of ranges) {
      const count = Math.ceil((to - value) / step);
      for (let i = 0; i < count; i++) values.push(value + ((to - value) * i) / count);
      value = to;
    }
    return [...values, value];
  }
  const xs = axis([
    [-560, 65],
    [-250, 6],
    [-140, 3],
    [205, small ? 1.32 : 0.97],
    [470, 5],
    [1500, 65],
  ]);
  // Preserve the cut under the last seating bay. A triangle reaching past
  // the end wall would draw the side embankment through the steps.
  for (const edge of [-stairEdge, stairEdge]) {
    const i = xs.findIndex((x) => x >= edge);
    if (xs[i] !== edge) xs.splice(i, 0, edge);
  }
  const zs = axis([
    [-620, 60],
    [-328, 6],
    [-108, small ? 1.45 : 0.94],
    [34, 3.2],
    [93, small ? 0.96 : 0.61],
    [225, 5],
    [1500, 70],
  ]);
  const w = xs.length;
  const heights = new Float32Array(w * zs.length);
  const keep = new Uint8Array(heights.length);
  for (let i = 0; i < zs.length; i++) {
    const start = i * w;
    for (let j = 0; j < w; j++) heights[start + j] = land(xs[j]!, zs[i]!);
    function fit(a: number, b: number) {
      const slope = (heights[start + b]! - heights[start + a]!) / (xs[b]! - xs[a]!);
      let worst = 0.004,
        cut = 0;
      for (let j = a + 1; j < b; j++) {
        const error = Math.abs(
          heights[start + j]! - heights[start + a]! - slope * (xs[j]! - xs[a]!),
        );
        if (error > worst) {
          worst = error;
          cut = j;
        }
      }
      if (!cut) return;
      for (let k = start + cut - w; k <= start + cut + w; k += w) {
        if (k < 0 || k >= heights.length) continue;
        keep[k] = 1;
        if (worst > 0.053) keep[k - 1] = keep[k + 1] = 1;
      }
      fit(a, cut);
      fit(cut, b);
    }
    // Anchor both sides of a seventeen-sample span so that a flat region
    // never creates a single very long triangle across a shoreline.
    for (let j = 0; j < w - 1; j += 16) {
      keep[start + j] = 1;
      fit(j, Math.min(w - 1, j + 16));
    }
  }
  const vertices: number[] = [],
    faces: number[] = [];
  let previous: number[] = [];
  for (let i = 0; i < zs.length; i++) {
    const row: number[] = [];

    for (let j = 0; j < w; j++) {
      const x = xs[j]!,
        z = zs[i]!,
        n = i * w + j;
      if (!keep[n] && j !== w - 1) continue;
      row.push(vertices.length / 3);
      vertices.push(x, heights[n]!, z);
    }
    if (i > 0) {
      let a = 0,
        b = 0;
      while (a + 1 < previous.length || b + 1 < row.length) {
        const advance =
          b + 1 < row.length &&
          (a + 1 === previous.length ||
            vertices[row[b + 1]! * 3]! <= vertices[previous[a + 1]! * 3]!);
        faces.push(previous[a]!, row[b]!, advance ? row[++b]! : previous[++a]!);
      }
    }
    previous = row;
  }
  return { vertices, faces };
}
