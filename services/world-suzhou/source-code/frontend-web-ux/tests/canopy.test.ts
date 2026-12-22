import { expect, test } from "bun:test";
import * as T from "three";
import { Glass } from "../src/finishes";
import { museumGate } from "../src/geography";
import { details } from "../src/museum";
import { museumPoint } from "../src/museum-plan";
import { museumShell } from "../src/museum-shell";
import { Work } from "../src/workshop";

test("rafters extend at least 2 cm above and below both museum gate canopies", () => {
  const shell = new Work(),
    frame = new Work();
  museumShell(shell, true);
  details(frame);
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const roof = shell.finish("surveyed canopy", material);
  const steel = frame.finish("gate frame", material);
  const finish = roof.geometry.getAttribute("finish");
  const down = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
  const axis = new T.Vector3(Math.cos(museumGate.angle), 0, Math.sin(museumGate.angle));
  function section(u: number, v: number) {
    const [x, z] = museumPoint(u, v);
    down.ray.origin.set(x, 9, z);
    const hits = down.intersectObject(roof).filter((hit) => finish.getX(hit.face!.a) === Glass);
    expect(hits).toHaveLength(2);
    const [cap, base] = down.intersectObject(steel);
    if (!cap || !base) throw Error(`Missing rafter at (${u}, ${v})`);
    return {
      top: hits[0]!.point.y,
      bottom: hits[1]!.point.y,
      cap: cap.point.y,
      base: base.point.y,
    };
  }
  try {
    for (const side of [-1, 1]) {
      // Crossing the middle of the glazing locates both edges of each
      // rafter independently of its width and the spacing between bays.
      const { top, bottom } = section(0, side * 3.5);
      const [x, z] = museumPoint(-6, side * 3.5);
      const across = new T.Raycaster(new T.Vector3(x, (top + bottom) / 2, z), axis, 0, 12);
      const edges = across.intersectObject(steel);
      expect(edges).toHaveLength(18);
      for (let i = 0; i < edges.length; i += 2) {
        const u = (edges[i]!.distance + edges[i + 1]!.distance) / 2 - 6;
        // The surveyed roof pitches differ slightly. The street side used
        // to bury the rafter tops in the glass near the drip edge.
        for (const v of [2.68, 3.5, 4.7]) {
          const rafter = section(u, side * v);
          expect(rafter.cap - rafter.top).toBeGreaterThanOrEqual(0.02);
          expect(rafter.bottom - rafter.base).toBeGreaterThanOrEqual(0.02);
        }
      }
    }
  } finally {
    roof.geometry.dispose();
    steel.geometry.dispose();
    material.dispose();
  }
});
