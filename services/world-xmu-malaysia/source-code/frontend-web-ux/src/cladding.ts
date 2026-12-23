import * as T from "three";
import { Finish } from "./kit";

// Each address belongs to a piece of architecture. Small parts carry one
// material, long runs are subdivided into masonry bays in *local metres*.
// Raw Sculta coordinates span [-.5,+.5] on each axis. No camera coordinates
// enter this layout. Zero is reserved for unobserved surfaces.
export const swatches = {
  original: 0,
  chalk: 0xe8e7eb,
  plaster: 0xcacbd5,
  ash: 0xb2b2bc,
  cement: 0x9696a1,
  slate: 0x777784,
  zinc: 0x585966,
  reveal: 0x343440,
  ebon: 0x211e26,
  glass: 0x334352,
  sky: 0x879aaa,
  pool: 0x69afea,
  tile: 0xcc6145,
  terracotta: 0xb64d35,
  copper: 0xe68164,
  brick: 0x9b432f,
  clinker: 0x823c31,
  mahogany: 0x602b22,
  kaolin: 0xd49984,
  brass: 0x936f55,
  stone: 0xa59790,
  shell: 0xe6bab6,
  patina: 0x57715a,
  bronze: 0x413432,
};

export function layout(root: T.Group) {
  let next = 1,
    signature = 0x811c9dc5;
  const mark = (v: number) => {
    signature = Math.imul(signature ^ (v | 0), 0x01000193) >>> 0;
  };
  let maxCount = 0;
  for (const mesh of root.children) {
    if (!(mesh instanceof T.Mesh)) continue;
    const geo: T.BufferGeometry = mesh.geometry;
    for (let i = 0; i < mesh.name.length; i++) mark(mesh.name.charCodeAt(i));
    if (mesh instanceof T.InstancedMesh) {
      const count = mesh.count;
      const paint = geo.getAttribute("illustration");
      const addresses = new Float32Array(count * 4);
      const values = mesh.instanceMatrix.array;
      const length = (offset: number) =>
        Math.hypot(values[offset]!, values[offset + 1]!, values[offset + 2]!);
      const bays = (meters: number, span: number) =>
        Math.max(1, Math.min(64, Math.round(meters / span)));
      for (let i = 0; i < count; i++) {
        const start = 16 * i;
        // Fingerprint the order, dimensions and placement, including any
        // parts hidden from the survey camera. Ignore sub-millimetre rounding.
        for (let j = 0; j < 15; j++) mark(Math.round(values[start + j]! * 1000));
        if (paint instanceof T.InstancedBufferAttribute && paint.getW(i) === Finish.WindowPier) {
          // A pier has a continuous stone nose. The two returns behind
          // it are shaded, so sample depth separately from the face.
          addresses.set([next, 1, 1, 3], 4 * i);
          next += 3;
          continue;
        }
        const nx = bays(length(start), 1.24),
          ny = bays(length(start + 4), 1.56),
          nz = bays(length(start + 8), 1.24);
        addresses.set([next, nx, ny, nz], 4 * i);
        next += nx * ny * nz;
      }
      geo.setAttribute("bay", new T.InstancedBufferAttribute(addresses, 4));
    } else {
      // Sloping tiled roofs and curved stair risers are separate triangles.
      const positions = geo.getAttribute("position");
      const count = positions.count;
      const addresses = new Float32Array(count * 4);
      if (count % 3 || geo.index) throw Error("Expected independent roof faces");
      for (let i = 0; i < count; i++) {
        mark(Math.round(positions.getX(i) * 1000));
        mark(Math.round(positions.getY(i) * 1000));
        mark(Math.round(positions.getZ(i) * 1000));
        addresses.set([next, 1, 1, 1], 4 * i);
        if (i % 3 === 2) next++;
      }
      geo.setAttribute("bay", new T.BufferAttribute(addresses, 4));
    }
    mark(next);
    maxCount = Math.max(maxCount, geo.getAttribute("bay").count);
  }
  if (next > 0xffffff || !maxCount) throw Error("Invalid cladding layout");
  return { count: next, signature };
}

export const vertexAddress = `
  attribute vec4 bay;
  flat out vec4 vBay;
  varying vec3 vLocal;
`;
export const fragmentAddress = `
  flat in vec4 vBay;
  varying vec3 vLocal;
  int address(){
    ivec3 size=ivec3(vBay.yzw);
    ivec3 cell=clamp(ivec3(floor((vLocal+.5)*vBay.yzw)),ivec3(0),max(ivec3(0),size-1));
    return int(vBay.x)+cell.x+size.x*(cell.y+size.y*cell.z);
  }
`;

export function decode(bytes: ArrayBuffer, expected: { count: number; signature: number }) {
  const data = new DataView(bytes);
  if (
    bytes.byteLength < 12 ||
    bytes.byteLength % 2 !== 0 ||
    data.getUint32(0) !== 0x584d4231 ||
    data.getUint32(4, true) !== expected.count ||
    data.getUint32(8, true) !== expected.signature
  )
    throw Error("Cladding survey does not match the current model");
  const swatch = Object.values(swatches);
  const width = 1024,
    height = Math.ceil(expected.count / width);
  const labels = new Uint8Array(width * height * 4);
  let start = 0;
  for (let p = 12; p < data.byteLength; p += 2) {
    const run = data.getUint16(p, true),
      id = run & 63,
      end = start + (run >> 6) + 1;
    if (id >= swatch.length || end > expected.count) throw Error("Invalid cladding run");
    if (id) {
      const rgb = swatch[id]!;
      for (let j = start; j < end; j++) {
        labels[4 * j] = rgb >> 16;
        labels[4 * j + 1] = rgb >> 8;
        labels[4 * j + 2] = rgb;
        labels[4 * j + 3] = 255;
      }
    }
    start = end;
  }
  if (start !== expected.count || labels[3]) throw Error("Incomplete cladding survey");
  const texture = new T.DataTexture(labels, width, height);
  texture.needsUpdate = true;
  return texture;
}
