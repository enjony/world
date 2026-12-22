// Internal transfer only. packHero and unpackHero preserve every byte of the
// GLB, including signed zero, hard edges, bone weights, and animation samples.
export const heroTransfer = "hero-v2.bin";
// v2 and v3 are distinct character meshes using the same lossless codec.
export const egretTransfer = "hero-v3.bin";

type Geometry = (p: Uint32Array, n: Uint32Array) => void;

function transform(bytes: ArrayBuffer, geometry: Geometry, indices: (a: Uint16Array) => void) {
  const header = new DataView(bytes).getUint32(12, true);
  const glb = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, header)));
  const seen = new Set<number>();
  function contiguous(id: number, type: string, component: number) {
    const a = glb.accessors[id];
    if (!a || a.sparse || a.type !== type || a.componentType !== component) return;
    const v = glb.bufferViews[a.bufferView];
    if (!v || v.byteStride || seen.has(a.bufferView)) return;
    seen.add(a.bufferView);
    return {
      start: 28 + header + (v.byteOffset ?? 0) + (a.byteOffset ?? 0),
      count: a.count,
    };
  }
  for (const mesh of glb.meshes)
    for (const part of mesh.primitives) {
      const i = contiguous(part.indices, "SCALAR", 5123);
      if (i) indices(new Uint16Array(bytes, i.start, i.count));
      const p = contiguous(part.attributes.POSITION, "VEC3", 5126);
      const n = contiguous(part.attributes.NORMAL, "VEC3", 5126);
      if (p && n && p.count === n.count && p.count)
        geometry(
          new Uint32Array(bytes, p.start, 3 * p.count),
          new Uint32Array(bytes, n.start, 3 * p.count),
        );
    }
  return bytes;
}

// A NaN cannot occur in a valid source NORMAL. Leave unsupported primitives
// in their original layout, with no marker. The last word is padding in v2.
const marker = 0x7fc04402;
function predict(out: Float32Array, x: number, y: number, z: number) {
  const f = Math.fround;
  x = f(x / 10000);
  y = f(y / 10000);
  z = f(z / 10000);
  const length = f(Math.sqrt(f(f(f(x * x) + f(y * y)) + f(z * z))));
  out[0] = x / length;
  out[1] = y / length;
  out[2] = z / length;
}

function pack(p: Uint32Array, n: Uint32Array) {
  const count = n.length / 3;
  const src = new Float32Array(n.buffer, n.byteOffset, n.length);
  const raw = new Uint8Array(n.byteLength),
    pair = new Uint16Array(raw.buffer);
  const tmp = new Float32Array(3),
    bits = new Uint32Array(tmp.buffer);
  const positions = new Uint32Array(p.length);
  // Blender exports normalized four-decimal normals. Choose the closest
  // pre-normalization lattice point and encode the remaining float bits.
  for (let i = 0; i < count; i++) {
    const j = 3 * i;
    const xyz = [0, 1, 2].map((k) => Math.round(Math.abs(src[j + k]!) * 10000));
    let best = Infinity;
    for (let t = 0; t < 7 && best; t++) {
      const values = xyz.slice();
      if (t) {
        const k = (t - 1) >> 1;
        values[k] = values[k]! + (t & 1 ? 1 : -1);
      }
      const axis = values.indexOf(Math.max(...values));
      const u = values[(axis + 1) % 3]!,
        v = values[(axis + 2) % 3]!;
      if (u < 0 || v < 0 || u * u + v * v > 100000000) continue;
      const correction = values[axis]! - Math.round(Math.sqrt(100000000 - u * u - v * v));
      if (Math.abs(correction) > 1) continue;
      predict(tmp, values[0]!, values[1]!, values[2]!);
      let error = 0,
        code = 0;
      for (let k = 0; k < 3; k++) {
        const diff = (n[j + k]! & 0x7fffffff) - bits[k]!;
        if (Math.abs(diff) > 2) {
          error = Infinity;
          break;
        }
        code = 5 * code + diff + 2;
        error += Math.abs(diff);
      }
      if (error >= best) continue;
      pair[2 * i] = u | (axis << 14);
      pair[2 * i + 1] = v | ((correction + 1) << 14);
      raw[4 * count + i] = code;
      best = error;
    }
    if (!Number.isFinite(best)) return;
    for (let k = 0; k < 3; k++) {
      positions[k * count + i] = p[j + k]! & 0x7fffffff;
      raw[5 * count + i] = raw[5 * count + i]! | ((p[j + k]! >>> 31) << k);
      raw[6 * count + i] = raw[6 * count + i]! | ((n[j + k]! >>> 31) << k);
    }
  }
  p.set(positions);
  n.set(new Uint32Array(raw.buffer));
  n[n.length - 1] = marker;
}

function unpack(p: Uint32Array, n: Uint32Array) {
  if (n[n.length - 1] !== marker) return;
  const count = n.length / 3;
  const positions = p.slice();
  const raw = new Uint8Array(n.buffer, n.byteOffset, count * 7).slice();
  const pair = new Uint16Array(raw.buffer, 0, count * 2);
  const tmp = new Float32Array(3),
    bits = new Uint32Array(tmp.buffer);
  for (let i = 0; i < count; i++) {
    const a = pair[2 * i]!,
      b = pair[2 * i + 1]!;
    const axis = a >>> 14,
      u = a & 16383,
      v = b & 16383;
    const w = Math.round(Math.sqrt(100000000 - u * u - v * v)) + (b >>> 14) - 1;
    predict(
      tmp,
      axis === 0 ? w : axis === 1 ? v : u,
      axis === 0 ? u : axis === 1 ? w : v,
      axis === 0 ? v : axis === 1 ? u : w,
    );
    let code = raw[4 * count + i]!;
    const ps = raw[5 * count + i]!,
      ns = raw[6 * count + i]!;
    for (let k = 2; k >= 0; k--) {
      p[3 * i + k] = positions[k * count + i]! | ((ps >> k) << 31);
      n[3 * i + k] = (bits[k]! + (code % 5) - 2) | ((ns >> k) << 31);
      code = Math.floor(code / 5);
    }
  }
}

export function packHero(bytes: ArrayBuffer) {
  return transform(bytes, pack, (values) => {
    for (let i = values.length - 1; i >= 1; i--) values[i] = values[i]! - values[i - 1]!;
  });
}
export function unpackHero(bytes: ArrayBuffer) {
  return transform(bytes, unpack, (values) => {
    for (let i = 1; i < values.length; i++) values[i] = values[i]! + values[i - 1]!;
  });
}
