import { test, expect } from "bun:test";
import * as T from "three";
import { ground, project, projection, azimuth, tilt, px } from "../src/survey";
import { places } from "../src/places";
import { support } from "../src/landform";

test("pins, inverse picks and headings follow the orthographic camera through a full orbit", () => {
  const c = new T.OrthographicCamera(-86, 86, 55, -55, 0.5, 3500);
  const u = 2135,
    v = 1720;
  for (const elevation of [-0.17, 0, 0.2, Math.PI / 2 - tilt]) {
    for (let i = -8; i < 8; i++) {
      const turn = (i * Math.PI) / 8;
      const axes = projection(turn, elevation);
      const a = azimuth + turn,
        t = tilt + elevation;
      const target = axes.ground(u, v);
      c.position.set(
        target.x + 1400 * Math.sin(a) * Math.cos(t),
        1400 * Math.sin(t),
        target.z + 1400 * Math.cos(a) * Math.cos(t),
      );
      c.up.set(-Math.sin(a) * Math.sin(t), Math.cos(t), -Math.cos(a) * Math.sin(t));
      c.lookAt(target.x, 0, target.z);
      c.updateMatrixWorld();
      for (const p of places) {
        const { x, z } = p.marker,
          y = support(x, z) + p.height;
        const [s, r] = axes.project(x, z, y);
        const point = new T.Vector3(x, y, z).project(c);
        const q = axes.ground(s, r, y);
        expect(s - u).toBeCloseTo(point.x * 86 * px, 6);
        expect(r - v).toBeCloseTo(-point.y * 55 * px, 6);
        expect(Math.hypot(q.x - x, q.z - z)).toBeLessThan(1e-8);
        const yaw = p.spawn.yaw;
        const front = new T.Vector3(x - Math.sin(yaw), y, z - Math.cos(yaw)).project(c);
        const expected = Math.atan2((front.x - point.x) * 86, (front.y - point.y) * 55);
        expect(Math.cos(expected - axes.heading(yaw))).toBeCloseTo(1, 7);
        if (turn === 0 && elevation === 0) {
          expect([s, r]).toEqual(project(x, z, y));
          expect(q).toEqual(ground(s, r, y));
        }
      }
    }
  }
});
