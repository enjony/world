import { NodeIO, VertexLayout, type Node } from "@gltf-transform/core";
import { EXTMeshGPUInstancing, type InstancedMesh } from "@gltf-transform/extensions";
import { Box3, Matrix4, Quaternion, Vector3 } from "three";
import survey from "../../data/survey/terrain/buildings.json" with { type: "json" };
import { spawn } from "../frontend-web-ux/src/pages/home/geography";
import {
  packSiming,
  unpackSiming,
  gateRadius,
} from "../frontend-web-ux/src/pages/home/siming-transfer";

// Keep whole instancing batches. Each batch has a corresponding, ordered
// elevation schedule. Copy its source index even when filtering earlier nodes.
function visibleAtStart(node: Node) {
  const instances = node.getExtension<InstancedMesh>("EXT_mesh_gpu_instancing")!;
  const translation = instances.getAttribute("TRANSLATION")!;
  const rotation = instances.getAttribute("ROTATION")!;
  const scale = instances.getAttribute("SCALE")!;
  const box = new Box3();
  for (const primitive of node.getMesh()!.listPrimitives()) {
    const a = primitive.getAttribute("POSITION")!;
    box.expandByPoint(new Vector3().fromArray(a.getMin([])));
    box.expandByPoint(new Vector3().fromArray(a.getMax([])));
  }
  const { x, z } = spawn.player;
  const radius = node.getName().startsWith("OSM ") ? 215 : gateRadius;
  const position = new Vector3(),
    q = new Quaternion(),
    size = new Vector3(),
    bounds = new Box3(),
    matrix = new Matrix4();
  const values: number[] = [];
  for (let i = 0; i < translation.getCount(); i++) {
    position.fromArray(translation.getElement(i, values));
    q.fromArray(rotation.getElement(i, values));
    size.fromArray(scale.getElement(i, values));
    const { min, max } = bounds.copy(box).applyMatrix4(matrix.compose(position, q, size));
    const dx = Math.max(min.x - x, x - max.x, 0),
      dz = Math.max(min.z - z, z - max.z, 0);
    if (dx * dx + dz * dz <= radius * radius) return true;
  }
  return false;
}

export async function splitCampus(file: string) {
  const io = new NodeIO()
    .setVertexLayout(VertexLayout.SEPARATE)
    .registerExtensions([EXTMeshGPUInstancing]);
  const first = await io.read(file);
  const mask = first.getRoot().listNodes().map(visibleAtStart);
  if (mask.length !== survey.shifts.length) throw Error("Incomplete building survey");
  async function layer(gate: boolean) {
    const doc = gate ? first : await io.read(file);
    const root = doc.getRoot();
    for (const [id, node] of root.listNodes().entries()) {
      if (mask[id] === gate) {
        // Keep each foundation and elevation schedule with its matching
        // batch. A gate visit needs no measurements for the rest of campus.
        const shifts = survey.shifts[id];
        if (!shifts) throw Error("Missing building survey group " + id);
        const placements = (survey.placements as Record<number, number[]>)[id];
        const bases = (survey.bases as Record<number, number[]>)[id];
        node.setExtras({
          ...node.getExtras(),
          surveyGroup: id,
          shifts,
          ...(placements && { placements }),
          ...(bases && { bases }),
        });
      } else {
        node.getExtension<InstancedMesh>("EXT_mesh_gpu_instancing")!.dispose();
        node.dispose();
      }
    }
    for (const mesh of root.listMeshes())
      if (mesh.listParents().length === 1) {
        for (const primitive of mesh.listPrimitives()) primitive.dispose();
        mesh.dispose();
      }
    for (const a of root.listAccessors()) if (a.listParents().length === 1) a.dispose();
    const glb = await io.writeBinary(doc);
    const data = packSiming(new Uint8Array(glb).buffer);
    if (!Buffer.from(glb).equals(Buffer.from(unpackSiming(data.slice(0)))))
      throw Error("Campus layer changed during packing");
    return data;
  }
  return { gate: await layer(true), district: await layer(false) };
}
