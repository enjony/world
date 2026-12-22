import { expect, test } from "bun:test";
import { Game } from "../src/pages/home/game";
import { tunnelYaw, tunnelZ, tunnelFloor } from "../src/pages/home/relief";
import { isSaveData } from "../../backend-service/save";

for (const direction of [1, -1]) {
  test(
    "a bike crosses Furong Tunnel, stays under Lingyun and resumes its cockpit " + direction,
    () => {
      const g = new Game();
      const x = direction > 0 ? -210 : 817;
      const yaw = direction > 0 ? Math.PI / 2 - tunnelYaw : -Math.PI / 2 - tunnelYaw;
      expect(g.teleport({ x, z: tunnelZ(x) }, yaw)).toBe(true);
      g.toggleBike();
      g.firstPerson = true;
      let resumed = false;
      for (let i = 0; i < 2000; i++) {
        g.tick(1 / 60, 0, 1, true, false);
        if (Math.abs(g.player.x - 187) < 5 && !resumed) {
          expect(g.underground).toBe(true);
          expect(g.toggleFlight()).toContain("隧道");
          const save = g.snapshot();
          expect(isSaveData(save)).toBe(true);
          g.restore(save);
          expect(g.snapshot()).toEqual(save);
          expect(g.biking && g.firstPerson && g.underground).toBe(true);
          expect(g.height).toBe(tunnelFloor);
          g.toggleBike();
          expect(g.snapshot().biking || g.snapshot().firstPerson).toBeFalsy();
          g.toggleBike();
          resumed = true;
        }
        if (direction > 0 ? g.player.x >= 816 : g.player.x <= -209) break;
      }
      expect(resumed && g.biking).toBe(true);
      expect(g.underground || g.boating || g.flying).toBe(false);
      expect(direction * (g.player.x - x)).toBeGreaterThan(1025);
    },
  );
}

test("the tunnel walls constrain a boosted bike and cars still stop at the portal", () => {
  const g = new Game();
  g.teleport({ x: 187 - 20, z: tunnelZ(167) }, 0);
  g.toggleBike();
  for (let i = 0; i < 90; i++) g.tick(1 / 60, 0, 1, true, false);
  expect(g.underground && g.biking).toBe(true);
  expect(Math.abs(g.player.z - tunnelZ(g.player.x))).toBeLessThan(3.58);
  // The tunnel slopes diagonally across the map. A due-north stick has
  // a small component along the wall, so the rider can still drift east.
  expect(g.speed).toBeCloseTo(39 * Math.sin(tunnelYaw), 2);
  expect(Math.abs(g.player.z - 0.78 - tunnelZ(g.player.x))).toBeLessThan(3.55);
  g.reset();
  g.teleport({ x: 167, z: tunnelZ(167) }, -tunnelYaw);
  g.toggleBike();
  for (let i = 0; i < 90; i++) g.tick(1 / 60, 0, 1, true, false);
  const stop = { ...g.player };
  for (let i = 0; i < 60; i++) {
    g.tick(1 / 60, 0, 1, true, false);
    expect(g.speed).toBe(0);
    expect(g.boosted).toBe(false);
    expect(g.player.z).toBe(stop.z);
  }
  for (let i = 0; i < 60; i++) g.tick(1 / 60, 1, 0.25, true, false);
  expect(g.player.x - stop.x).toBeGreaterThan(12);
  expect(g.underground && g.biking && g.boosted).toBe(true);
  expect(Math.abs(g.player.z - tunnelZ(g.player.x))).toBeLessThan(3.58);
  expect(g.speed).toBeGreaterThan(20);
  g.reset();
  g.interact();
  expect(g.driving).toBe(true);
  g.teleport({ x: -210, z: tunnelZ(-210) }, Math.PI / 2 - tunnelYaw);
  for (let i = 0; i < 180; i++) g.tick(1 / 60, 0, 1, false, false);
  expect(g.car.x).toBeLessThan(-198.4);
});
