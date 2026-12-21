// GLB triangle indices tend to reference the same few neighbouring
// vertices. Store their 16-bit differences in place for Brotli and gzip.
// The inverse restores the original byte stream, including skinning and poses.
export const heroTransfer = "hero-v1.bin";
function indices(bytes: ArrayBuffer, visit: (values: Uint16Array) => void) {
  const header = new DataView(bytes).getUint32(12, true);
  const glb = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, header)));
  const seen = new Set<number>();
  for (const mesh of glb.meshes)
    for (const { indices: id } of mesh.primitives) {
      if (id == null || seen.has(id)) continue;
      seen.add(id);
      const accessor = glb.accessors[id];
      if (accessor.componentType !== 5123 || accessor.type !== "SCALAR" || accessor.sparse)
        continue;
      const view = glb.bufferViews[accessor.bufferView];
      if (view.byteStride) continue;
      const start = 28 + header + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
      visit(new Uint16Array(bytes, start, accessor.count));
    }
  return bytes;
}
export function packHero(bytes: ArrayBuffer) {
  return indices(bytes, (values) => {
    for (let i = values.length - 1; i >= 1; i--) values[i] = values[i]! - values[i - 1]!;
  });
}
export function unpackHero(bytes: ArrayBuffer) {
  return indices(bytes, (values) => {
    for (let i = 1; i < values.length; i++) values[i] = values[i]! + values[i - 1]!;
  });
}
