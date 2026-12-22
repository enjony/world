import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { modelBytes } from "../pages/home/model-transfer";

export async function loadModel(name: string) {
  const bytes = await modelBytes(name + ".glb");
  return new GLTFLoader().parseAsync(bytes, "/assets/");
}
