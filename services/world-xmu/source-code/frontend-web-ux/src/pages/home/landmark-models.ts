import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { residencePlan } from "./east-plan";
import { disposeSign } from "./signs";
import { terrainHeight } from "./relief";

function mesh(root: T.Object3D, name: string): T.Mesh {
  const child = root.getObjectByName(name);
  if (!(child instanceof T.Mesh)) throw new Error("Missing landmark part " + name);
  return child;
}

// Resolve the whole pair before removing either fallback. The film lettering is
// already in metres, with the rear of each extrusion at the local sign plane.
export function installLetters(scene: T.Scene, model: T.Group, names: string[], color: number) {
  const signs = names.map((name) => [mesh(scene, name), mesh(model, name)] as const);
  const metal = new T.MeshPhongMaterial({ color, flatShading: true, shininess: 32 });
  for (const [sign, relief] of signs) {
    sign.geometry.dispose();
    if (sign.material instanceof T.MeshBasicMaterial) disposeSign(sign.material);
    sign.geometry = relief.geometry;
    sign.material = metal;
    sign.castShadow = sign.receiveShadow = true;
    scene.userData.lightAddedMeshes?.(sign);
  }
}

// The film used a flat campus. Attach the two sizes of vented gable to the
// same six graded residence foundations as east-campus, including reversed lots.
export function residenceGables(model: T.Group) {
  const group = new T.Group();
  const paint = new T.MeshLambertMaterial({ vertexColors: true });
  const blocks = residencePlan.slice(1, 7);
  for (const width of [58, 55]) {
    const rows = blocks.filter((b) => b[3] === width);
    const source = mesh(model, "Gable" + width);
    const ends = new T.InstancedMesh(source.geometry, paint, 2 * rows.length);
    ends.name = source.name;
    ends.receiveShadow = ends.castShadow = true;
    let i = 0;
    for (const [x, z, yaw] of rows) {
      const y = terrainHeight(x, z) + 6 * 3.22;
      for (const side of [-1, 1]) {
        const matrix = new T.Matrix4().makeRotationY(yaw + (side < 0 ? Math.PI : 0));
        const dx = side * width * 0.5;
        matrix.setPosition(x + dx * Math.cos(yaw), y, z - dx * Math.sin(yaw));
        ends.setMatrixAt(i++, matrix);
      }
    }
    group.add(ends);
  }
  return group;
}

export async function installLandmark(scene: T.Scene, name: string, bytes: ArrayBuffer) {
  const { scene: model } = await new GLTFLoader().parseAsync(bytes, "");
  if (name === "library-letters") installLetters(scene, model, ["Library", "English"], 0x794427);
  else if (name === "jiannan-letters") installLetters(scene, model, ["Hall", "Field"], 0xf3c878);
  else {
    const detail =
      name === "haiyun-gables"
        ? residenceGables(model)
        : (await import("./siming-details")).simingDetails(model, name);
    scene.userData.lightAddedMeshes?.(detail);
    scene.add(detail);
  }
}
