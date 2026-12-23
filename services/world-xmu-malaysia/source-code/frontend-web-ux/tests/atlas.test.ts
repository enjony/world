import { test, expect } from "bun:test";
import * as T from "three";
import { ground, project, projection, azimuth, tilt, px } from "../src/survey";
import { places } from "../src/places";
import { support } from "../src/landform";
import { Atlas } from "../src/atlas";
import { navigation } from "../src/navigation";
import { Explorer } from "../src/player";

test("panning and tilting stop waking the renderer at map limits and resume in reverse", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { configurable: true, value: new EventTarget() });
  try {
    let wakes = 0;
    const atlas = new Atlas(new Map(), new Explorer(navigation()), () => wakes++);
    expect(atlas.pan(3000, 0)).toBe(true);
    // Pan to the limits of the extended survey in world metres.
    const corner = ground(atlas.view.u, atlas.view.v);
    expect(corner.x).toBeCloseTo(-1490);
    expect(corner.z).toBeCloseTo(1190);
    atlas.dirty = false;
    expect(atlas.pan(5, 0)).toBe(false);
    expect(atlas.dirty).toBe(false);
    expect(wakes).toBe(1);
    expect(atlas.pan(-5, 0)).toBe(true);
    expect(wakes).toBe(2);
    atlas.restore({ ...atlas.view, elevation: Math.PI / 2 - tilt });
    atlas.dirty = false;
    atlas.orbit(0, 0.5, 100, 100);
    expect(atlas.dirty).toBe(false);
    expect(wakes).toBe(3);
  } finally {
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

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
