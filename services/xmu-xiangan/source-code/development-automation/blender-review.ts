import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Mesh, InstancedMesh, MeshStandardMaterial } from "three";
import { gradeCampus } from "../frontend-web-ux/terrain";
import { eastBank, lakeside } from "../frontend-web-ux/lakeside";
import { extendCampus, plantCampus } from "../frontend-web-ux/extension";
import { linJican } from "../frontend-web-ux/lin-jican";
import { stadium } from "../frontend-web-ux/stadium";
import { courts } from "../frontend-web-ux/courts";
import { library } from "../frontend-web-ux/library";
import { finish } from "../frontend-web-ux/materials";
import { Texture } from "three";
import { entrance } from "../frontend-web-ux/entrance";
import { coreTrees } from "../frontend-web-ux/grove";
import { elevation } from "../frontend-web-ux/elevation";
import { CylinderGeometry, IcosahedronGeometry, Matrix4, Scene } from "three";

const output = process.argv[2];
if (!output) throw Error("Provide a local geometry exchange file");
const { scene } = await new GLTFLoader().parseAsync(
  await Bun.file("models/campus.glb").arrayBuffer(),
  "",
);
linJican(scene);
eastBank(scene);
gradeCampus(scene);
stadium(scene);
courts(scene);
lakeside(scene);
extendCampus(
  scene,
  (brick) =>
    new MeshStandardMaterial({
      name: brick ? "brick" : "plaster",
      color: brick ? 0xb9694c : 0xe7d7b9,
    }),
);
const entry = new Scene();
entrance(entry, scene, null);
scene.add(entry);
const trees = coreTrees();
for (const crown of [true, false]) {
  const tree = new InstancedMesh(
    crown ? new IcosahedronGeometry(1, 1) : new CylinderGeometry(0.13, 0.24, 1, 8),
    new MeshStandardMaterial({ color: crown ? 0x487233 : 0x625041 }),
    trees.length,
  );
  tree.name = crown ? "Trees_CoreCrown" : "Trees_CoreTrunk";
  trees.forEach(([x, z, h], i) =>
    tree.setMatrixAt(
      i,
      new Matrix4()
        .makeScale(crown ? h * 0.33 : 1, crown ? h * 0.36 : h * 0.66, crown ? h * 0.33 : 1)
        .setPosition(x, elevation(x, z) + h * (crown ? 0.68 : 0.32), z),
    ),
  );
  scene.add(tree);
}
plantCampus(scene);
await library(
  scene,
  scene,
  Buffer.from(await Bun.file("models/library-bay.glb").arrayBuffer()).toString("base64"),
);
await finish(scene, { loadAsync: async () => new Texture() });
scene.updateMatrixWorld(true);
const objects: unknown[] = [];
scene.traverse((o) => {
  if (!(o instanceof Mesh)) return;
  const g = o.geometry;
  const material = o.material as MeshStandardMaterial;
  const texture =
    material.map?.name ||
    (o.name === "Gate_Plaque"
      ? "gate"
      : ["brick", "plaster"].includes(material.name)
        ? material.name
        : undefined);
  const matrices = [];
  if (o instanceof InstancedMesh) {
    for (let i = 0; i < o.count; i++) {
      const m = o.matrixWorld.clone();
      o.getMatrixAt(i, m);
      matrices.push(m.premultiply(o.matrixWorld).toArray());
    }
  } else matrices.push(o.matrixWorld.toArray());
  objects.push({
    water: material.name === "51baba",
    normal: material.normalMap?.name,
    texture,
    uv: texture ? Array.from(g.attributes.uv.array) : undefined,
    name: o.name || (o instanceof InstancedMesh && o.instanceColor ? "Trees_Crown" : "Trees_Trunk"),
    color:
      o instanceof InstancedMesh && o.instanceColor
        ? [0.046, 0.156, 0.038]
        : material.color.toArray(),
    vertices: Array.from(g.attributes.position.array),
    indices: g.index ? Array.from(g.index.array) : null,
    matrices,
  });
});
const bundle = await Bun.build({
  entrypoints: [
    "source-code/frontend-web-ux/entrance.ts",
    "source-code/frontend-web-ux/extension.ts",
  ],
  target: "browser",
});
if (!bundle.success) throw new Error(String(bundle.logs));
const { chromium } = require("playwright");
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage();
  const textures = await page.evaluate(
    async (modules) => {
      const out: Record<string, string> = {};
      for (const code of modules) {
        const mod = await import(
          URL.createObjectURL(new Blob([code], { type: "text/javascript" }))
        );
        if (mod.plaqueTexture) out.gate = mod.plaqueTexture().image.toDataURL();
        if (mod.facade)
          for (const key of ["brick", "plaster"])
            out[key] = mod.facade(key === "brick").map.image.toDataURL();
      }
      return out;
    },
    await Promise.all(bundle.outputs.map((o) => o.text())),
  );
  await Bun.write(output, JSON.stringify({ objects, textures }));
} finally {
  await browser.close();
}
