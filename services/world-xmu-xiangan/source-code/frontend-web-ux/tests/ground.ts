import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeCampus } from "../terrain";
import { extendCampus } from "../extension";
import { library } from "../library";
import { entrance } from "../entrance";
import { lakeside, eastBank } from "../lakeside";
import { linJican } from "../lin-jican";
import { stadium } from "../stadium";
import { courts } from "../courts";
import { fixture } from "../obstacles";
import { surface } from "../play";
// Construct the collision model with the same order and data as WebGL.
export async function gameGround() {
  const glb = await Bun.file(new URL("../../../models/campus.glb", import.meta.url)).arrayBuffer();
  const { scene: model } = await new GLTFLoader().parseAsync(glb, "");
  linJican(model);
  eastBank(model);
  gradeCampus(model);
  stadium(model);
  courts(model);
  lakeside(model);
  extendCampus(model, () => new T.MeshStandardMaterial());
  const scene = new T.Scene();
  await library(
    model,
    scene,
    Buffer.from(
      await Bun.file(new URL("../../../models/library-bay.glb", import.meta.url)).arrayBuffer(),
    ).toString("base64"),
  );
  entrance(scene, model, null);
  model.traverse((m: T.Mesh) => {
    if (
      m.isMesh &&
      ["73583e", "679751", "407b63", "91b55b", "347361"].includes(m.material.name) &&
      m.name.startsWith("Roads")
    )
      m.userData.visualProxy = true;
  });
  const raw = surface(model),
    pool = model.getObjectByName("XA02_Dewang")!.position;
  return { model, raw, ground: (x: number, z: number) => (fixture(x, z, pool) ? null : raw(x, z)) };
}
