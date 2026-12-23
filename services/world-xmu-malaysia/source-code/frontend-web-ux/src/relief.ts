import { land } from "./landform";
import { stairEdge } from "./survey";

// Keep the shoreline and stairs dense. On a smooth grade a short chord is
// sufficient within 4 mm. Neighbouring rows share a single line of
// vertices, zipped in increasing X order, so there are no cracks or T-joints.
export function relief(small: boolean) {
  function axis(start: number, ranges: [number, number][]) {
    const values: number[] = [];
    let value = start;
    for (const [to, step] of ranges) {
      const count = Math.ceil((to - value) / step);
      for (let i = 0; i < count; i++) values.push(value + ((to - value) * i) / count);
      value = to;
    }
    return [...values, value];
  }
  const xs = axis(-600, [
    [-560, 10],
    [-250, 6],
    [-140, 3],
    [205, small ? 1.32 : 0.97],
    [470, 5],
    [480, 10],
  ]);
  // Preserve the cut under the last seating bay. A triangle reaching past
  // the end wall would draw the side embankment through the steps.
  for (const edge of [-stairEdge, stairEdge]) {
    const i = xs.findIndex((x) => x >= edge);
    if (xs[i] !== edge) xs.splice(i, 0, edge);
  }
  const zs = axis(-660, [
    [-620, 10],
    [-328, 6],
    [-108, small ? 1.45 : 0.94],
    [34, 3.2],
    [93, small ? 0.96 : 0.61],
    [225, 5],
    [240, 5],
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
  // Stitch strips in ascending X (north to south) or ascending Z (east
  // to west). Orient both sets of triangles skyward. The dense campus
  // samples end at the seam and are shared by the adjoining strip.
  function stitch(previous: number[], row: number[], axis: 0 | 2) {
    let a = 0,
      b = 0;
    while (a + 1 < previous.length || b + 1 < row.length) {
      const advance =
        b + 1 < row.length &&
        (a + 1 === previous.length ||
          vertices[row[b + 1]! * 3 + axis]! <= vertices[previous[a + 1]! * 3 + axis]!);
      faces.push(previous[a]!, row[b]!, advance ? row[++b]! : previous[++a]!);
    }
  }
  const rows = zs.map((z, i) => {
    const row: number[] = [];
    for (let j = 0; j < w; j++) {
      const n = i * w + j;
      if (!keep[n] && j !== w - 1) continue;
      row.push(vertices.length / 3);
      vertices.push(xs[j]!, heights[n]!, z);
    }
    return row;
  });
  for (let i = 1; i < rows.length; i++) stitch(rows[i - 1]!, rows[i]!, 0);

  // The regional height field is sampled every 60 m. Use half a cell
  // here without propagating the campus's stair spacing into the suburbs.
  const north = rows[0]!.slice(),
    south = rows.at(-1)!.slice();
  function add(x: number, z: number) {
    const i = vertices.length / 3;
    vertices.push(x, land(x, z), z);
    return i;
  }
  for (const west of [true, false]) {
    let edge = rows.map((row) => (west ? row[0]! : row.at(-1)!));
    const dx = west ? -30 : 30;
    for (let x = vertices[edge[0]! * 3]! + dx; Math.abs(x) <= 1500; x += dx) {
      const strip: number[] = [];
      for (let z = zs[0]!; z <= zs.at(-1)!; z += 30) strip.push(add(x, z));
      if (west) {
        stitch(edge, strip, 2);
        north.unshift(strip[0]!);
        south.unshift(strip.at(-1)!);
      } else {
        stitch(strip, edge, 2);
        north.push(strip[0]!);
        south.push(strip.at(-1)!);
      }
      edge = strip;
    }
  }
  for (const start of [north, south]) {
    const dz = start === north ? -30 : 30;
    let edge = start;
    for (let z = vertices[edge[0]! * 3 + 2]! + dz; Math.abs(z) <= 1500; z += dz) {
      const strip: number[] = [];
      for (let x = -1500; x <= 1500; x += 30) strip.push(add(x, z));
      if (dz < 0) stitch(strip, edge, 0);
      else stitch(edge, strip, 0);
      edge = strip;
    }
  }
  return { vertices, faces };
}
