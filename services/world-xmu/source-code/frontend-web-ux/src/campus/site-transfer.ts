import { attributeDelta, delta16, geometryAttributes } from "../shared/geometry-transfer";

// The site exporter normalized four-decimal vectors. Store the integers
// together, followed by the small signed corrections to the predicted
// Float32 bit patterns. The corrections preserve full precision.
// Bit 30 is clear in any unit vector component (|x| <= 1). Keep the first
// vector intact except for that bit, which signals a packed accessor.
export function unitNormals(bits: Uint32Array, encode: boolean) {
  if (bits.length <= 3) return;
  const flag = 0x40000000;
  if (encode && bits[0]! & flag) throw Error("Expected a unit normal");
  if (!encode && !(bits[0]! & flag)) return;
  const count = bits.length - 3;
  const floats = new Float32Array(bits.buffer, bits.byteOffset + 12, count);
  const words = new Int16Array(bits.buffer, bits.byteOffset + 12, count * 2);
  const codes = encode ? new Int16Array(count * 2) : words.slice();
  const prediction = new Float32Array(1);
  const raw = new Int32Array(prediction.buffer);
  const f = Math.fround;
  for (let i = 0; i < count; i += 3) {
    if (encode) {
      for (let j = i; j < i + 3; j++) codes[j] = Math.round(floats[j]! * 10000);
    }
    const x = f(codes[i]! / 10000),
      y = f(codes[i + 1]! / 10000),
      z = f(codes[i + 2]! / 10000);
    const length = f(Math.sqrt(f(x * x + y * y + z * z))) || 1;
    for (let j = i; j < i + 3; j++) {
      prediction[0] = f(codes[j]! / 10000) / length;
      if (encode) {
        const difference = (bits[j + 3]! | 0) - raw[0]!;
        codes[count + j] = difference;
        // Keep the original accessor on overflow, including negative zero.
        if (codes[count + j] !== difference) return;
      } else bits[j + 3] = raw[0]! + codes[count + j]!;
    }
  }
  if (encode) words.set(codes);
  bits[0] = bits[0]! ^ flag;
}

// Signed differences concentrate around zero. Zigzag keeps both small negative
// and small positive integers in the low bytes of their word.
const zigzag = (n: number) => (n << 1) ^ (n >> 31);
const unzigzag = (n: number) => (n >>> 1) ^ -(n & 1);

// Group the corresponding bytes of consecutive vectors for Zstandard. Scratch
// storage is local to one decode and never larger than the largest accessor.
function bytePlanes() {
  let scratch = new Uint8Array(0);
  function copy(bytes: Uint8Array) {
    if (bytes.length > scratch.length) scratch = new Uint8Array(bytes.length);
    scratch.set(bytes);
    return scratch;
  }
  // Decode one component at a time. Accumulate its deltas while combining
  // the little-endian byte planes, saving an extra pass over the vertices.
  function restore(data: Uint32Array | Uint16Array, stride: number) {
    const input = copy(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    const count = data.length / stride;
    for (let c = 0; c < stride; c++) {
      let value = 0;
      if (data instanceof Uint16Array) {
        for (let i = c, j = c * count * 2; i < data.length; i += stride, j++) {
          value = (value + (input[j]! | (input[j + count]! << 8))) | 0;
          data[i] = value;
        }
      } else {
        for (let i = c, j = c * count * 4; i < data.length; i += stride, j++) {
          const delta =
            input[j]! |
            (input[j + count]! << 8) |
            (input[j + count * 2]! << 16) |
            (input[j + count * 3]! << 24);
          value = (value + delta) | 0;
          data[i] = value;
        }
      }
    }
  }
  function shuffle(bytes: Uint8Array, width: number, encode: boolean) {
    copy(bytes);
    let offset = 0;
    for (let channel = 0; channel < width; channel++) {
      if (encode) {
        for (let i = channel; i < bytes.length; i += width) bytes[offset++] = scratch[i]!;
      } else {
        for (let i = channel; i < bytes.length; i += width) bytes[i] = scratch[offset++]!;
      }
    }
  }
  return { restore, shuffle };
}

// The low bit of the zigzag code preserves the sign of the vertical component.
// Only the integer XYZ codes are rearranged. Keep the marker and the exact
// Float32 corrections intact, including the fallback to an uncoded accessor.
function normalPlanes(data: Uint32Array, encode: boolean, planes: ReturnType<typeof bytePlanes>) {
  if (data.byteLength < 1024 || !(data[0]! & 0x40000000)) return;
  const count = data.length - 3;
  const codes = new Int16Array(data.buffer, data.byteOffset + 12, count);
  const words = new Uint16Array(codes.buffer, codes.byteOffset, count);
  const bytes = new Uint8Array(codes.buffer, codes.byteOffset, codes.byteLength);
  // On short runs, preserving adjacent triples compresses better than
  // separating their byte planes. The threshold is shared by both directions.
  const large = data.byteLength >= 256 * 1024;
  if (!encode && large) {
    planes.shuffle(bytes, 6, false);
    for (let i = 0; i < count; i++) codes[i] = unzigzag(words[i]!);
    delta16(words, 3, false);
  }
  for (let i = 1; i < count; i += 3) {
    const x = codes[i - 1]!,
      y = codes[i]!,
      z = codes[i + 1]!;
    const estimate = 2 * Math.round(Math.sqrt(Math.max(0, 10000 ** 2 - x * x - z * z)));
    codes[i] = encode ? zigzag(y) - estimate : unzigzag((y + estimate) & 65535);
  }
  if (encode && large) {
    delta16(words, 3, true);
    for (let i = 0; i < count; i++) words[i] = zigzag(codes[i]!);
    planes.shuffle(bytes, 6, true);
  }
}

// Vertex brightness changes tend to move all three channels together.
// Store red and green changes relative to the blue change, modulo 2^32.
function colorDeltas(data: Uint32Array, encode: boolean) {
  for (let i = 0; i < data.length; i += 3) {
    const blue = encode ? data[i + 2]! : unzigzag(data[i + 2]!);
    data[i + 2] = encode ? zigzag(blue) : blue;
    for (let j = i; j < i + 2; j++)
      data[j] = encode ? zigzag(data[j]! - blue) : unzigzag(data[j]!) + blue;
  }
}

function transfer(bytes: ArrayBuffer, encode: boolean) {
  const planes = bytePlanes();
  return geometryAttributes(bytes, (data, stride, name, component) => {
    if (name === "NORMAL") {
      if (component === 5126 && stride === 3 && data instanceof Uint32Array) {
        if (!encode) normalPlanes(data, false, planes);
        unitNormals(data, encode);
        if (encode) normalPlanes(data, true, planes);
      }
      return;
    }
    if (encode) attributeDelta(data, stride, true);
    if (data.byteLength >= 1024) {
      if (name === "COLOR_0" && stride === 3 && component === 5126 && data instanceof Uint32Array) {
        const block = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        if (!encode) planes.shuffle(block, 4, false);
        colorDeltas(data, encode);
        if (encode) planes.shuffle(block, 4, true);
      } else if (encode) {
        const block = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        planes.shuffle(block, stride * data.BYTES_PER_ELEMENT, true);
      } else return planes.restore(data, stride);
    }
    if (!encode) attributeDelta(data, stride, false);
  });
}

export const packSite = (bytes: ArrayBuffer) => transfer(bytes, true);
export const unpackSite = (bytes: ArrayBuffer) => transfer(bytes, false);
