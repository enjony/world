import { strict as assert } from "node:assert";
import { resolve } from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";
import { NodeIO } from "@gltf-transform/core";
import { MeshoptEncoder } from "meshoptimizer/encoder";
import { wings } from "../frontend-web-ux/src/survey";
import { Facet } from "../frontend-web-ux/src/landmark-facet";
import { version, headerBytes, decodeLandmark } from "../frontend-web-ux/src/landmark-format";
import survey from "../../data/survey/landmarks.json";

const root = resolve(import.meta.dir, "../..");
const assets = resolve(root, "source-code/frontend-web-ux/src/assets");
const io = new NodeIO();
const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const bytes = (array: ArrayBufferView) =>
  new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
await MeshoptEncoder.ready;
async function pack(site: (typeof survey)[number]) {
  const id = site.id;
  const input = Bun.file(resolve(root, "dist/landmarks/fine/" + id + ".glb"));
  const doc = await io.readBinary(new Uint8Array(await input.arrayBuffer()));
  let count = 0,
    ne = 0;
  const owners = new Set<string>();
  const groups = doc
    .getRoot()
    .listNodes()
    .flatMap((node) => {
      assert.deepEqual(
        node.getWorldMatrix(),
        identity,
        "Only pre-transformed scenery may be compiled",
      );
      const owner = node.getExtras().wing;
      assert(typeof owner === "string" && site.wings.includes(owner));
      owners.add(owner);
      const wing = wings.findIndex((w) => w.id === owner) + 1;
      assert(wing > 0 && wing < 256);
      return node
        .getMesh()!
        .listPrimitives()
        .map((p) => {
          const m = p.getMaterial()!;
          const rgba = m.getBaseColorFactor();
          assert(rgba[3] === 1 && p.getMode() === 4 && m.getAlphaMode() === "OPAQUE");
          const color = rgba.slice(0, 3).map((c) => Math.round(Math.sqrt(c) * 255));
          const finish =
            m.getRoughnessFactor() < 0.35 && m.getMetallicFactor() < 0.12
              ? Facet.Window
              : m.getMetallicFactor() > 0.11
                ? Facet.Metal
                : /tile|clinker|terracotta tiles|fired clay|roll|weathered clay/i.test(m.getName())
                  ? Facet.Tile
                  : Facet.Masonry;
          const pos = p.getAttribute("POSITION")!.getArray() as Float32Array;
          const norm = p.getAttribute("NORMAL")!.getArray() as Float32Array;
          const index = p.getIndices()!.getArray() as Uint16Array | Uint32Array;
          assert.equal(pos.length, norm.length);
          count += pos.length / 3;
          ne += index.length;
          return { pos, norm, index, wing, color, finish };
        });
    });
  assert.deepEqual(owners, new Set(site.wings));
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (const { pos } of groups)
    for (let i = 0; i < pos.length; i++) {
      const j = i % 3;
      lo[j] = Math.min(lo[j]!, pos[i]!);
      hi[j] = Math.max(hi[j]!, pos[i]!);
    }
  const origin = lo.map((v, j) => Math.fround((v + hi[j]!) * 0.5));
  const step = Math.fround(Math.max(...hi.map((v, j) => (v - origin[j]!) / 32760)));
  const indices = new Uint32Array(ne);
  let vbase = 0,
    k = 0;
  for (const { pos, index } of groups) {
    for (let t = 0; t < index.length; t++) indices[k++] = vbase + index[t]!;
    vbase += pos.length / 3;
  }
  const [order, num] = MeshoptEncoder.reorderMesh(indices, true, true);
  assert.equal(num, count);
  const positions = new Int16Array(num * 4),
    normals = new Int8Array(num * 4),
    colors = new Uint8Array(num * 4);
  let vertex = 0;
  for (const { pos, norm, wing, color, finish } of groups) {
    for (let j = 0; j < pos.length; j += 3) {
      const offset = 4 * order[vertex++]!;
      for (let a = 0; a < 3; a++) {
        const value = Math.round((pos[j + a]! - origin[a]!) / step);
        assert(
          Math.abs(value) <= 32767 &&
            Math.abs(value * step + origin[a]! - pos[j + a]!) <= step * 0.501,
        );
        positions[offset + a] = value;
        normals[offset + a] = Math.round(127 * norm[j + a]!);
        colors[offset + a] = color[a]!;
      }
      normals[offset + 3] = finish;
      colors[offset + 3] = wing;
    }
  }
  const streams = [
    MeshoptEncoder.encodeVertexBuffer(bytes(positions), num, 8),
    MeshoptEncoder.encodeVertexBuffer(bytes(normals), num, 4),
    MeshoptEncoder.encodeVertexBuffer(colors, num, 4),
    MeshoptEncoder.encodeIndexBuffer(bytes(indices), ne, 4),
  ];
  const header = new Uint32Array(headerBytes / 4);
  header.set([version, num, ne, ...streams.map((v) => v.length)]);
  new Float32Array(header.buffer, 28).set([...origin, step]);
  const encoded = Buffer.concat([bytes(header), ...streams]);
  const gzip = gzipSync(encoded, { level: 9 });
  const parsed = await decodeLandmark(Uint8Array.from(gunzipSync(gzip)).buffer);
  for (const [src, dst] of [
    [positions, parsed.positions],
    [normals, parsed.normals],
    [colors, parsed.colors],
  ] as const)
    assert(Buffer.from(src.buffer).equals(Buffer.from(dst.buffer)));
  // Triangle compression may cyclically rotate a triangle. Winding must remain intact.
  for (let j = 0; j < ne; j += 3) {
    const a = indices[j],
      b = indices[j + 1],
      c = indices[j + 2],
      x = parsed.index[j],
      y = parsed.index[j + 1],
      z = parsed.index[j + 2];
    assert(
      (a === x && b === y && c === z) ||
        (a === y && b === z && c === x) ||
        (a === z && b === x && c === y),
    );
  }
  await Bun.write(resolve(assets, "landmark-" + id + ".bin"), gzip);
  return {
    id,
    vertices: num,
    triangles: ne / 3,
    source: input.size,
    meshopt: encoded.length,
    packed: gzip.length,
    chunks: Math.ceil(gzip.length / 96000),
    errorMM: Math.round(step * 866 * 100) / 100,
  };
}
const results = [];
for (const site of survey) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(site.id)) continue;
  results.push(await pack(site));
}
console.table(results);
