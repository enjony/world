import { backgroundLoader } from "../shared/background-model";

// The full site contains a single embedded buffer. Parsing the GLB normally
// copies it once, then copies nearly all of it again for the vertex views.
// Have the dense accessors refer to one shared view of the decoded file.
export function parseSite(bytes: ArrayBuffer, nextFrame: () => Promise<unknown>) {
  const loader = backgroundLoader(nextFrame);
  const header = new DataView(bytes);
  const length = header.getUint32(12, true);
  const start = 28 + length;
  if (
    header.getUint32(0, true) !== 0x46546c67 ||
    start > bytes.byteLength ||
    header.getUint32(start - 4, true) !== 0x004e4942 ||
    start + header.getUint32(start - 8, true) !== bytes.byteLength
  )
    return loader.parseAsync(bytes, "/assets/");

  const json = new TextDecoder().decode(new Uint8Array(bytes, 20, length));
  // Meshopt requests the binary chunk directly, before loadBufferView.
  if (json.includes("meshopt_compression")) return loader.parseAsync(bytes, "/assets/");
  loader.register(({ json: { bufferViews, accessors } }) => {
    // A separate view keeps textures, sparse data and interleaved geometry
    // on their original offsets. Only the parser's private JSON changes.
    const shared = bufferViews.length;
    bufferViews.push({ buffer: 0, byteLength: bytes.byteLength });
    for (const accessor of accessors) {
      const view = bufferViews[accessor.bufferView];
      if (!view || view.buffer !== 0 || view.byteStride || view.extensions || accessor.sparse)
        continue;
      accessor.byteOffset = start + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
      accessor.bufferView = shared;
    }
    return {
      name: "campus-terrain",
      loadBufferView(id) {
        if (id === shared) return Promise.resolve(bytes);
        // Embedded images still need just their own slice.
        const view = bufferViews[id];
        if (view.buffer !== 0) return null;
        const offset = start + (view.byteOffset ?? 0);
        return Promise.resolve(bytes.slice(offset, offset + view.byteLength));
      },
    };
  });
  return loader.parseAsync(json, "/assets/");
}
