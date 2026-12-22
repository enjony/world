// Lossless conditioning of the separate Float32 accessors produced by
// split-campus.ts. Run once on each side of the Zstandard stream.
export const gateRadius = 106;
export const simingTransfer = "siming-gate.bin";
export const districtTransfer = "siming-detail.bin";

type Accessor = {
  componentType: number;
  count: number;
  type: string;
  bufferView: number;
  byteOffset?: number;
  sparse?: unknown;
};
type Primitive = { indices?: number; attributes: Record<string, number> };
type Survey = {
  meshes: { primitives: Primitive[] }[];
  nodes: { extensions?: { EXT_mesh_gpu_instancing?: { attributes: Record<string, number> } } }[];
  accessors: Accessor[];
  bufferViews: { byteStride?: number; byteOffset?: number }[];
};

// Blender uses the middle vertex as the origin of the triangle normal.
// Round each operation to Float32 and XOR the predicted bits. This same
// function restores every bit, including smooth shading and signed zero.
function normals(buffer: ArrayBuffer, positions: number, normals: number, count: number) {
  const f = Math.fround;
  const values = new Float32Array(buffer, positions, 3 * count);
  const bits = new Uint32Array(buffer, normals, 3 * count);
  const encoded = new Float32Array(3);
  const words = new Uint32Array(encoded.buffer);
  for (let i = 0; i < values.length; i += 9) {
    const ax = f(values[i + 6]! - values[i + 3]!);
    const ay = f(values[i + 7]! - values[i + 4]!);
    const az = f(values[i + 8]! - values[i + 5]!);
    const bx = f(values[i]! - values[i + 3]!);
    const by = f(values[i + 1]! - values[i + 4]!);
    const bz = f(values[i + 2]! - values[i + 5]!);
    const x = f(f(ay * bz) - f(az * by));
    const y = f(f(az * bx) - f(ax * bz));
    const z = f(f(ax * by) - f(ay * bx));
    const length = f(Math.sqrt(f(f(f(x * x) + f(y * y)) + f(z * z))));
    if (!(length > 0 && Number.isFinite(length))) continue;
    const scale = f(1 / length);
    encoded[0] = x * scale;
    encoded[1] = y * scale;
    encoded[2] = z * scale;
    for (let j = i; j < i + 9; j += 3) {
      bits[j] = bits[j]! ^ words[0]!;
      bits[j + 1] = bits[j + 1]! ^ words[1]!;
      bits[j + 2] = bits[j + 2]! ^ words[2]!;
    }
  }
}

// Keep equal position coordinates together, down to their signed zero.
function axes(buffer: ArrayBuffer, start: number, count: number, encode: boolean) {
  const values = new Uint32Array(buffer, start, count * 3);
  const copy = values.slice();
  let cursor = 0;
  for (let axis = 0; axis < 3; axis++) {
    for (let i = axis; i < values.length; i += 3) {
      if (encode) values[cursor++] = copy[i]!;
      else values[i] = copy[cursor++]!;
    }
  }
}

// Most millimetre differences fit in 16 bits. Separating the three axes'
// low words puts the high words (mostly zero) in a contiguous region.
function translation(buffer: ArrayBuffer, start: number, count: number, encode: boolean) {
  const values = new Float32Array(buffer, start, 3 * count);
  const halves = new Uint16Array(6 * count);
  if (!encode) halves.set(new Uint16Array(buffer, start, 6 * count));
  for (let axis = 0; axis < 3; axis++) {
    let last = 0;
    let cursor = count * axis;
    for (let i = axis; i < values.length; i += 3) {
      if (encode) {
        const n = Math.round(values[i]! * 1000);
        const delta = n - last;
        const q = Object.is(n, -0) ? -1 : (delta << 1) ^ (delta >> 31);
        halves[cursor] = q;
        halves[cursor + count * 3] = q >>> 16;
        last = n;
      } else {
        const q = halves[cursor]! | (halves[cursor + count * 3]! << 16);
        const n = q === -1 ? -0 : last + ((q >>> 1) ^ -(q & 1));
        values[i] = n / 1000;
        last = n;
      }
      cursor++;
    }
  }
  if (encode) new Uint16Array(buffer, start, halves.length).set(halves);
}

function condition(bytes: ArrayBuffer, encode: boolean) {
  const header = new DataView(bytes).getUint32(12, true);
  const glb: Survey = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, header)));
  const offset = (a: Accessor) =>
    28 + header + (glb.bufferViews[a.bufferView]!.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const simple = (a: Accessor) =>
    a.componentType === 5126 &&
    a.type === "VEC3" &&
    !a.sparse &&
    (glb.bufferViews[a.bufferView]!.byteStride ?? 12) === 12;
  const seen = new Set<number>();
  for (const mesh of glb.meshes ?? [])
    for (const primitive of mesh.primitives) {
      const p = primitive.attributes.POSITION;
      const n = primitive.attributes.NORMAL;
      if (
        p == null ||
        n == null ||
        p === n ||
        primitive.indices != null ||
        seen.has(p) ||
        seen.has(n)
      )
        continue;
      const pos = glb.accessors[p]!;
      const norm = glb.accessors[n]!;
      if (pos.count !== norm.count || pos.count % 3 || !simple(pos) || !simple(norm)) continue;
      if (!encode) axes(bytes, offset(pos), pos.count, false);
      normals(bytes, offset(pos), offset(norm), pos.count);
      if (encode) axes(bytes, offset(pos), pos.count, true);
      seen.add(n);
      seen.add(p);
    }
  for (const node of glb.nodes) {
    const id = node.extensions?.EXT_mesh_gpu_instancing?.attributes.TRANSLATION;
    if (id == null || seen.has(id)) continue;
    const accessor = glb.accessors[id]!;
    if (!simple(accessor)) continue;
    seen.add(id);
    translation(bytes, offset(accessor), accessor.count, encode);
  }
  return bytes;
}

export const packSiming = (bytes: ArrayBuffer) => condition(bytes, true);
export const unpackSiming = (bytes: ArrayBuffer) => condition(bytes, false);
