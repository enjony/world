// Siming's exporter stores instanced translations as float32 metres rounded to
// millimetres. Per-axis integer deltas compress better than adjacent floats.
// The build verifies that every byte is restored before publishing the file.
export const gateRadius = 106;
export const simingTransfer = "siming-v2.bin";
export const districtTransfer = "siming-v3.bin";

function translations(bytes: ArrayBuffer, visit: (ints: Int32Array, values: Float32Array) => void) {
  const header = new DataView(bytes).getUint32(12, true);
  const glb = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, header)));
  const seen = new Set<number>();
  for (const node of glb.nodes) {
    const id = node.extensions?.EXT_mesh_gpu_instancing?.attributes.TRANSLATION;
    if (id == null || seen.has(id)) continue;
    seen.add(id);
    const accessor = glb.accessors[id],
      view = glb.bufferViews[accessor.bufferView];
    if (
      accessor.componentType !== 5126 ||
      accessor.type !== "VEC3" ||
      view.byteStride ||
      accessor.sparse
    )
      continue;
    const offset = 28 + header + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    const count = 3 * accessor.count;
    visit(new Int32Array(bytes, offset, count), new Float32Array(bytes, offset, count));
  }
}

export function packSiming(bytes: ArrayBuffer) {
  translations(bytes, (ints, values) => {
    const last = [0, 0, 0];
    for (let i = 0; i < values.length; i++) {
      const n = Math.round(values[i]! * 1000);
      const delta = n - last[i % 3]!;
      // ZigZag maps nearby values to small unsigned integers. Reserve
      // 0xffffffff for the exporter's negative zero, including its sign bit.
      ints[i] = Object.is(n, -0) ? -1 : (delta << 1) ^ (delta >> 31);
      last[i % 3] = n;
    }
  });
  return bytes;
}

export function unpackSiming(bytes: ArrayBuffer) {
  translations(bytes, (ints, values) => {
    const last = [0, 0, 0];
    for (let i = 0; i < ints.length; i++) {
      const q = ints[i]!;
      const n = q === -1 ? -0 : last[i % 3]! + ((q >>> 1) ^ -(q & 1));
      values[i] = n / 1000;
      last[i % 3] = n;
    }
  });
  return bytes;
}
