import { test, expect } from "bun:test";
import { Group, Scene } from "three";
import { library } from "../library";
import { surface } from "../play";
import { elevation } from "../elevation";
test("XA02 steps reach the doors below the balcony while piers block walking", async () => {
  const model = new Group();
  const bay = await Bun.file(
    new URL("../../../models/library-bay.glb", import.meta.url),
  ).arrayBuffer();
  await library(model, new Scene(), Buffer.from(bay).toString("base64"));
  const sample = surface(model);
  const base = elevation(-67, 89);
  for (let i = 0; i < 8; i++)
    expect(sample(-67, 143 + i * 0.64)! - base).toBeCloseTo(1.24 - i * 0.15);
  for (let i = 0; i <= 16; i++) expect(sample(-67, 139 + i * 0.25)! - base).toBeCloseTo(1.24);
  expect(sample(-67 + 15 * Math.sin(0.176), 129 + 15 * Math.cos(0.176))! - base).toBeGreaterThan(7);
  expect(sample(-67, 89)! - base).toBeCloseTo(0.44);
  for (const [name, cx, cz] of [
    ["Wenxuan", -199, 117],
    ["Kunluan", 69, 82],
    ["Xuewu", 177, 91],
  ] as const) {
    const college = model.getObjectByName(name)!;
    expect(college).toBeDefined();
    const ground = elevation(cx, cz);
    expect(sample(cx, cz)).toBeNull();
    for (const side of [-1, 1]) {
      const dx = name === "Wenxuan" ? 0 : side * 10;
      const dz = name === "Wenxuan" ? side * 10 : 0;
      expect(sample(cx + dx, cz + dz)! - ground).toBeGreaterThan(17);
    }
  }
});
