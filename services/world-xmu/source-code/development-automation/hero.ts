import {
  heroChannels,
  normalBits,
  predictPosition,
} from "../frontend-web-ux/src/pages/home/hero-transfer";

// Fit the exporter’s rings and normals at build time. Only the inverse
// transform and shared Float32 predictions are needed by the renderer.
const zig = (d: number) => ((d << 1) ^ (d >> 31)) >>> 0;
function encodeNormals(n: Int32Array) {
  const count = n.length / 3;
  const values = new Uint8Array(count * 6);
  const xy = new Uint16Array(values.buffer, 0, 2 * count);
  const input = new Float32Array(n.buffer, n.byteOffset, n.length);
  const p = new Int32Array(3),
    q = new Int32Array(3);
  for (let i = 0, j = 0; i < count; i++, j += 3) {
    for (let a = 0; a < 3; a++) p[a] = Math.round(Math.abs(input[j + a]!) * 10000);
    let ok = false;
    // Recover the original four-decimal components before normalization.
    // Commit only after every vector fits so a different normal precision
    // leaves the whole accessor byte-identical to the source.
    for (let m = 0; m < 27; m++) {
      for (let a = 0; a < 3; a++) q[a] = p[a]! + [0, -1, 1][((m / 3 ** a) | 0) % 3]!;
      const prediction = normalBits(q);
      let corrections = 0,
        signs = 0,
        valid = true;
      for (let a = 0; a < 3; a++) {
        const d = zig((n[j + a]! & 0x7fffffff) - prediction[a]!);
        if (d > 4 || q[a]! < 0) valid = false;
        corrections += d * 5 ** a;
        signs |= (n[j + a]! >>> 31) << a;
      }
      if (!valid) continue;
      const k = q.indexOf(Math.max(q[0]!, q[1]!, q[2]!));
      const r = q[(k + 1) % 3]!,
        s = q[(k + 2) % 3]!,
        e = q[k]! - Math.round(Math.sqrt(1e8 - r * r - s * s));
      if (!Number.isFinite(e) || Math.abs(e) > 1) continue;
      xy[i * 2] = r | (k << 14);
      xy[i * 2 + 1] = s | ((e + 1) << 14);
      values[count * 4 + i] = signs;
      values[count * 5 + i] = corrections;
      ok = true;
      break;
    }
    if (!ok) return false;
  }
  n.fill(0);
  new Uint8Array(n.buffer, n.byteOffset, n.byteLength).set(values);
  return true;
}

// Infer shell boundaries from index ranges and consecutive seam vertices.
function shells(data: Int32Array, indices: Uint16Array) {
  const count = data.length / 3;
  const last = Array.from({ length: count }, (_, i) => i);
  const same = (i: number, j: number) =>
    data[i * 3] === data[j * 3] &&
    data[i * 3 + 1] === data[j * 3 + 1] &&
    data[i * 3 + 2] === data[j * 3 + 2];
  for (let i = 1; i < count; i++) if (same(i, i - 1)) last[i - 1] = i;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]!,
      b = indices[i + 1]!,
      c = indices[i + 2]!,
      low = Math.min(a, b, c);
    last[low] = Math.max(last[low]!, a, b, c);
  }
  const out = [];
  for (let i = 0, stop = 0, begin = 0; i < count; i++) {
    stop = Math.max(stop, last[i]!);
    if (stop !== i) continue;
    const t = indices.findIndex((x) => x >= begin && x <= stop);
    if (t < 0) throw Error("Missing hero shell indices");
    const cap = Math.max(indices[t]!, indices[t + 1]!, indices[t + 2]!);
    const points: number[] = [],
      copies: number[] = [];
    let width = 0;
    for (let j = begin; j <= stop; j++) {
      if (j > begin && same(j - 1, j)) copies[copies.length - 1]!++;
      else {
        points.push(j);
        copies.push(1);
        if (j <= cap) width++;
      }
    }
    // Egret's folded plates have three polygonal rings and one raised
    // centre. Store their points as single-vertex rings so both outfits
    // use the same decoder and repeated plate coordinates compress together.
    if (width >= 3 && points.length === 3 * width + 1) width = 1;
    else if (width < 3 || points.length % width) throw Error("Incompatible ring");
    out.push({ points, copies, width });
    begin = i + 1;
  }
  return out;
}

// Store the exact basis floats. The decoder uses only multiply and add.
function basis(width: number, p: number, cache: Map<number, Float32Array>) {
  const key = width * 1000 + p;
  if (!cache.has(key)) {
    const a = new Float32Array(width * 2);
    for (let i = 0; i < width; i++) {
      const angle = (i * 2 * Math.PI) / width;
      const squash = (x: number) => Math.sign(x) * Math.abs(x) ** (p / 100);
      a[i * 2] = squash(Math.cos(angle));
      a[i * 2 + 1] = squash(Math.sin(angle));
    }
    cache.set(key, a);
  }
  return cache.get(key)!;
}

