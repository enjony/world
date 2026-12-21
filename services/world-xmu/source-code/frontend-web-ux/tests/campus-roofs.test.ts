import { test, expect } from "bun:test";
import * as T from "three";
import survey from "../../../data/survey/xmu-map/roofs.json" with { type: "json" };
import { Campus } from "../src/pages/home/campus";
import { buildings } from "../src/pages/home/architecture";
import { Game } from "../src/pages/home/game";
import { roofMap } from "../src/pages/home/blender-buildings";
import { map, span, inside } from "../src/pages/home/geography";
import { terrainHeight } from "../src/pages/home/relief";
import { rampSections, rampVertex } from "../src/pages/home/baicheng-ramps";

for (const high of [true, false]) {
  test(
    "every replacement roof supports a parachute, local restore and takeoff, high=" + high,
    () => {
      const ids = Object.values(survey).flat();
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.length).toBeGreaterThanOrEqual(126);
      const roofs = roofMap(),
        g = new Game();
      const c = new Campus(new T.Scene(), g, high);
      c.sign = () => {};
      buildings(c);
      // Only index the authored replacement meshes. A stale GLB underneath
      // must not be able to pass this test if a new roof was omitted.
      const mat = new T.MeshBasicMaterial();
      for (const [shape, items] of c.bins) {
        const drawn = items.filter((o) => o.rooftop);
        if (!drawn.length) continue;
        const mesh = new T.InstancedMesh(shape, mat, drawn.length);
        drawn.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
        roofs.index(mesh);
      }
      g.roofSurface = roofs.surfaces.height;
      g.roofHeight = roofs.height;
      const misses: number[] = [];
      for (const id of ids) {
        const [, h, ring] = map.buildings.find(([key]) => key === id)!;
        const bounds = span(ring);
        const base = terrainHeight(bounds.x, bounds.z);
        let reached = false;
        for (let i = 0; i < 81; i++) {
          const x = bounds.x + (((i % 9) - 4) * bounds.w) / 12,
            z = bounds.z + ((Math.floor(i / 9) - 4) * bounds.d) / 12;
          if (!inside(ring, x, z)) continue;
          const y = g.roofSurface(x, z, true);
          if (y === undefined || y < base + h - 0.2) continue;
          g.reset();
          g.restore({ ...g.snapshot(), player: { x, z, yaw: 0 }, view: 0, flightY: y + 22 });
          g.toggleFlight();
          if (!g.approachingRoof) continue;
          for (let k = 0; k < 40; k++) g.tick(1 / 60, 0, 0, true, false);
          expect(g.falling && !g.biking && g.canopy > 0).toBe(true);
          g.restore(g.snapshot());
          for (let k = 0; k < 1300 && !g.onRoof; k++) g.tick(1 / 60, 0, 0, true, false);
          expect(g.onRoof).toBe(true);
          expect(g.height).toBeCloseTo(g.roofSurface(g.player.x, g.player.z)!, 4);
          const landed = g.snapshot();
          g.restore(landed);
          expect(g.snapshot()).toEqual(landed);
          const start = g.height;
          g.toggleFlight();
          for (let k = 0; k < 180; k++) g.tick(1 / 60, 0, 0, true, false);
          expect(g.flying && g.height > start + 12).toBe(true);
          reached = true;
          break;
        }
        if (!reached) misses.push(id);
      }
      expect(misses).toEqual([]);
    },
    15000,
  );
}

test("Baicheng slips descend from the viaduct to the crossfall of both receiving roads", () => {
  for (const south of [true, false]) {
    const sections = rampSections(south);
    expect(sections[0]!.h).toBeCloseTo(14.891, 3);
    expect(sections.at(-1)!.end).toBeCloseTo(0, 4);
    let worst = 0;
    for (const [i, s] of sections.entries()) {
      if (i) {
        const prev = sections[i - 1]!;
        expect(s.h).toBeLessThanOrEqual(prev.h + 0.001);
        worst = Math.max(worst, (prev.h - s.h) / (s.s - prev.s));
      }
      for (const t of [0, 0.5, 1]) {
        const [x, y, z] = rampVertex(s, t);
        const floor = terrainHeight(x, z) - 0.026;
        expect(y).toBeGreaterThanOrEqual(floor - 0.001);
        if (i === sections.length - 1) expect(y).toBeCloseTo(floor, 4);
      }
    }
    expect(worst).toBeLessThan(0.13);
  }
});
