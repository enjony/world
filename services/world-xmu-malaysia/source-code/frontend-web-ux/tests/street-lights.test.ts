import { expect, test } from "bun:test";
import * as T from "three";
import { Model, Finish, readComponents } from "../src/kit";
import { streetLights } from "../src/lamps";
import { navigation } from "../src/navigation";
import { arms, crossing, islands, lampHeight, lampReach, medianLights } from "../src/perimeter";
import { distance, local } from "../src/survey";

test("the median lamps follow the grade, leaving the zebra and both carriageways clear", () => {
  const nav = navigation();
  expect(medianLights.length).toBeGreaterThan(80);
  for (const f of medianLights) {
    const height = f.floor + lampHeight;
    const elsewhere = medianLights.filter((o) => o !== f);
    expect(Math.min(...elsewhere.map((o) => distance(o, f)))).toBeGreaterThan(20);
    expect(nav.air(f.x, f.z, height + 0.48)).toBe(true);
    expect(nav.walk(f.x, f.z)).toBe(false);
    for (const s of [-1, 1]) {
      const p = local(f, 0, s * lampReach);
      expect(nav.air(p.x, p.z, height + 0.48)).toBe(true);
      expect(nav.air(p.x, p.z, height - 0.18)).toBe(false);
      expect(nav.air(p.x, p.z, height - 3.15)).toBe(true);
      expect(nav.landing(p.x, p.z, height + 1)).toBe(false);
    }
  }
  for (let k = -12; k <= 12; k += 0.25) {
    const p = local(crossing, 7.54, k);
    expect(nav.walk(p.x, p.z, 0.46)).toBe(true);
  }
});

test("the complete outer footways and roundabouts are inside the flight boundary", () => {
  const nav = navigation();
  for (const arm of arms.slice(0, 4)) {
    for (const f of arm.path) {
      const p = local(f, 0, arm.verge(f.at, 1).walk + 2.47);
      expect(nav.air(p.x, p.z, 90)).toBe(true);
    }
    const mid = arm.pointAt(arm.length / 2);
    const outside = local(mid, 0, arm.verge(mid.at, 1).walk + 5.7);
    expect(nav.air(outside.x, outside.z, 90)).toBe(false);
    const r = islands[arm.start]! + 12.68;
    for (let i = 0; i < 72; i++) {
      const p = local(
        arm.path[0]!,
        r * Math.sin((Math.PI * i) / 36),
        r * Math.cos((Math.PI * i) / 36),
      );
      expect(nav.air(p.x, p.z, 90)).toBe(true);
    }
  }
});

test("each paired light still has its shaded lens when seen from above or far down the road", async () => {
  const source = await Bun.file(
    new URL("../src/assets/architecture.glb", import.meta.url),
  ).arrayBuffer();
  const model = new Model();
  streetLights(model);
  const { root, triangles, update } = model.build(
    await readComponents(source),
    new T.MeshBasicMaterial(),
  );
  expect(triangles).toBeLessThan(medianLights.length * 400);
  for (const aerial of [false, true]) {
    update(new T.Vector3(1500, 130, 0), true, aerial);
    let count = 0;
    for (const part of root.children) {
      if (!part.visible || !(part instanceof T.InstancedMesh)) continue;
      const kinds = part.geometry.getAttribute("illustration");
      for (let i = 0; i < part.count; i++) if (kinds.getW(i) === Finish.Light) count++;
    }
    expect(count).toBe(2 * medianLights.length);
  }
});
