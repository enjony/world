// The two suits and the Lanyu skeleton are authored in world-xmu/models.
// This offline step owns only the small, self-contained Zhangzhou GLBs.
import { NodeIO } from "@gltf-transform/core";
import { strict as assert } from "node:assert";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const io = new NodeIO();
const base = new URL(
  "../../../world-xmu/source-code/frontend-web-ux/public/assets/",
  import.meta.url,
);
const dest = new URL("../frontend-web-ux/src/assets/", import.meta.url);
for (const [name, out] of [
  ["egret", "egret"],
  ["hero", "lanyu"],
]) {
  const input = await readFile(new URL(name + ".glb", base));
  const doc = await io.readBinary(input);
  const root = doc.getRoot();
  assert.equal(root.listMeshes().length, 1);
  assert.equal(root.listSkins().length, 1);
  const mesh = root.listMeshes()[0],
    buffer = root.listBuffers()[0];
  // Blender puts the mesh and skeleton under an identity armature. Attach
  // the skinned mesh at scene level as glTF specifies. No bind poses change.
  const body = root.listNodes().find((node) => node.getSkin());
  const frame = body.getParentNode();
  if (frame) {
    assert.deepEqual(frame.getWorldMatrix(), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    frame.removeChild(body);
    root.listScenes()[0].addChild(body);
  }
  const groups = new Map();
  for (const p of mesh.listPrimitives()) {
    const material = p.getMaterial();
    const key = material.getEmissiveFactor().some((x) => x > 0)
      ? "signal"
      : material.getMetallicFactor() > 0.4
        ? "metal"
        : material.getRoughnessFactor() < 0.2
          ? "glass"
          : "suit";
    const group = groups.get(key) ?? [];
    group.push(p);
    groups.set(key, group);
  }
  const attr = (type, array, normalized = false) =>
    doc.createAccessor("", buffer).setType(type).setArray(array).setNormalized(normalized);
  for (const [key, parts] of groups) {
    const n = parts.reduce((sum, p) => sum + p.getAttribute("POSITION").getCount(), 0);
    assert(n < 65535);
    const xyz = new Float32Array(n * 3),
      normal = new Float32Array(n * 3),
      rgb = new Uint8Array(n * 4);
    const joints = new Uint8Array(n * 4),
      weights = new Uint8Array(n * 4);
    const indices = [];
    let baseVertex = 0;
    for (const p of parts) {
      const a = p.getAttribute("POSITION"),
        b = p.getAttribute("NORMAL"),
        j = p.getAttribute("JOINTS_0"),
        w = p.getAttribute("WEIGHTS_0");
      const colour = p
        .getMaterial()
        .getBaseColorFactor()
        .map((v) => Math.round(255 * v));
      assert.equal(colour[3], 255);
      for (let v = 0; v < a.getCount(); v++) {
        const i = baseVertex + v;
        xyz.set(
          a.getElement(v, []).map((x) => Math.round(x * 10000) / 10000),
          i * 3,
        );
        normal.set(
          b.getElement(v, []).map((x) => Math.round(x * 2048) / 2048),
          i * 3,
        );
        rgb.set(colour, i * 4);
        joints.set(j.getElement(v, []), i * 4);
        const factors = w.getElement(v, []);
        const total = factors.reduce((s, x) => s + x, 0);
        assert(total > 0.99 && total < 1.01);
        const quantized = factors.map((x) => Math.round((255 * x) / total));
        quantized[factors.indexOf(Math.max(...factors))] +=
          255 - quantized.reduce((s, x) => s + x, 0);
        weights.set(quantized, i * 4);
      }
      for (const i of p.getIndices().getArray()) indices.push(i + baseVertex);
      baseVertex += a.getCount();
      mesh.removePrimitive(p);
      p.dispose();
    }
    const material = doc
      .createMaterial(key)
      .setRoughnessFactor(
        key === "glass" ? 0.15 : key === "metal" ? 0.33 : name === "egret" ? 0.39 : 0.54,
      )
      .setMetallicFactor(key === "metal" ? 0.46 : name === "egret" ? 0.14 : 0);
    if (key === "signal") material.setEmissiveFactor([0.12, 0.62, 0.83]);
    mesh.addPrimitive(
      doc
        .createPrimitive()
        .setIndices(attr("SCALAR", new Uint16Array(indices)))
        .setAttribute("POSITION", attr("VEC3", xyz))
        .setAttribute("NORMAL", attr("VEC3", normal))
        .setAttribute("COLOR_0", attr("VEC4", rgb, true))
        .setAttribute("JOINTS_0", attr("VEC4", joints))
        .setAttribute("WEIGHTS_0", attr("VEC4", weights, true))
        .setMaterial(material),
    );
  }
  for (const a of root.listAnimations()) {
    const keep = ["Idle", "Hover", "Glide", "Bike", "Run"].includes(a.getName());
    for (const c of a.listChannels()) {
      const sampler = c.getSampler(),
        v = sampler.getOutput();
      const node = c.getTargetNode(),
        path = c.getTargetPath();
      const rest =
        path === "rotation"
          ? node.getRotation()
          : path === "translation"
            ? node.getTranslation()
            : node.getScale();
      if (!keep || v.getArray().every((x, i) => Math.abs(x - rest[i % rest.length]) < 1e-6)) {
        c.dispose();
        sampler.dispose();
      }
    }
    if (!keep) a.dispose();
  }
  for (const p of [...root.listMaterials(), ...root.listAccessors()]) {
    if (p.listParents().every((parent) => parent === root)) p.dispose();
  }
  const data = await io.writeBinary(doc);
  const target = fileURLToPath(new URL(out + ".glb", dest));
  if (process.argv.includes("--check")) assert.deepEqual(await readFile(target), Buffer.from(data));
  else await writeFile(target, data);
  console.log(
    out,
    createHash("sha256").update(input).digest("hex"),
    input.length,
    "->",
    data.length,
    groups.size,
    "batches",
  );
}
