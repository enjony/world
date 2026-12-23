import { expect, test } from "bun:test";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { stadium } from "../stadium";
import { gradeCampus } from "../terrain";
import { surface } from "../play";
import { elevation } from "../elevation";

test("XA13 east forecourt clears the avenue while retaining both flanks", async () => {
  const data = await Bun.file(new URL("../../../models/campus.glb", import.meta.url)).arrayBuffer();
  const { scene } = await new GLTFLoader().parseAsync(data, "");
  gradeCampus(scene);
  stadium(scene);
  for (const n of [3, 4, 5, 6, 7]) {
    const p = scene.getObjectByName("XA05_East_roads00" + n).geometry.attributes.position;
    const row = Array.from({ length: p.count }, (_, i) => i)
      .filter((i) => p.getX(i) > 720)
      .map((i) => p.getZ(i));
    if (n === 3) {
      expect(row.some((z) => z < -324)).toBe(true);
      expect(row.some((z) => z > -256)).toBe(true);
    }
    expect(row.some((z) => Math.abs(z + 290) < 34)).toBe(false);
  }
  const height = surface(scene);
  const base = elevation(662, -290);
  for (const side of [-1, 1]) {
    expect(height(662 + side * 33, -268)! - base).toBeCloseTo(0.61);
    expect(height(662, -290 + side * 65)! - base).toBeCloseTo(0.4);
    expect(height(662, -290 + side * 54)! - base).toBeGreaterThan(3);
  }
  for (const z of [-314, -298, -282, -266]) {
    expect(height(725, z)! - elevation(662, -290)).toBeGreaterThan(14);
    expect(height(734, z)! - elevation(662, -290)).toBeCloseTo(0.55);
  }
});

test("XA13 circular midfield, inward penalty arcs and regulation goal openings", async () => {
  const { Group } = await import("three");
  const scene = new Group();
  stadium(scene);
  const base = elevation(662, -290);
  const paint = surface(scene.getObjectByName("XA13_Terrace_ffffeb")!);
  const goals = surface(scene.getObjectByName("XA13_Terrace_ffffff")!);
  for (const side of [-1, 1]) {
    for (const angle of [0.4, 0.8, 1.3]) {
      expect(
        paint(662 + 9.15 * Math.cos(angle), -290 + side * 9.15 * Math.sin(angle))! - base,
      ).toBeCloseTo(0.63);
    }
    expect(paint(662, -290 + side * 33.85)! - base).toBeCloseTo(0.63);
    expect(paint(662, -290 + side * 52.15)).toBeNull();
    const z = -290 + side * 53.94;
    expect(goals(665.77, z)! - base).toBeCloseTo(3.17);
    expect(goals(665.8, z)).toBeNull();
  }
});
