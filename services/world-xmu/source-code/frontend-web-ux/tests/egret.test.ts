import { test, expect } from "bun:test";
import { AnimationMixer, SkinnedMesh, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { isSaveData } from "../../backend-service/save";
import { packHero } from "../../development-automation/hero";
import { Game } from "../src/pages/home/game";
import { egret, outfits } from "../src/pages/home/outfits";
import { expandModel } from "../src/shared/expand-model";

test("default armor leaves old numbered selections and explicit orange intact", () => {
  const g = new Game();
  expect(g.outfit).toBe(egret);
  expect(outfits[egret]).toBe("白鹭机甲");
  expect(g.snapshot().outfit).toBeUndefined();
  for (const [id, name] of outfits.entries()) {
    g.outfit = id;
    const v1 = g.snapshot();
    expect(isSaveData(v1)).toBe(true);
    const h = new Game();
    h.restore(v1);
    expect(h.outfit).toBe(id);
    expect(outfits[h.outfit]).toBe(name);
    expect(h.snapshot()).toEqual(v1);
  }
});

test("Egret's rig, joint weights, material geometry and every animated pose survive delivery", async () => {
  const read = (file: string) =>
    Bun.file(new URL("../public/assets/" + file + ".glb", import.meta.url)).arrayBuffer();
  const source = await read("egret");
  const packed = packHero(source.slice(0));
  const frame = Bun.zstdCompressSync(new Uint8Array(packed), { level: 19 });
  expect(frame.byteLength).toBeLessThan(98_000);
  const decoded = expandModel({
    buffer: new Uint8Array(frame).buffer,
    raw: source.byteLength,
    encoding: "hero",
  });
  expect(Buffer.from(decoded).equals(Buffer.from(source))).toBe(true);
  const loader = new GLTFLoader();
  const base = await loader.parseAsync(await read("hero"), "");
  const suit = await loader.parseAsync(decoded, "");
  const first = base.scene.getObjectByName("Hero")!.children[0] as SkinnedMesh;
  const parts = suit.scene.getObjectByName("Egret")!.children as SkinnedMesh[];
  expect(parts).toHaveLength(10);
  let triangles = 0;
  const joints = new Set<string>();
  for (const mesh of parts) {
    expect(mesh.isSkinnedMesh).toBe(true);
    expect(mesh.skeleton.bones.map((b) => b.name)).toEqual(first.skeleton.bones.map((b) => b.name));
    mesh.skeleton.boneInverses.forEach((m, i) => {
      m.elements.forEach((v, j) =>
        expect(v).toBeCloseTo(first.skeleton.boneInverses[i]!.elements[j]!, 5),
      );
    });
    const geom = mesh.geometry;
    triangles += geom.index!.count / 3;
    const normal = geom.getAttribute("normal"),
      idx = geom.getAttribute("skinIndex"),
      weight = geom.getAttribute("skinWeight");
    const sample = new Vector3();
    let bad = 0;
    for (let i = 0; i < idx.count; i++) {
      const len = sample.fromBufferAttribute(normal, i).length();
      if (!Number.isFinite(len) || Math.abs(len - 1) > 0.001 || weight.getX(i) !== 1) bad++;
      joints.add(mesh.skeleton.bones[idx.getX(i)]!.name);
    }
    expect(bad).toBe(0);
  }
  expect(triangles).toBeGreaterThan(20000);
  expect(triangles).toBeLessThan(32000);
  expect(joints.size).toBe(18);
  const mixer = new AnimationMixer(suit.scene);
  expect(suit.animations.map((a) => a.name).sort()).toEqual([
    "Bike",
    "Drop",
    "Glide",
    "Hover",
    "Idle",
    "Run",
    "Surf",
  ]);
  for (const action of suit.animations) {
    mixer.clipAction(action).reset().play();
    for (const phase of [0, 0.25, 0.5, 0.75]) {
      mixer.setTime(phase);
      suit.scene.updateMatrixWorld();
      for (const mesh of parts) {
        mesh.computeBoundingBox();
        for (const coord of [
          ...mesh.boundingBox!.min.toArray(),
          ...mesh.boundingBox!.max.toArray(),
        ]) {
          expect(Math.abs(coord)).toBeLessThan(2.3);
        }
      }
    }
    mixer.stopAllAction();
  }
});
