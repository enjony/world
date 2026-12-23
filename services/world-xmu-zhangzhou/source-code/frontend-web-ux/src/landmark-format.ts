// Reference GLBs stay in Blender's native precision. A campus building is a
// single indexed draw, with per-vertex colours, wing IDs and surface classes.
import { MeshoptDecoder } from "meshoptimizer/decoder";

export const headerBytes = 44;
export const version = 0x314d5a58; // XZM1, little-endian
export async function decodeLandmark(buffer: ArrayBuffer) {
  if (buffer.byteLength < headerBytes) throw Error("Truncated landmark");
  const h = new Uint32Array(buffer, 0, headerBytes / 4);
  const [tag, vertices, elements, p, n, c, i] = Array.from(h) as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  if (
    tag !== version ||
    vertices < 3 ||
    vertices > 1_000_000 ||
    !elements ||
    elements % 3 ||
    elements > 2_000_000 ||
    Math.min(p, n, c, i) < 1 ||
    headerBytes + p + n + c + i !== buffer.byteLength
  )
    throw Error("Invalid landmark");
  const [x, y, z, step] = new Float32Array(buffer, 28, 4);
  if (!Number.isFinite(x! + y! + z!) || !(step! > 0.0001 && step! < 0.01))
    throw Error("Invalid landmark bounds");
  let offset = headerBytes;
  const bytes = (size: number) => new Uint8Array(buffer, (offset += size) - size, size);
  const positions = new Int16Array(vertices * 4);
  const normals = new Int8Array(vertices * 4);
  const colors = new Uint8Array(vertices * 4);
  const index = vertices > 65535 ? new Uint32Array(elements) : new Uint16Array(elements);
  await MeshoptDecoder.ready;
  MeshoptDecoder.decodeVertexBuffer(new Uint8Array(positions.buffer), vertices, 8, bytes(p));
  MeshoptDecoder.decodeVertexBuffer(new Uint8Array(normals.buffer), vertices, 4, bytes(n));
  MeshoptDecoder.decodeVertexBuffer(colors, vertices, 4, bytes(c));
  MeshoptDecoder.decodeIndexBuffer(
    new Uint8Array(index.buffer),
    elements,
    index.BYTES_PER_ELEMENT,
    bytes(i),
  );
  return { positions, normals, colors, index, x: x!, y: y!, z: z!, step: step! };
}

export async function expandLandmark(source: ArrayBuffer) {
  const input = new Blob([source]).stream().pipeThrough(new DecompressionStream("gzip"));
  return decodeLandmark(await new Response(input).arrayBuffer());
}
