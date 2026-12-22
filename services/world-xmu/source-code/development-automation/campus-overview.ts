import {
  NodeIO,
  VertexLayout,
  type Document,
  type Primitive,
  type GLTF,
} from "@gltf-transform/core";
import { EXTMeshGPUInstancing, type InstancedMesh } from "@gltf-transform/extensions";
import { MeshoptSimplifier } from "meshoptimizer/simplifier";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Line3, Vector3 } from "three";
import { root } from "./config";

const assets = resolve(root, "source-code/frontend-web-ux/public/assets");

// Hundreds of walls and roofs in Siming reuse just two meshes. Keep those
// silhouettes and instance colors, leaving the window and trim batches out.
function addBuildings(target: Document, source: Document) {
  const extension = target.createExtension(EXTMeshGPUInstancing).setRequired(true);
  const buffer = target.getRoot().listBuffers()[0]!;
  const scene = target.getRoot().listScenes()[0]!;
  for (const kind of ["wall", "roof"]) {
    const nodes = source
      .getRoot()
      .listNodes()
      .filter((node) => node.getExtras().kind === kind);
    const mesh = nodes[0]?.getMesh();
    if (!mesh || nodes.some((node) => node.getMesh() !== mesh))
      throw Error("Expected a shared Siming " + kind + " mesh");
    const original = mesh.listPrimitives()[0]!;
    const part = target.createPrimitive();
    for (const name of original.listSemantics()) {
      const input = original.getAttribute(name)!;
      const attribute = target
        .createAccessor()
        .setBuffer(buffer)
        .setType(input.getType())
        .setArray(input.getArray());
      part.setAttribute(name, attribute);
    }
    const groups = nodes.map((node) => node.getExtension<InstancedMesh>(extension.extensionName)!);
    const instances = extension.createInstancedMesh();
    for (const name of groups[0]!.listSemantics()) {
      const values = groups.flatMap((group) => Array.from(group.getAttribute(name)!.getArray()!));
      const type = groups[0]!.getAttribute(name)!.getType();
      instances.setAttribute(
        name,
        target.createAccessor().setBuffer(buffer).setType(type).setArray(new Float32Array(values)),
      );
    }
    scene.addChild(
      target
        .createNode(kind)
        .setMesh(target.createMesh(kind).addPrimitive(part))
        .setExtension(extension.extensionName, instances),
    );
  }
}

// The white model's roads are separate quads every seven metres. Keep bends
// and changes of grade from their surveyed centerlines, dropping subdivisions
// that would move the silhouette by less than a pixel at campus scale.
function roadMesh(tracks: [number, [number, number, number][]][]) {
  const positions: number[] = [];
  const indices: number[] = [];
  const line = new Line3();
  const point = new Vector3();
  function segment(path: Vector3[], start: number, end: number, width: number) {
    const a = path[start]!;
    const b = path[end]!;
    line.set(a, b);
    let split = -1;
    let max = 0.6;
    for (let i = start + 1; i < end; i++) {
      const p = path[i]!;
      const error = line.closestPointToPoint(p, true, point).distanceTo(p);
      if (error > max) {
        split = i;
        max = error;
      }
    }
    if (split !== -1) {
      segment(path, start, split, width);
      segment(path, split, end, width);
      return;
    }
    const side = new Vector3(a.z - b.z, 0, b.x - a.x).setLength(width / 2);
    const index = positions.length / 3;
    for (const v of [a, b]) {
      const y = v.y > 0.2 ? v.y + 0.5 : v.y;
      positions.push(v.x - side.x, y, v.z - side.z, v.x + side.x, y, v.z + side.z);
    }
    indices.push(index, index + 1, index + 2, index + 2, index + 1, index + 3);
  }
  for (const [width, route] of tracks) {
    const path = route.map(([x, y, z]) => new Vector3(x, z, -y));
    if (path.length > 1) segment(path, 0, path.length - 1, width);
  }
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices) };
}

function hillMesh(primitive: Primitive) {
  const source = primitive.getAttribute("POSITION")!.getArray() as Float32Array;
  const [indices] = MeshoptSimplifier.simplify(
    Uint32Array.from(primitive.getIndices()!.getArray()!),
    source,
    3,
    0,
    0.7,
    ["ErrorAbsolute"],
  );
  const [remap, count] = MeshoptSimplifier.compactMesh(indices);
  const positions = new Float32Array(count * 3);
  remap.forEach((target, i) => {
    if (target < count) positions.set(source.subarray(i * 3, i * 3 + 3), target * 3);
  });
  return { positions, indices };
}

// Produce a derivative only in the build output. In particular, preserve the
// complete pick meshes, OSM extras, courtyards and bounds from campus-white.
export async function campusOverview() {
  const io = new NodeIO()
    .registerExtensions([EXTMeshGPUInstancing])
    .setVertexLayout(VertexLayout.SEPARATE);
  const [model, site, siming, ground] = await Promise.all([
    io.read(resolve(assets, "campus-white.glb")),
    readSceneGraph(resolve(assets, "campus-site.glb")),
    io.read(resolve(assets, "siming.glb")),
    readFile(resolve(root, "artifacts/rebuild/ground.json"), "utf8"),
    MeshoptSimplifier.ready,
  ]);
  addBuildings(model, siming);
  for (const node of model.getRoot().listNodes()) {
    const name = node.getName();
    if (name !== "山体" && name !== "路网") continue;
    const part = node.getMesh()!.listPrimitives()[0]!;
    const mesh = name === "山体" ? hillMesh(part) : roadMesh(JSON.parse(ground).tracks);
    // A 1/16 m grid is well below the overview simplification tolerance.
    // Keep sub-metre road elevations intact to avoid coplanar surfaces.
    for (let i = 0; i < mesh.positions.length; i++) {
      const value = mesh.positions[i]!;
      if (i % 3 !== 1 || value > 0.5) mesh.positions[i] = Math.round(value * 16) / 16;
    }
    part.getAttribute("POSITION")!.setArray(mesh.positions);
    const Index = mesh.positions.length / 3 < 65536 ? Uint16Array : Uint32Array;
    part.getIndices()!.setArray(new Index(mesh.indices));
    // Recompute after the topology change, in the viewer.
    part.getAttribute("NORMAL")!.dispose();
  }

  // Only read the scene graph. The canopy preview uses the same planted
  // positions as the full model, rounded to the nearest half metre.
  const trees = site
    .nodes!.filter((node) => /^(tree|canopy)[-_]/i.test(node.name ?? "") && node.translation)
    .flatMap((node) => node.translation!.map((x) => Math.round(x * 2)));
  const scene = model.getRoot().listScenes()[0]!;
  scene.setExtras({ ...scene.getExtras(), trees });
  return io.writeBinary(model);
}

// Read only the GLB JSON chunk. Loading the full 70 MB binary section here
// would compete with the following lossless packing pass on small hosts.
async function readSceneGraph(path: string): Promise<GLTF.IGLTF> {
  const file = Bun.file(path);
  const header = new DataView(await file.slice(0, 20).arrayBuffer());
  if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(16, true) !== 0x4e4f534a)
    throw Error("Invalid terrain GLB header");
  return JSON.parse(await file.slice(20, 20 + header.getUint32(12, true)).text());
}
