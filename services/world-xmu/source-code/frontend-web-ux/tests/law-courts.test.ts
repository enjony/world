import { test, expect } from "bun:test";
import { Scene, TorusGeometry } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { atLaw, lawYard, lawCourts } from "../src/pages/home/law-courts-plan";
import { lawBasketball } from "../src/pages/home/law-courts";
import { terrainHeight } from "../src/pages/home/relief";
import { inside, type Outline } from "../src/pages/home/geography";
import osm from "../../../data/osm/recreation.json" with { type: "json" };

for (const high of [false, true])
  test(
    "Law basketball view has four rims, two level courts and a graded road connection, high=" +
      high,
    () => {
      const c = new Campus(new Scene(), new Game(), high);
      lawBasketball(c);
      expect(c.game.areas.find((a) => a.name === lawCourts.name)?.outline).toEqual(lawYard);
      expect(lawCourts.note).toContain("复原");
      const rims = Array.from(c.bins.entries())
        .filter(([shape]) => shape instanceof TorusGeometry)
        .flatMap(([, list]) => list.map((o) => o.matrix.elements));
      expect(rims.length).toBe(4);
      const footprint = osm.pitch.w424890139.outer[0] as Outline;
      for (const u of [-7.78, 7.78]) {
        expect(inside(footprint, ...atLaw(u, 0))).toBe(true);
        for (const s of [-1, 1]) {
          const [x, z] = atLaw(u, s * (10.86 - 1.575));
          const rim = rims.find((m) => Math.hypot(m[12]! - x, m[14]! - z) < 0.01);
          expect(rim?.[13]).toBeCloseTo(terrainHeight(x, z) + 0.032 + 3.05, 1);
          expect(c.game.solid(...atLaw(u, s * 11.48), 0.36)).toBe(true);
        }
      }
      for (let u = -15.5; u <= 15.5; u += 0.5)
        for (let v = -12.32; v <= 12.32; v += 0.5) {
          const [x, z] = atLaw(u, v);
          expect(terrainHeight(x, z)).toBeCloseTo(21, 2);
          if (Math.abs(v) < 10.8) expect(c.game.solid(x, z, 0.36)).toBe(false);
        }
      for (let z = 334; z <= 358; z += 2) {
        let y = terrainHeight(308, z);
        for (let x = 309; x <= 320; x++) {
          const h = terrainHeight(x, z);
          expect(Math.abs(h - y)).toBeLessThan(0.36);
          y = h;
        }
      }
      expect(Math.abs(terrainHeight(354.8, 334.3) - 21)).toBeLessThan(0.12);
    },
  );
