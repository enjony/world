import { expect, test } from "bun:test";
import { InstancedMesh, Vector3 } from "three";
import type { Light } from "../src/light";
import { canFollow } from "../src/footpath";
import { navigation } from "../src/navigation";
import { plantSchedule } from "../src/planting";
import { arc } from "../src/survey";
import * as forms from "../src/shade-trees";
import { garden } from "../src/trees";

test("palm tiers keep the same anchored fans, hanging tips and outward faces", () => {
  let previous = new Set<number>();
  for (const tier of [2, 1, 0] as const) {
    const palm = forms.palmTree(tier);
    const pos = palm.getAttribute("position"),
      tags = palm.getAttribute("botany");
    const normal = palm.getAttribute("normal"),
      uv = palm.getAttribute("uv");
    const index = palm.getIndex()!;
    expect(index.count / 3).toBeLessThanOrEqual([94, 462, 1628][tier]!);
    const roots = new Set<number>();
    let low = Infinity,
      high = 0;
    for (let i = 0; i < pos.count; i++) {
      if (tags.getX(i) !== 3) continue;
      if (uv.getY(i) === 0) {
        expect(tags.getZ(i)).toBe(0);
        roots.add(pos.getY(i));
      }
      if (uv.getY(i) === 1) {
        high = Math.max(high, pos.getY(i));
        low = Math.min(low, pos.getY(i));
      }
    }
    expect(low).toBeLessThan(0.61);
    expect(high).toBeGreaterThan(1.15);
    expect(roots.size).toBeGreaterThanOrEqual(12);
    if (tier < 2) for (const h of roots) expect(previous.has(h)).toBe(true);
    previous = roots;
    const point = (i: number) => new Vector3().fromBufferAttribute(pos, i);
    const facing = (i: number) => new Vector3().fromBufferAttribute(normal, i);
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i),
        b = index.getX(i + 1),
        c = index.getX(i + 2);
      if (tags.getX(a) !== 3) continue;
      const cross = point(b)
        .sub(point(a))
        .cross(point(c).sub(point(a)));
      expect(cross.dot(facing(a).add(facing(b)).add(facing(c)))).toBeGreaterThan(0);
    }
  }
});

test("walking the palm avenue preserves the surveyed map and all instance transforms", async () => {
  const plan = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();
  for (const small of [true, false]) {
    const plants = garden({ uniforms: {} } as Light, plan, small);
    const batch = plants.root.getObjectByName("palm/0/0") as InstancedMesh;
    const positions = batch.instanceMatrix.array.slice();
    const eye = new Vector3(-13, 1.69, 36);
    plants.update(eye, true);
    const map = batch.geometry;
    plants.prepare(forms);
    plants.update(eye, false);
    const close = batch.geometry;
    expect(close).not.toBe(map);
    plants.update(new Vector3(20, 1.69, 224), false);
    expect(batch.geometry.getIndex()!.count).toBeLessThan(close.getIndex()!.count);
    plants.update(eye, true);
    expect(batch.geometry).toBe(map);
    plants.update(eye, false);
    expect(batch.geometry).toBe(close);
    expect(batch.instanceMatrix.array).toEqual(positions);
  }
});

test("A3 has two ranks of palms with open stairs, cycle paths and portico paving", async () => {
  const plan = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();
  const { plants, obstacles } = plantSchedule(plan);
  const nav = navigation(obstacles);
  const palms = plants.filter((p) => p.type === "palm" && Math.abs(p.x) < 56);
  const steps = palms.filter((p) => Math.abs(p.z - arc(p.x) - 29.5) < 0.5);
  const lawn = palms.filter((p) => Math.abs(p.z - arc(p.x) - 14.9) < 0.5);
  expect(lawn).toHaveLength(12);
  for (const p of lawn) {
    expect(Math.abs(p.x)).toBeGreaterThan(19.6);
    expect(p.size).toBeGreaterThan(9);
  }
  for (const sign of [-1, 1]) {
    const row = steps.filter((p) => p.x * sign > 0).sort((a, b) => sign * (a.x - b.x));
    expect(row).toHaveLength(7);
    expect(Math.abs(row[0]!.x)).toBeLessThan(14);
    for (const [i, p] of row.entries()) {
      expect(Math.abs(p.x) - p.width).toBeGreaterThan(9.765);
      if (i) expect(Math.abs(p.x - row[i - 1]!.x)).toBeGreaterThan(6);
    }
    const x = sign * 9.7;
    expect(canFollow(nav, { x, z: 10 }, { x, z: 42 }, 0.46)).toBe(true);
  }
  for (const p of [...steps, ...lawn]) {
    expect(nav.walk(p.x, p.z)).toBe(false);
    expect(nav.landing(p.x, p.z, 18)).toBe(false);
  }
  for (let x = -55; x <= 55; x += 0.25) {
    for (const d of [27.9, 30.5]) expect(nav.walk(x, arc(x) + d, 0.46)).toBe(true);
  }

  // Measure the actual rest geometry at all three walking tiers. Leave
  // headroom for the hanging tips and a clear band above the crowns.
  for (const tier of [0, 1, 2] as const) {
    const shape = forms.palmTree(tier);
    const pos = shape.getAttribute("position");
    const tags = shape.getAttribute("botany");
    let low = Infinity,
      high = 0;
    for (let i = 0; i < pos.count; i++) {
      if (tags.getX(i) !== 3) continue;
      low = Math.min(low, pos.getY(i));
      high = Math.max(high, pos.getY(i));
    }
    for (const p of steps) {
      expect(p.size * low).toBeGreaterThan(2.2);
      expect(p.size * high).toBeLessThan(7);
    }
  }
});
