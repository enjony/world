import { expect, test } from "bun:test";
import type { GLTF } from "@gltf-transform/core";
import { Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Load the actual gold relief, including the sandbox's local scale and rotation.
// Leave the other buildings, landscape and statue meshes on disk.
async function inscription(name: string) {
  const file = Bun.file(new URL("../public/assets/" + name + ".glb", import.meta.url));
  const header = new DataView(await file.slice(0, 20).arrayBuffer());
  const end = 20 + header.getUint32(12, true);
  const gltf: GLTF.IGLTF = await file.slice(20, end).json();
  const node = gltf.nodes!.find((n) =>
    name === "campus-site" ? n.name === "陈 嘉 庚" : n.name?.includes("陈嘉庚铜像"),
  );
  if (node?.mesh === undefined) throw Error("Missing inscription in " + name);
  const mesh = gltf.meshes![node.mesh]!;
  mesh.primitives = mesh.primitives.filter((p) => gltf.materials![p.material!]?.name === "Letters");
  const loader = new GLTFLoader();
  loader.register(() => ({
    name: "inscription",
    loadBufferView(i) {
      const view = gltf.bufferViews![i]!;
      const start = end + 8 + (view.byteOffset ?? 0);
      return file.slice(start, start + view.byteLength).arrayBuffer();
    },
  }));
  gltf.nodes = [node];
  gltf.scenes = [{ nodes: [0] }];
  gltf.scene = 0;
  const { scene } = await loader.parseAsync(JSON.stringify(gltf), "");
  scene.updateMatrixWorld();
  return scene;
}

for (const name of ["chen-jiageng", "campus-site"]) {
  test(name + " spells 陈嘉庚 with visible 阝 and 东 strokes on the pedestal", async () => {
    const relief = await inscription(name);
    // Probe millimetres in the pedestal frame. At the foot of 陈, 阝 and
    // the three lower strokes of 东 must have distinct gaps. The old missing
    // glyph was an extruded rectangle with no ink across its middle.
    const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1), 0, 0.005);
    const ink = (y: number, xs: number[]) =>
      xs.map((x) => {
        ray.ray.origin.set(x / 1000, y / 1000, 1.06);
        return ray.intersectObject(relief).length > 0;
      });
    expect(ink(2323, [-370, -344, -315, -287, -260, -243, -213])).toEqual([
      true,
      false,
      true,
      false,
      true,
      false,
      true,
    ]);
    expect(ink(2395, [-366, -339, -310, -286, -260])).toEqual([true, true, false, true, true]);
  });
}
