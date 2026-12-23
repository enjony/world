import silhouettes from "./assets/sepang-silhouettes.bin?url&campus";
// Rebuild the recorded Blender triangles. The stream contains three delta
// arrays, the triangle index deltas, and one palette index per triangle.
import * as T from "three";
import { downloads, type Resource } from "./downloads";
import { expand, type Landmark } from "./sepang-plan";
import avenue from "./assets/sepang-avenue.bin?url&campus";
import bell from "./assets/sepang-bell.bin?url&campus";
import olive from "./assets/sepang-olive.bin?url&campus";
import jasper from "./assets/sepang-jasper.bin?url&campus";
import tangerine from "./assets/sepang-tangerine.bin?url&campus";
import giverny from "./assets/sepang-giverny.bin?url&campus";
import mall from "./assets/sepang-mall.bin?url&campus";
import core from "./assets/sepang-core.bin?url&campus";
import arena from "./assets/sepang-arena.bin?url&campus";
import erl from "./assets/sepang-erl.bin?url&campus";
import { support } from "./landform";

export const editions: Record<string, Resource> = {
  avenue,
  bell,
  olive,
  jasper,
  tangerine,
  giverny,
  mall,
  core,
  arena,
  erl,
};

export async function decodeSite(data: ArrayBuffer, site: number) {
  const bytes = new Uint8Array(await expand(data));
  const header = new DataView(bytes.buffer);
  const n = header.getUint32(4, true),
    triangles = header.getUint32(8, true),
    slots = header.getUint32(12, true);
  let offset = 16 + slots * 4;
  if (
    header.getUint32(0) !== 0x584d3031 ||
    n < 3 ||
    triangles < 1 ||
    slots > 255 ||
    bytes.length !== offset + 12 * n + 13 * triangles
  )
    throw Error("Bad Sepang model header");
  function read(count: number) {
    const output = new Int32Array(count);
    let value = 0;
    for (let i = 0; i < count; i++) {
      value +=
        bytes[offset + i]! |
        (bytes[offset + count + i]! << 8) |
        (bytes[offset + 2 * count + i]! << 16) |
        (bytes[offset + 3 * count + i]! << 24);
      output[i] = value;
    }
    offset += 4 * count;
    return output;
  }
  const x = read(n),
    y = read(n),
    z = read(n),
    indices = read(3 * triangles);
  // Expand only the requested building. One draw, flat normals, byte
  // colours. Keep local positions for precision on the small lettering.
  const count = indices.length;
  const position = new Float32Array(count * 3),
    normal = new Int8Array(count * 3);
  const day = new Uint8Array(count * 3),
    finishes = new Uint8Array(count * 4);
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  for (let i = 0; i < triangles; i++) {
    const key = bytes[offset + i]!;
    if (key >= slots) throw Error("Missing Sepang material");
    const at = 16 + 4 * key;
    for (let j = i * 3; j < i * 3 + 3; j++) {
      const k = indices[j]!;
      if (k < 0 || k >= n) throw Error("Bad Sepang face");
      position[3 * j] = x[k]! * 0.0001;
      position[3 * j + 1] = y[k]! * 0.0001;
      position[3 * j + 2] = z[k]! * 0.0001;
      for (let t = 0; t < 3; t++) day[3 * j + t] = finishes[4 * j + t] = bytes[at + t]!;
      finishes[j * 4 + 3] = bytes[at + 3]!;
    }
    const v = i * 9;
    a.fromArray(position, v);
    b.fromArray(position, v + 3).sub(a);
    c.fromArray(position, v + 6).sub(a);
    b.cross(c);
    if (!b.lengthSq()) throw Error("Collapsed Sepang triangle");
    b.setLength(127);
    for (let j = v; j < v + 9; j += 3) {
      normal[j] = Math.round(b.x);
      normal[j + 1] = Math.round(b.y);
      normal[j + 2] = Math.round(b.z);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new T.BufferAttribute(normal, 3, true));
  geometry.setAttribute("day", new T.BufferAttribute(day, 3, true));
  // The shared material expects a separate, unnormalised finish index in W.
  const colors = new Float32Array(count * 4);
  for (let j = 0; j < colors.length; j++) colors[j] = finishes[j]! / (j % 4 === 3 ? 1 : 255);
  geometry.setAttribute("illustration", new T.BufferAttribute(colors, 4));
  geometry.setAttribute("siteIndex", new T.BufferAttribute(new Uint8Array(count).fill(site), 1));
  geometry.computeBoundingSphere();
  return geometry;
}

export async function loadSite(
  def: Landmark,
  scale: number,
  material: T.Material,
  site: number,
  study?: ArrayBuffer,
) {
  const [code, x, z, xx, xz, yx, yz] = def;
  const geometry = study
    ? await decodeSite(study, site)
    : await downloads.decode(editions[code]!, false, (data) => decodeSite(data, site));
  const mesh = new T.Mesh(geometry, material);
  mesh.name = (study ? "Study · " : "Blender · ") + code;
  mesh.matrixAutoUpdate = false;
  mesh.matrix.set(xx, yx, 0, x, 0, 0, scale, support(x, z), xz, yz, 0, z, 0, 0, 0, 1);
  mesh.matrixWorldNeedsUpdate = true;
  return mesh;
}

export function studies() {
  return downloads.decode(silhouettes, false, async (data) => {
    const table = new Map<string, ArrayBuffer>();
    const input = new DataView(data);
    for (let i = 0; i < data.byteLength; ) {
      const code = new TextDecoder().decode(new Uint8Array(data, i, 12)).replace(/\0+$/, "");
      const size = input.getUint32(i + 12, true);
      i += 16;
      if (!Object.hasOwn(editions, code) || i + size > data.byteLength)
        throw Error("Bad Sepang study record");
      table.set(code, data.slice(i, i + size));
      i += size;
    }
    if (table.size !== 10) throw Error("Missing study mesh");
    return table;
  });
}
