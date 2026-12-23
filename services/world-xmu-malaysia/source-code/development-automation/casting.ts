// One-off import of the repository's existing bronze casting. The granite
// pedestal and the inscription are site-specific and must not be transferred.
import { Document, NodeIO } from "@gltf-transform/core";
import { MeshoptSimplifier as simplify } from "meshoptimizer";
import { resolve } from "node:path";
const file = Bun.argv[2];
if (!file) throw new Error("Provide the source chen-jiageng.glb path");
const io = new NodeIO(),
  source = await io.read(file);
await simplify.ready;
const doc = new Document(),
  buf = doc.createBuffer(),
  mesh = doc.createMesh("Founder's bronze");
for (const prim of source.getRoot().listMeshes()[0]!.listPrimitives()) {
  const name = prim.getMaterial()!.getName();
  if (!["Cast", "Burnish", "Vein", "Recess"].includes(name)) continue;
  const pos = prim.getAttribute("POSITION")!.getArray() as Float32Array;
  const indices = new Uint32Array(prim.getIndices()!.getArray()!);
  const normal = prim.getAttribute("NORMAL")!.getArray() as Float32Array;
  const [ids, error] = simplify.simplify(
    indices,
    pos,
    3,
    Math.floor(indices.length * 0.055) * 3,
    0.003,
    ["Permissive"],
  );
  const [remap, n] = simplify.compactMesh(ids);
  function attribute(data: Float32Array, yOrigin = 0) {
    const dst = new Float32Array(n * 3);
    remap.forEach((k, i) => {
      if (k < n) {
        dst[k * 3] = data[i * 3]!;
        dst[k * 3 + 1] = data[i * 3 + 1]! - yOrigin;
        dst[k * 3 + 2] = data[i * 3 + 2]!;
      }
    });
    return doc.createAccessor().setType("VEC3").setBuffer(buf).setArray(dst);
  }
  mesh.addPrimitive(
    doc
      .createPrimitive()
      .setAttribute("POSITION", attribute(pos, 3.12))
      .setAttribute("NORMAL", attribute(normal))
      .setIndices(
        doc.createAccessor().setBuffer(buf).setType("SCALAR").setArray(new Uint16Array(ids)),
      )
      .setMaterial(doc.createMaterial(name)),
  );
  if (n > 65535 || error > 0.0031) throw new Error("Casting exceeds its error or index budget");
  console.log(name, n, ids.length / 3, error);
}
doc.createScene().addChild(doc.createNode("Bronze").setMesh(mesh));
await io.write(resolve(import.meta.dir, "../frontend-web-ux/src/assets/casting.glb"), doc);
