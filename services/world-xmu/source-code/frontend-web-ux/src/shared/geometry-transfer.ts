// Precondition the Blender export for compression. Adjacent indices and positions
// often differ only in a few bits. Subtract their unsigned bit patterns, so
// even float attributes (including negative zero) survive without rounding.

// Keep a single typed array class in each inner loop. JavaScriptCore
// otherwise falls back to generic reads on the multi-million vertex site.
export function delta16(data: Uint16Array, stride: number, encode: boolean) {
  if (encode) {
    for (let i = data.length - 1; i >= stride; i--) data[i] = data[i]! - data[i - stride]!;
  } else {
    for (let i = stride; i < data.length; i++) data[i] = data[i]! + data[i - stride]!;
  }
}
function delta32(data: Uint32Array, stride: number, encode: boolean) {
  if (encode) {
    for (let i = data.length - 1; i >= stride; i--) data[i] = data[i]! - data[i - stride]!;
  } else {
    for (let i = stride; i < data.length; i++) data[i] = data[i]! + data[i - stride]!;
  }
}

export type Attribute = "indices" | "POSITION" | "COLOR_0" | "TEXCOORD_0" | "NORMAL";
type AttributeView = Uint32Array<ArrayBuffer> | Uint16Array<ArrayBuffer>;

// A single accessor can be referenced by multiple primitives. Transform it once.
// Interleaved and sparse data keep their original layout.
export function geometryAttributes(
  bytes: ArrayBuffer,
  visit: (data: AttributeView, stride: number, name: Attribute, component: number) => void,
) {
  const header = new DataView(bytes).getUint32(12, true);
  const glb = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, header)));
  const seen = new Set<number>();
  for (const mesh of glb.meshes) {
    for (const { indices, attributes } of mesh.primitives) {
      for (const name of ["indices", "POSITION", "COLOR_0", "TEXCOORD_0", "NORMAL"] as const) {
        const id = name === "indices" ? indices : attributes[name];
        if (id == null || seen.has(id)) continue;
        seen.add(id);
        const a = glb.accessors[id];
        const view = glb.bufferViews[a.bufferView];
        if (!view || view.byteStride || a.sparse) continue;
        const stride = a.type === "SCALAR" ? 1 : a.type === "VEC2" ? 2 : a.type === "VEC3" ? 3 : 0;
        if (!stride || ![5123, 5125, 5126].includes(a.componentType)) continue;
        const offset = 28 + header + (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
        const View = a.componentType === 5123 ? Uint16Array : Uint32Array;
        visit(new View(bytes, offset, a.count * stride), stride, name, a.componentType);
      }
    }
  }
  return bytes;
}

export function attributeDelta(data: AttributeView, stride: number, encode: boolean) {
  if (data instanceof Uint16Array) delta16(data, stride, encode);
  else delta32(data, stride, encode);
}

function delta(bytes: ArrayBuffer, encode: boolean) {
  return geometryAttributes(bytes, (data, stride, name) => {
    if (name !== "NORMAL") attributeDelta(data, stride, encode);
  });
}

export const packGeometry = (bytes: ArrayBuffer) => delta(bytes, true);
export const unpackGeometry = (bytes: ArrayBuffer) => delta(bytes, false);
