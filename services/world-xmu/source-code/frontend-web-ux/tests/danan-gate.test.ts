import { expect, spyOn, test } from "bun:test";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Campus } from "../src/pages/home/campus";
import { dananBus } from "../src/pages/home/danan-bus";
import { gateDetails, rim } from "../src/pages/home/danan-details";
import { dananGate } from "../src/pages/home/danan-gate";
import { entrances } from "../src/pages/home/entrances";
import { Game } from "../src/pages/home/game";
import { streetDetails } from "../src/pages/home/street-details";

test("the opening keeps Danan signs, footings and collisions without rebuilding the GLB profiles", () => {
  const gate = new Campus(new T.Scene(), new Game());
  gate.lot = "大南校门";
  const add = spyOn(Campus.prototype, "add");
  try {
    dananGate(gate);
    dananBus(gate);
    expect(
      add.mock.calls.some(
        ([g]) => g instanceof T.ExtrudeGeometry || g instanceof RoundedBoxGeometry,
      ),
    ).toBe(false);
  } finally {
    add.mockRestore();
  }
  expect(gate.lot).toBe("大南校门");
  expect([gate.ox, gate.oz, gate.axis]).toEqual([0, 0, 0]);
  const feet = gate.scene.children.filter((m) => m instanceof T.InstancedMesh);
  expect(feet.reduce((sum, m) => sum + m.count, 0)).toBe(6);
  const signs = (c: Campus) =>
    c.scene.children
      .filter((m) => m instanceof T.Mesh && m.geometry instanceof T.PlaneGeometry)
      .map((m) => [m.position.toArray(), m.rotation.y]);
  expect(signs(gate)).toHaveLength(16);

  const recorded = new Campus(new T.Scene(), new Game());
  recorded.lot = gate.lot;
  const arches: T.BufferGeometry[] = [];
  const coaches: T.BufferGeometry[] = [];
  recorded.scene.userData.recordLot = (_: string, finish: string, shape: T.BufferGeometry) => {
    if (finish === "gate0" && shape instanceof T.ExtrudeGeometry) arches.push(shape);
    if (finish === "vehicle" && shape instanceof RoundedBoxGeometry) coaches.push(shape);
  };
  entrances(recorded, true);
  dananBus(recorded);
  expect(arches).toHaveLength(3);
  expect(coaches).toHaveLength(24);
  expect(new Set(coaches).size).toBe(2);
  expect(signs(recorded)).toEqual(signs(gate));
  expect(recorded.game.obstacles).toEqual(gate.game.obstacles);
});

test("the district adds both other gates and batches bike wheels with the speed signs", () => {
  const full = new Campus(new T.Scene(), new Game());
  const lots = new Set<string>();
  full.scene.userData.recordLot = (lot: string) => lots.add(lot);
  full.lot = "大南校门";
  entrances(full);
  expect([...lots]).toEqual(["大南校门", "群贤校门", "白城校门"]);
  const opening = new Campus(new T.Scene(), new Game());
  const district = new Campus(new T.Scene(), new Game());
  gateDetails(opening);
  streetDetails(district);
  expect(opening.bins.get(rim)).toHaveLength(2);
  expect(district.bins.get(rim)?.slice(0, 2)).toEqual(opening.bins.get(rim));
  expect(district.bins.get(rim)).toHaveLength(2 + 21 * 5);
});
