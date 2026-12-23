import { NodeIO } from "@gltf-transform/core";
import { MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";

// Distant bronze for the illustrated campus and first frame near the entrance.
// Use the local mesh, including its four different patinas and the same origin.
async function bronze(bytes: Buffer) {
  const io = new NodeIO();
  const doc = await io.readBinary(bytes);
  await MeshoptSimplifier.ready;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const part of mesh.listPrimitives()) {
      const indices = part.getIndices()!;
      const src = new Uint32Array(indices.getArray()!);
      const [ids, error] = MeshoptSimplifier.simplify(
        src,
        part.getAttribute("POSITION")!.getArray() as Float32Array,
        3,
        3 * Math.max(30, Math.floor(src.length * 0.043)),
        0.026,
        ["Permissive"],
      );
      const [remap, count] = MeshoptSimplifier.compactMesh(ids);
      if (!count || count > 65535 || error > 0.0261) throw Error("Unusable bronze preview");
      for (const attribute of part.listAttributes()) {
        const original = attribute.getArray()!;
        if (attribute.getType() !== "VEC3" || !(original instanceof Float32Array))
          throw Error("Unexpected casting layout");
        const dst = new Float32Array(count * 3);
        remap.forEach((k, i) => {
          if (k < count) dst.set(original.subarray(3 * i, 3 * i + 3), 3 * k);
        });
        attribute.setArray(dst);
      }
      indices.setArray(new Uint16Array(ids));
    }
  }
  return Buffer.from(await io.writeBinary(doc));
}

export async function compact(name: string, data: Buffer) {
  if (name === "casting.glb") return bronze(data);
  if (name.startsWith("plate-") || !name.endsWith(".webp") || data.length < 20_000) return;
  // A phone can see 75 degrees of the hemisphere. Preserve the contours
  // of the clouds without allocating the desktop 3K mip chain.
  if (name === "sky.webp")
    return sharp(data)
      .resize({ width: 1792, withoutEnlargement: true })
      .webp({ quality: 71, effort: 6 })
      .toBuffer();
  const width = name === "bark.webp" ? 256 : 352;
  return sharp(data)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 78, alphaQuality: 90 })
    .toBuffer();
}
