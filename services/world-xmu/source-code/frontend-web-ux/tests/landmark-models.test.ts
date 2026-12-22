import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { packGeometry } from "../src/shared/geometry-transfer";
import { expandModel } from "../src/shared/expand-model";
import { residencePlan } from "../src/pages/home/east-plan";
import { installLetters, residenceGables } from "../src/pages/home/landmark-models";
import { terrainHeight } from "../src/pages/home/relief";

async function read(name: string) {
  const file = Bun.file(new URL("../public/assets/" + name + ".glb", import.meta.url));
  expect(file.size).toBeLessThan(100_000);
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  return scene;
}

for (const [name, labels] of [
  ["library-letters", ["Library", "English"]],
  ["jiannan-letters", ["Hall", "Field"]],
] as const) {
  test(name + " retains front faces, depth and the original sign transforms", async () => {
    const model = await read(name);
    const scene = new T.Scene();
    const signs = labels.map((label, i) => {
      const sign = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial());
      sign.name = label;
      sign.position.set(-834, 23 - i, -446);
      sign.rotation.y = -0.194;
      scene.add(sign);
      return sign;
    });
    scene.updateMatrixWorld();
    const matrices = signs.map((sign) => sign.matrix.clone());
    expect(() => installLetters(scene, model, [labels[0], "missing"], 0)).toThrow();
    expect(signs[0]!.geometry).toBeInstanceOf(T.PlaneGeometry);
    installLetters(scene, model, [...labels], 0x794427);
    for (const [i, sign] of signs.entries()) {
      sign.updateMatrix();
      expect(sign.matrix.equals(matrices[i]!)).toBe(true);
      expect(sign.material).toBeInstanceOf(T.MeshPhongMaterial);
      const geo = sign.geometry;
      geo.computeBoundingBox();
      expect(geo.boundingBox!.min.z).toBeCloseTo(0, 5);
      expect(geo.boundingBox!.max.z).toBeGreaterThan(0.03);
      // The extrusion alone can look like lettering at an angle. Measure
      // visible ink on the front face to catch a missing or inverted cap.
      const index = geo.index!;
      const vertex = (j: number) =>
        new T.Vector3().fromBufferAttribute(geo.attributes.position!, index.getX(j));
      let area = 0;
      for (let j = 0; j < index.count; j += 3) {
        const face = new T.Triangle(vertex(j), vertex(j + 1), vertex(j + 2));
        if (face.a.z > 0.03 && face.getNormal(new T.Vector3()).z > 0.99) area += face.getArea();
      }
      const bounds = geo.boundingBox!.getSize(new T.Vector3());
      expect(area / (bounds.x * bounds.y)).toBeGreaterThan(0.15);
      expect(area / (bounds.x * bounds.y)).toBeLessThan(0.6);
    }
  });
}

test("the vented gables face outwards on both ends of the six sloping Haiyun lots", async () => {
  const ends = residenceGables(await read("haiyun-gables"));
  expect(ends.children).toHaveLength(2);
  const matrix = new T.Matrix4();
  for (const child of ends.children) {
    if (!(child instanceof T.InstancedMesh)) throw Error("Expected an instanced roof end");
    expect(child.count).toBe(6);
    expect(child.geometry.hasAttribute("color")).toBe(true);
    for (let i = 0; i < child.count; i++) {
      const [x, z, yaw, width] =
        residencePlan[1 + (child.name === "Gable55" ? 3 : 0) + Math.floor(i / 2)]!;
      child.getMatrixAt(i, matrix);
      const at = new T.Vector3().setFromMatrixPosition(matrix);
      const outward = new T.Vector3(1, 0, 0).transformDirection(matrix);
      expect(at.y - terrainHeight(x, z)).toBeCloseTo(19.32, 3);
      expect((at.x - x) * Math.cos(yaw) - (at.z - z) * Math.sin(yaw)).toBeCloseTo(
        ((i % 2 ? 1 : -1) * width) / 2,
        3,
      );
      expect((at.x - x) * outward.x + (at.z - z) * outward.z).toBeCloseTo(width / 2, 3);
    }
  }
});

test("both Zstandard size formats restore the exact landmark and reject mismatched sizes", async () => {
  const flags = new Set<number>();
  for (const name of ["library-letters", "jiannan-letters", "haiyun-gables"]) {
    const source = await Bun.file(
      new URL("../public/assets/" + name + ".glb", import.meta.url),
    ).bytes();
    const geometry = new Uint8Array(packGeometry(source.slice().buffer));
    const buffer = Uint8Array.from(Bun.zstdCompressSync(geometry, { level: 19 })).buffer;
    flags.add(new DataView(buffer).getUint8(4));
    const model = { buffer, encoding: "geometry", raw: source.length } as const;
    expect(new Uint8Array(expandModel(model))).toEqual(source);
    expect(() => expandModel({ ...model, raw: source.length + 4 })).toThrow("模型压缩数据异常");
  }
  expect(flags).toEqual(new Set([0x60, 0xa0]));
});