// Least-squares fit for the centre and both axis vectors of one ring.
function params(width: number, b: Float32Array, x: Float32Array, pts: number[], offset: number) {
  const a = new Float32Array(9);
  if (width === 1) {
    const start = 3 * pts[offset]!;
    a.set(x.subarray(start, start + 3));
    return a;
  }
  let xx = 0,
    yy = 0,
    xy = 0,
    xc = 0,
    yc = 0;
  for (let i = 0; i < width; i++) {
    const u = b[i * 2]!,
      v = b[i * 2 + 1]!;
    xc += u;
    yc += v;
    xx += u * u;
    yy += v * v;
    xy += u * v;
  }
  xc /= width;
  yc /= width;
  xx -= width * xc * xc;
  yy -= width * yc * yc;
  xy -= width * xc * yc;
  for (let t = 0; t < 3; t++) {
    let sum = 0,
      us = 0,
      vs = 0;
    for (let i = 0; i < width; i++) {
      const v = x[3 * pts[offset + i]! + t]!;
      sum += v;
      us += v * b[i * 2]!;
      vs += v * b[i * 2 + 1]!;
    }
    us -= sum * xc;
    vs -= sum * yc;
    const u = (us * yy - vs * xy) / (xx * yy - xy * xy),
      v = (vs * xx - us * xy) / (xx * yy - xy * xy);
    const c = sum / width - xc * u - yc * v;
    a[t] = Math.abs(c) < 1e-10 ? 0 : c;
    a[3 + t] = Math.abs(u) < 1e-10 ? 0 : u;
    a[6 + t] = Math.abs(v) < 1e-10 ? 0 : v;
  }
  return a;
}
function encodePositions(data: Int32Array, indices: Uint16Array, normalFlags: Uint8Array) {
  const positions = new Float32Array(data.buffer, data.byteOffset, data.length);
  const cache = new Map<number, Float32Array>();
  const lookup = new Map<Float32Array, number>();
  const table: number[] = [],
    desc: number[] = [],
    coeff: number[] = [],
    run: number[] = [],
    residual: number[] = [];
  const chunks = shells(data, indices);
  for (const { points, copies, width } of chunks) {
    let choice = basis(width, 100, cache),
      best = Infinity;
    // Fit the section exponent on the widest, middle ring. Precision
    // comes from the residuals, even for irregular sweeps.
    const testOffset = width * Math.floor(points.length / width / 2);
    for (let p = 25; width > 1 && p <= 100; p++) {
      const b = basis(width, p, cache);
      const a = params(width, b, positions, points, testOffset);
      let diff = 0;
      for (let k = 0; k < width; k++)
        for (let t = 0; t < 3; t++)
          diff += Math.abs(predictPosition(a, b, k, t) - data[3 * points[testOffset + k]! + t]!);
      if (diff <= best) {
        best = diff;
        choice = b;
      }
    }
    if (!lookup.has(choice)) {
      lookup.set(choice, lookup.size);
      table.push(width, ...new Uint8Array(choice.buffer));
    }
    if (
      lookup.size > 256 ||
      width > 255 ||
      points.length / width > 255 ||
      copies.some((n) => n > 255)
    )
      throw Error("Hero shell exceeds the transfer limits");
    desc.push(lookup.get(choice)!, points.length / width);
    run.push(...copies);
    for (let offset = 0; offset < points.length; offset += width) {
      const a = params(width, choice, positions, points, offset);
      coeff.push(...new Uint8Array(a.buffer));
      for (let k = 0; k < width; k++)
        for (let t = 0; t < 3; t++) {
          let v = zig(data[3 * points[offset + k]! + t]! - predictPosition(a, choice, k, t));
          while (v >= 128) {
            residual.push((v & 127) | 128);
            v >>>= 7;
          }
          residual.push(v);
        }
    }
  }
  const out = new Uint8Array(data.byteLength);
  const view = new DataView(out.buffer);
  view.setUint16(0, lookup.size, true);
  view.setUint16(2, normalFlags.length, true);
  view.setUint32(4, chunks.length, true);
  view.setUint32(8, table.length, true);
  view.setUint32(12, coeff.length, true);
  view.setUint32(16, run.length, true);
  let i = 20;
  for (const part of [normalFlags, table, desc, coeff, run, residual]) {
    out.set(part, i);
    i += part.length;
  }
  return out;
}
export function packHero(buffer: ArrayBuffer) {
  const { primitives, positions, normals, commit } = heroChannels(buffer);
  const indices: number[] = [];
  let start = 0;
  for (const p of primitives) {
    for (const index of p.indices) indices.push(index + start);
    start += p.positions.length / 3;
    for (let i = p.indices.length - 1; i > 0; i--) p.indices[i] = p.indices[i]! - p.indices[i - 1]!;
  }
  // Group all materials for the usual export. If the exporter used a
  // different precision, mark each primitive whose normals still fit.
  let flags = new Uint8Array(0);
  if (!encodeNormals(normals)) {
    flags = new Uint8Array(primitives.length);
    let offset = 0;
    for (const [i, primitive] of primitives.entries()) {
      const end = offset + primitive.normals.length;
      if (encodeNormals(normals.subarray(offset, end))) flags[i] = 1;
      offset = end;
    }
  }
  const pos = encodePositions(positions, new Uint16Array(indices), flags);
  new Uint8Array(positions.buffer).set(pos);
  return commit();
}
