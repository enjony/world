import { loadSculta } from "sculta-3d";
import { NodeIO } from "@gltf-transform/core";
import { resolve } from "node:path";
import { mkdir, rename, rm } from "node:fs/promises";

const root = resolve(import.meta.dir, "../..");
export const kit = resolve(root, "models/riverside.sculta");
export const ceramics = resolve(root, "models/teaware.sculta");
export const out = resolve(root, "dist/models/riverside.glb");

// Keep the engine offline. No WASM, CLI or MCP endpoint is shipped to a player.
export async function compile(path = kit) {
  const engine = await loadSculta();
  const session = engine.createSession();
  try {
    const result = session.eval(await Bun.file(path).text(), { strict: true, unit: "m" });
    if (!result.ok || result.boolean_approximate) throw new Error(result.text);
    for (const [id, shape] of Object.entries(result.parts)) {
      if (
        !shape.watertight ||
        !shape.consistent_winding ||
        shape.boundary_edges ||
        shape.non_manifold_edges ||
        shape.nan_verts ||
        shape.degenerate_faces ||
        !(shape.volume > 0)
      )
        throw new Error("Invalid architectural solid " + id);
    }
    const bytes = session.exportSceneBytes("glb").slice();
    const doc = await new NodeIO().readBinary(bytes);
    const meshes = doc.getRoot().listNodes();
    if (meshes.length !== Object.keys(result.parts).length) throw new Error("Missing scene parts");
    for (const node of meshes) {
      const solid = result.parts[node.getName()];
      const attr = node.getMesh()?.listPrimitives()[0]?.getAttribute("POSITION");
      if (!attr || !solid) throw new Error("Missing name or position on GLB node");
      const high = attr.getMax([]),
        low = attr.getMin([]);
      const [width, depth, height] = solid.size;
      // Sculta-Pipe is Z-up. Exported glTF is Y-up with the original pivot.
      if ([width, height, depth].some((v, i) => Math.abs(high[i]! - low[i]! - v) > 0.00001))
        throw new Error("Axis or scale mismatch " + node.getName());
    }
    return { bytes, count: meshes.length };
  } finally {
    session.free();
  }
}

if (import.meta.main)
  for (const path of [kit, ceramics]) {
    const { bytes, count } = await compile(path);
    const target = path === kit ? out : resolve(root, "dist/models/teaware.glb");
    await mkdir(resolve(target, ".."), { recursive: true });
    const tmp = target + "." + process.pid + ".tmp";
    try {
      await Bun.write(tmp, bytes);
      await rename(tmp, target);
    } finally {
      await rm(tmp, { force: true });
    }
    console.log("Sculta", target, count, "checked solids", bytes.length, "bytes");
  }
