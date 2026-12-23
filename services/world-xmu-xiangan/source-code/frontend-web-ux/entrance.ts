import * as T from "three";
import { drape } from "./terrain";
import { elevation } from "./elevation";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export function plaqueTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 1536;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#603d2b";
  ctx.fillRect(0, 0, 1536, 256);
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#cba773";
  ctx.strokeRect(12, 12, 1512, 232);
  ctx.textAlign = "center";
  ctx.fillStyle = "#f7d396";
  ctx.font = 'bold 146px "STKaiti","KaiTi",serif';
  ctx.fillText("厦 门 大 学", 768, 160);
  ctx.font = "42px Georgia";
  ctx.fillText("X I A M E N    U N I V E R S I T Y", 768, 217);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
export function entrance(scene: T.Scene, model: T.Group, map: T.Texture | null = plaqueTexture()) {
  // Bridge the narrow grass median between the two paved sections. The
  // same draped strip supports vehicle wheels, footsteps and cast shadows.
  const approach = new T.Mesh(
    drape(new T.BoxGeometry(29, 0.48, 14, 12, 1, 10).translate(-50, 0.128, 350)),
    new T.MeshStandardMaterial({ color: 0xb8b4a7, name: "eee5ce", roughness: 0.86 }),
  );
  approach.name = "SouthEntryPavers";
  approach.receiveShadow = true;
  model.add(approach);
  const height = elevation(-50, 310);
  const plaque = new T.Mesh(
    new T.PlaneGeometry(9, 1.5),
    new T.MeshStandardMaterial({ map, roughness: 0.64 }),
  );
  plaque.position.set(-72, height + 1.6, 311.56);
  plaque.name = "Gate_Plaque";
  for (const side of [-1, 1]) {
    const x = -50 + 22 * side;
    const plinth = new T.Mesh(
      new T.BoxGeometry(11, 2.85, 3),
      new T.MeshStandardMaterial({ color: 0xc7bfb2 }),
    );
    plinth.position.set(x, height + 1.55, 310);
    plinth.castShadow = plinth.receiveShadow = true;
    plinth.name = "GateMarker";
    model.add(plinth);
  }
  scene.add(plaque);
  const posts: T.BufferGeometry[] = [],
    lights: T.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const z = 341 - i * 21,
        x = -67 + (z - 180) * 0.105 + side * 23;
      if (Math.abs(z - 310) < 9) continue;
      const h = elevation(x, z);
      posts.push(
        new T.CylinderGeometry(0.07, 0.13, 5, 10).translate(x, h + 2.45, z),
        new T.CylinderGeometry(0.19, 0.27, 0.82, 12).translate(x, h + 0.4, z),
        new T.CylinderGeometry(0.12, 0.42, 0.23, 12).translate(x, h + 5.64, z),
        new T.CylinderGeometry(0.32, 0.23, 0.14, 12).translate(x, h + 4.98, z),
      );
      lights.push(new T.CylinderGeometry(0.29, 0.23, 0.51, 10).translate(x, h + 5.27, z));
    }
  }
  const metal = new T.Mesh(
    mergeGeometries(posts),
    new T.MeshStandardMaterial({ color: 0x443e37, metalness: 0.35, roughness: 0.52 }),
  );
  metal.castShadow = metal.receiveShadow = true;
  metal.name = "Gate_Posts";
  const lanterns = new T.Mesh(
    mergeGeometries(lights),
    new T.MeshStandardMaterial({ color: 0xfff3d9, emissive: 0x594627 }),
  );
  lanterns.name = "Gate_Lanterns";
  scene.add(metal, lanterns);
}
