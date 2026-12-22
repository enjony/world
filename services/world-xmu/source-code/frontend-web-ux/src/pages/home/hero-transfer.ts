// The hero exporter builds rings of vertices and duplicates seam vertices.
// Predict each ring from its centre and two axes. Transmit the basis floats
// themselves so decoding does not depend on platform trig or pow rounding.
// All corrections are differences of Float32 *bits*, including signed zero.
// The GLB layout, weights, joints, rig, animation and materials stay intact.
type Primitive = {
  positions: Int32Array;
  normals: Int32Array;
  indices: Uint16Array;
};

export function heroChannels(buffer: ArrayBuffer) {
  const header = new DataView(buffer).getUint32(12, true);
  const glb = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, header)));
  const primitives: Primitive[] = [];
  let size = 0;
  function view(id: number, type: string, componentType: number) {
    const a = glb.accessors[id];
    const v = glb.bufferViews[a.bufferView];
    if (a.type !== type || a.componentType !== componentType || v.byteStride || a.sparse)
      throw Error("Unexpected hero format");
    const start = 28 + header + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return { start, count: a.count as number };
  }
  for (const mesh of glb.meshes) {
    for (const primitive of mesh.primitives) {
      const p = view(primitive.attributes.POSITION, "VEC3", 5126);
      const n = view(primitive.attributes.NORMAL, "VEC3", 5126);
      const t = view(primitive.indices, "SCALAR", 5123);
      if (p.count !== n.count || t.count % 3) throw Error("Unexpected hero layout");
      primitives.push({
        positions: new Int32Array(buffer, p.start, 3 * p.count),
        normals: new Int32Array(buffer, n.start, 3 * n.count),
        indices: new Uint16Array(buffer, t.start, t.count),
      });
      size += p.count * 3;
    }
  }
  if (!size || size > 65535 * 3) throw Error("Unexpected hero vertex count");
  // Group all materials of either outfit into one stream per attribute.
  const positions = new Int32Array(size);
  const normals = new Int32Array(size);
  let offset = 0;
  for (const p of primitives) {
    positions.set(p.positions, offset);
    normals.set(p.normals, offset);
    offset += p.positions.length;
  }
  function commit() {
    let start = 0;
    for (const p of primitives) {
      const end = start + p.positions.length;
      p.positions.set(positions.subarray(start, end));
      p.normals.set(normals.subarray(start, end));
      start = end;
    }
    return buffer;
  }
  return { primitives, positions, normals, commit };
}

const floats = new Float32Array(3);
const bits = new Int32Array(floats.buffer);
const f = Math.fround;
const unzig = (z: number) => (z >>> 1) ^ -(z & 1);

export function normalBits(q: Int32Array) {
  const x = f(q[0]! / 10000),
    y = f(q[1]! / 10000),
    z = f(q[2]! / 10000);
  // Blender normalized before rotating Z-up into glTF's Y-up axes.
  const length = f(Math.sqrt(f(f(f(x * x) + f(z * z)) + f(y * y)))) || 1;
  floats[0] = x / length;
  floats[1] = y / length;
  floats[2] = z / length;
  return bits;
}

// Each normal has two 14-bit magnitudes, an omitted axis and its small
// correction. Keep signs and the three base-5 bit corrections separate
// so left and right sides compress against each other.
function decodeNormals(data: Int32Array) {
  const count = data.length / 3;
  const src = new Uint8Array(data.buffer, data.byteOffset, 6 * count).slice();
  const xy = new Uint16Array(src.buffer, 0, count * 2);
  const q = new Int32Array(3);
  for (let i = 0, j = 0; i < count; i++, j += 3) {
    const a = xy[i * 2]!,
      b = xy[i * 2 + 1]!,
      r = a & 16383,
      s = b & 16383,
      k = a >>> 14;
    q[k] = Math.round(Math.sqrt(1e8 - r * r - s * s)) + (b >>> 14) - 1;
    q[(k + 1) % 3] = r;
    q[(k + 2) % 3] = s;
    const prediction = normalBits(q);
    const signs = src[count * 4 + i]!;
    let corrections = src[count * 5 + i]!;
    for (let t = 0; t < 3; t++) {
      data[j + t] = (prediction[t]! + unzig(corrections % 5)) | ((signs >> t) << 31);
      corrections = (corrections / 5) | 0;
    }
  }
}

export function predictPosition(coeff: Float32Array, basis: Float32Array, i: number, axis: number) {
  floats[0] =
    coeff[axis]! + coeff[axis + 3]! * basis[2 * i]! + coeff[axis + 6]! * basis[2 * i + 1]!;
  return bits[0]!;
}

// The 20-byte header precedes an optional normal encoding flag per primitive,
// basis tables, shell descriptors, nine coefficients per ring, copy counts
// per point and signed variable-length residuals. A one-point ring stores
// its position as the centre, with both axis vectors set to zero.
function decodePositions(data: Int32Array) {
  const src = new Uint8Array(data.buffer).slice();
  const view = new DataView(src.buffer);
  const n = view.getUint16(0, true),
    flags = view.getUint16(2, true),
    count = view.getUint32(4, true);
  let i = 20 + flags,
    c = i + view.getUint32(8, true) + count * 2,
    r = c + view.getUint32(12, true),
    d = r + view.getUint32(16, true);
  if (!n || n > 256 || count > data.length / 3 || d > src.length)
    throw Error("Invalid hero sections");
  const table: Float32Array[] = [];
  for (let k = 0; k < n; k++) {
    const width = src[i++]!;
    const basis = new Float32Array(width * 2);
    for (let a = 0; a < 2 * width; a++, i += 4) basis[a] = view.getFloat32(i, true);
    table.push(basis);
  }
  const coeff = new Float32Array(9);
  let j = 0;
  for (let s = 0; s < count; s++) {
    const basis = table[src[i++]!]!,
      rings = src[i++]!;
    for (let row = 0; row < rings; row++) {
      for (let k = 0; k < 9; k++, c += 4) coeff[k] = view.getFloat32(c, true);
      for (let k = 0; k < basis.length / 2; k++) {
        const copies = src[r++]!;
        for (let t = 0; t < 3; t++) {
          let v = 0,
            shift = 0,
            byte;
          do {
            byte = src[d++]!;
            v |= (byte & 127) << shift;
            shift += 7;
          } while (byte >= 128);
          data[j + t] = predictPosition(coeff, basis, k, t) + unzig(v);
        }
        j += 3;
        for (let repeat = 1; repeat < copies; repeat++) {
          data[j] = data[j - 3]!;
          data[j + 1] = data[j - 2]!;
          data[j + 2] = data[j - 1]!;
          j += 3;
        }
      }
    }
  }
  if (j !== data.length || d > src.length) throw Error("Unexpected hero vertex count");
  return src.subarray(20, 20 + flags);
}

export function unpackHero(buffer: ArrayBuffer) {
  const { primitives, positions, normals, commit } = heroChannels(buffer);
  const flags = decodePositions(positions);
  if (!flags.length) decodeNormals(normals);
  else {
    if (flags.length !== primitives.length) throw Error("Invalid hero normal flags");
    let start = 0;
    for (const [i, primitive] of primitives.entries()) {
      const end = start + primitive.normals.length;
      if (flags[i]) decodeNormals(normals.subarray(start, end));
      start = end;
    }
  }
  for (const { indices } of primitives)
    for (let i = 1; i < indices.length; i++) indices[i] = indices[i]! + indices[i - 1]!;
  return commit();
}
