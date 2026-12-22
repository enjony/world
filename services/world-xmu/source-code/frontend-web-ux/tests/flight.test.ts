import { terrainHeight } from "../src/pages/home/relief";
import { test, expect } from "bun:test";
import { bounds } from "../../backend-service/landmarks";
import { Game, distance } from "../src/pages/home/game";
import { flightCeiling, isSaveData, orbitLimit } from "../../backend-service/save";
import { tunnelZ } from "../src/pages/home/relief";

function advance(g: Game, seconds: number, forward = 0, vertical = 0) {
  for (let n = 0; n < 60 * seconds; n++) g.tick(1 / 60, 0, forward, true, false, vertical);
}
test("flight stays above roofs, holds position, respects the ceiling and avoids false stamps", () => {
  const g = new Game();
  const start = { ...g.player };
  g.view = 0;
  g.obstacles.push({ x: start.x, z: start.z - 14, w: 30, d: 16, height: 49 });
  g.toggleFlight();
  advance(g, 1.5);
  expect(g.height).toBeGreaterThan(16);
  advance(g, 0.3, 1);
  expect(distance(g.player, start)).toBeLessThan(6);
  advance(g, 2, 0, 1);
  advance(g, 0.1, 1);
  advance(g, 3, 0, -1);
  expect(g.height).toBeGreaterThan(49);
  const hover = g.snapshot();
  advance(g, 1);
  expect(g.snapshot()).toEqual(hover);
  advance(g, 15, 0, 1);
  expect(g.height).toBe(flightCeiling);
  expect(g.visited.size).toBe(0);
  g.toggleFlight();
  expect(g.falling).toBe(true);
  advance(g, 1);
  expect(g.height).toBeLessThan(flightCeiling);
  expect(g.height).toBeGreaterThan(flightCeiling - 20);
  advance(g, 28);
  expect(g.flying).toBe(false);
  expect(g.solid(g.player.x, g.player.z, 0.34)).toBe(false);
});

for (const mode of ["jet", "wing"]) {
  test(mode + " flies under power and deploys the canopy only for a soft landing", () => {
    const g = new Game();
    const y = g.height;
    if (mode === "wing") g.toggleBike();
    g.toggleFlight();
    expect(g.height).toBe(y);
    advance(g, 0.2);
    expect(g.height).toBeGreaterThan(y);
    expect(g.height).toBeLessThan(y + 1.2);
    expect(g.canopy).toBe(0);
    advance(g, 1.5);
    const top = g.height;
    expect(top - y).toBeGreaterThan(16);
    expect(g.canopy).toBe(0);
    const hovered = new Game();
    hovered.restore(g.snapshot());
    expect(hovered.canopy).toBe(0);
    g.toggleFlight();
    expect(g.height).toBe(top);
    expect(g.falling).toBe(true);
    expect(g.canopy).toBe(0);
    advance(g, 0.45);
    expect(g.canopy).toBeCloseTo(0.5, 2);
    expect(g.height).toBeCloseTo(top - 0.5 * 9.81 * 0.45 ** 2, 2);
    const saved = g.snapshot();
    expect(isSaveData(saved)).toBe(true);
    const restored = new Game();
    restored.restore(saved);
    expect(restored.snapshot()).toEqual(saved);
    expect(restored.canopy).toBeCloseTo(g.canopy);
    expect(restored.biking).toBe(false);
    expect(restored.toggleBike()).toContain("重新腾云");
    expect(saved.biking).toBeUndefined();
    expect(saved.resumeWing).toBe(mode === "wing" ? true : undefined);
    const old = new Game();
    const legacy = {
      ...saved,
      canopyProgress: undefined,
      resumeWing: undefined,
      biking: mode === "wing",
    };
    expect(isSaveData(legacy)).toBe(true);
    old.restore(legacy);
    expect(old.biking).toBe(false);
    expect(old.falling && old.canopy === 1).toBe(true);
    old.toggleFlight();
    expect(old.biking).toBe(mode === "wing");
    expect(isSaveData({ ...saved, resumeWing: true, biking: true })).toBe(false);
    expect(isSaveData({ ...hovered.snapshot(), resumeWing: true })).toBe(false);
    for (const v of [-0.01, 1.1, Infinity, NaN])
      expect(isSaveData({ ...saved, canopyProgress: v })).toBe(false);
    expect(isSaveData({ ...hovered.snapshot(), canopyProgress: 1 })).toBe(false);

    let last = restored.height,
      peak = 0,
      frames = 0;
    while (restored.flying && frames < 300) {
      advance(restored, 1 / 60);
      frames++;
      const rate = (last - restored.height) * 60;
      expect(rate).toBeGreaterThanOrEqual(0);
      peak = Math.max(peak, rate);
      if (restored.height - y < 0.15) expect(rate).toBeLessThan(1.7);
      last = restored.height;
    }
    expect(peak).toBeGreaterThan(7);
    expect(peak).toBeLessThan(8);
    expect(frames).toBeGreaterThan(150);
    expect(restored.flying).toBe(false);
    expect(restored.biking).toBe(false);
    expect(restored.height).toBe(y);
    expect(restored.canopy).toBe(1);
    advance(restored, 0.38);
    expect(restored.canopy).toBeCloseTo(0.5, 1);
    advance(restored, 0.4);
    expect(restored.canopy).toBe(0);
  });
}

test("switching power, manual descent and aborting a landing never equip a glider", () => {
  const g = new Game();
  g.toggleFlight();
  advance(g, 1.8);
  for (const wing of [true, false, true]) {
    g.toggleBike();
    advance(g, 0.12, 0, -1);
    expect(g.biking).toBe(wing);
    expect(g.canopy).toBe(0);
  }
  g.toggleFlight();
  advance(g, 0.5);
  expect(g.canopy).toBeGreaterThan(0);
  g.toggleFlight();
  expect(g.canopy).toBe(0);
  expect(g.biking && g.flying && !g.falling).toBe(true);
  advance(g, 1);
  expect(g.canopy).toBe(0);
  g.toggleFlight();
  advance(g, 0.3);
  g.reset();
  expect(g.canopy).toBe(0);
});

test("a quick double press cancels launch and a go-around below one metre never snaps", () => {
  const g = new Game();
  const y = g.height;
  g.toggleFlight();
  g.toggleFlight();
  expect(g.flying).toBe(false);
  expect(g.canopy).toBe(0);
  g.toggleFlight();
  advance(g, 0.21);
  const saved = g.snapshot();
  expect(isSaveData(saved)).toBe(true);
  const restored = new Game();
  restored.restore(saved);
  expect(restored.snapshot()).toEqual(saved);
  advance(restored, 3, 0, 1);
  expect(restored.height).toBeGreaterThan(100);
  restored.toggleFlight();
  for (let i = 0; i < 1300 && restored.touchdownClearance > 0.8; i++) advance(restored, 1 / 60);
  expect(restored.falling).toBe(true);
  const below = restored.height;
  expect(below - y).toBeLessThan(1);
  const final = new Game();
  final.restore(restored.snapshot());
  expect(final.snapshot()).toEqual(restored.snapshot());
  expect(final.falling).toBe(true);
  final.toggleFlight();
  expect(final.height).toBe(below);
  expect(final.falling).toBe(false);
  advance(final, 1 / 60);
  expect(final.height).toBeGreaterThan(below);
  expect(final.height).toBeLessThan(below + 0.1);
  const climb = new Game();
  climb.restore(final.snapshot());
  expect(climb.snapshot()).toEqual(final.snapshot());
  advance(climb, 1);
  expect(climb.flying && !climb.falling).toBe(true);
  expect(climb.height).toBeGreaterThan(below + 2);
});

test("restoring a climb continues to the same altitude without changing a deliberate hover", () => {
  const g = new Game();
  g.toggleFlight();
  advance(g, 0.7);
  const saved = g.snapshot();
  expect(saved.flightY).toBeGreaterThan(1.8);
  expect(isSaveData(saved)).toBe(true);
  const restored = new Game();
  restored.restore(saved);
  expect(restored.height).toBe(g.height);
  advance(g, 3);
  advance(restored, 3);
  expect(restored.height).toBeCloseTo(g.height, 5);
  expect(restored.height).toBeGreaterThan(16);
  expect(restored.snapshot().launchTarget).toBeUndefined();
  for (const launchTarget of [Infinity, -1, flightCeiling + 1, saved.flightY]) {
    expect(isSaveData({ ...saved, launchTarget })).toBe(false);
  }
  expect(isSaveData({ ...saved, fallSpeed: 0 })).toBe(false);
  const hovering = { ...saved, launchTarget: undefined };
  expect(isSaveData(hovering)).toBe(true);
  restored.restore(hovering);
  advance(restored, 2);
  expect(restored.height).toBe(saved.flightY!);
});

test("a landing above an overhang first glides to clear ground", () => {
  const g = new Game();
  g.toggleFlight();
  advance(g, 2);
  const above = { ...g.player };
  const roof = terrainHeight(above.x, above.z) + 8;
  g.roofHeight = (x, z) => (distance(above, { x, z }) <= 3 ? roof : 0);
  g.toggleFlight();
  expect(g.player).toEqual(above);
  advance(g, 0.1);
  expect(distance(g.player, above)).toBeGreaterThan(0);
  expect(distance(g.player, above)).toBeLessThan(2);
  expect(g.height).toBeGreaterThan(roof);
  advance(g, 5);
  expect(g.flying).toBe(false);
  expect(distance(g.player, above)).toBeGreaterThan(3);
});
test("aerial saves are backward compatible, including above the tunnel and sea", () => {
  const g = new Game();
  const walk = g.snapshot();
  expect(isSaveData(walk)).toBe(true);
  expect(isSaveData({ ...walk, pitch: orbitLimit })).toBe(false);
  g.toggleFlight();
  advance(g, 5, 0, 1);
  g.pitch = orbitLimit;
  g.player.x = 110;
  g.player.z = tunnelZ(110);
  expect(g.underground).toBe(false);
  const saved = g.snapshot();
  expect(isSaveData(saved)).toBe(true);
  expect(isSaveData({ ...saved, flightY: Infinity })).toBe(false);
  expect(isSaveData({ ...saved, driving: true })).toBe(false);
  expect(isSaveData({ ...saved, onOverpass: true })).toBe(false);
  const restored = new Game();
  restored.restore(saved);
  expect(restored.snapshot()).toEqual(saved);
  expect(restored.interact()).toContain("降落");
  restored.toggleFlight();
  expect(restored.underground).toBe(false);
  restored.toggleFlight();
  restored.player.x = -1300;
  restored.player.z = 627;
  restored.toggleFlight();
  expect(restored.falling).toBe(true);
  // A long drop begins under gravity and slows again above the waves.
  const drop = restored.height;
  advance(restored, 1);
  expect(drop - restored.height).toBeLessThan(19);
  expect(restored.falling).toBe(true);
  advance(restored, drop / 19 + 0.5);
  expect(restored.flying).toBe(false);
  expect(restored.boating).toBe(true);
  expect([restored.player.x, restored.player.z]).toEqual([-1300, 627]);
});
test("car, tunnel, map and reset transitions leave only one active travel mode", () => {
  const g = new Game();
  g.interact();
  expect(g.toggleFlight()).toContain("下车");
  expect(g.flying).toBe(false);
  g.reset();
  expect(g.teleport({ x: 0, z: tunnelZ(0) })).toBe(true);
  expect(g.toggleFlight()).toContain("隧道");
  expect(g.flying).toBe(false);
  g.reset();
  g.toggleFlight();
  g.firstPerson = true;
  expect(g.teleport({ x: 0, z: tunnelZ(0) })).toBe(true);
  expect([g.flying, g.firstPerson]).toEqual([false, false]);
  expect(g.underground).toBe(true);
  g.reset();
  g.toggleFlight();
  g.reset();
  expect(g.flying).toBe(false);
});

for (const wing of [false, true]) {
  test(
    (wing ? "wing" : "jet") + " tilts smoothly with actual climb rate, flares and levels out",
    () => {
      const g = new Game();
      if (wing) g.toggleBike();
      g.toggleFlight();
      advance(g, 0.5);
      expect(g.flightTilt).toBeGreaterThan(0.08);
      expect(g.flightTilt).toBeLessThan(0.22);
      advance(g, 2);
      expect(Math.abs(g.flightTilt)).toBeLessThan(0.001);
      const camera = g.pitch;
      advance(g, 1, 0, 1);
      expect(g.flightTilt).toBeGreaterThan(0.15);
      advance(g, 1 / 60, 0, -1);
      expect(g.flightTilt).toBeGreaterThan(0.12);
      advance(g, 0.48, 0, -1);
      expect(g.flightTilt).toBeLessThan(-0.14);
      expect(g.pitch).toBe(camera);
      g.toggleFlight();
      advance(g, 1);
      expect(g.falling).toBe(true);
      expect(g.flightTilt).toBeLessThan(-0.05);
      expect(g.biking || g.boating).toBe(false);
      for (let i = 0; i < 1000 && g.touchdownClearance > 0.16 && g.flying; i++) advance(g, 1 / 60);
      expect(Math.abs(g.flightTilt)).toBeLessThan(0.025);
      advance(g, 1);
      expect(g.flightTilt).toBe(0);
      expect(g.biking || g.flying).toBe(false);
      g.toggleFlight();
      advance(g, 0.4);
      g.reset();
      expect(g.flightTilt).toBe(0);
    },
  );
}

test("a moving pilot glides a short distance and uses a clear landing spot even after reload", () => {
  const g = new Game();
  g.toggleFlight();
  advance(g, 2);
  advance(g, 0.025, 1);
  const p = { ...g.player };
  g.toggleFlight();
  const s = g.snapshot();
  expect(s.approachPoint).toBeDefined();
  expect(distance(s.approachPoint!, p)).toBeGreaterThan(0.3);
  expect(distance(s.approachPoint!, p)).toBeLessThanOrEqual(5);
  const h = new Game();
  h.restore(s);
  advance(h, 7);
  expect(h.flying).toBe(false);
  expect(distance(s.approachPoint!, h.player)).toBeCloseTo(0);
  expect(h.solid(h.player.x, h.player.z, 0.34)).toBe(false);
});

for (const hz of [30, 60, 120]) {
  test(
    "unsteered climbs and glides lead gently, hover and flare stop drift at " + hz + " Hz",
    () => {
      const g = new Game();
      g.player.yaw = g.view = 0;
      const start = { ...g.player };
      const run = (seconds: number, lift = 0) => {
        for (let i = 0; i < hz * seconds; i++) g.tick(1 / hz, 0, 0, false, false, lift);
      };
      g.toggleFlight();
      run(2);
      expect(start.z - g.player.z).toBeGreaterThan(1.5);
      expect(start.z - g.player.z).toBeLessThan(2);
      const hover = { ...g.player };
      run(1);
      expect(g.player).toEqual(hover);
      run(1, 1);
      expect(hover.z - g.player.z).toBeCloseTo(1.87);
      run(1, -1);
      expect(hover.z - g.player.z).toBeCloseTo(3.74);
      run(0.2);
      const top = g.player.z;
      g.toggleFlight();
      const dest = g.snapshot().approachPoint!;
      expect(top - dest.z).toBeGreaterThan(1.5);
      expect(top - dest.z).toBeLessThan(2.5);
      run(1);
      expect(g.player.z).toBeGreaterThan(dest.z + 0.7);
      expect(g.player.z).toBeLessThan(top - 0.2);
      const saved = g.snapshot();
      g.restore(saved);
      for (let i = 0; i < 5 * hz && g.flying && g.touchdownClearance > 1; i++) run(1 / hz);
      expect(g.falling).toBe(true);
      expect(g.player.z).toBeCloseTo(dest.z, 4);
      expect(g.player.x).toBe(start.x);
      run(2);
      expect(g.flying).toBe(false);
      expect(g.player.z).toBeCloseTo(dest.z, 4);
    },
  );
}

test("vertical flight never drifts into a facade or creeps along the ceiling", () => {
  const g = new Game();
  const { x, z } = g.player;
  g.view = g.player.yaw = 0;
  g.obstacles.push({ x, z: z - 1, w: 6, d: 1, height: 31 });
  g.toggleFlight();
  advance(g, 2);
  expect(g.player.z).toBeGreaterThanOrEqual(z - 0.16);
  advance(g, 20, 0, 1);
  const atLimit = { ...g.player };
  expect(g.height).toBe(flightCeiling);
  advance(g, 1, 0, 1);
  expect(g.player).toEqual(atLimit);
});

function approachRoof() {
  const g = new Game();
  g.toggleBike();
  g.toggleFlight();
  advance(g, 2);
  const { x, z } = g.player;
  const y = g.height;
  g.view = g.player.yaw = 0;
  // A low roof across the line of travel, 6.7 m above the level flight path
  // including the pilot's 1.4 m clearance.
  g.roofHeight = (u, v) => (Math.abs(u - x) < 6 && v <= z - 20 ? y + 5.3 : 0);
  return { g, x, y, z };
}

for (const hz of [30, 60, 120]) {
  test("a held stick carries wings and jet across a reachable roof at " + hz + " Hz", () => {
    for (const swap of [false, true]) {
      const { g, x, y, z } = approachRoof();
      for (let i = 0; i < 1.5 * hz; i++) {
        if (swap && i === Math.floor(0.91 * hz)) g.toggleBike();
        const previous = g.height;
        g.tick(1 / hz, 0, 0.72, false, false);
        expect(g.height - previous).toBeLessThanOrEqual(24 / hz + 1e-6);
        expect(g.player.x).toBeCloseTo(x);
        expect(z - g.player.z).toBeCloseTo(((i + 1) * 26 * 0.72) / hz, 4);
        if (g.player.z <= z - 20) expect(g.height).toBeGreaterThanOrEqual(y + 6.7 - 1e-6);
      }
      expect(g.height).toBeCloseTo(y + 6.7);
      expect(g.biking).toBe(!swap);
      const hover = g.snapshot();
      expect(isSaveData(hover)).toBe(true);
      advance(g, 0.4);
      expect(g.snapshot()).toEqual(hover);
    }
  });
}

test("a turn, hover or manual descent immediately cancels a roof approach", () => {
  const { g, z, y } = approachRoof();
  for (let i = 0; i < 39; i++) g.tick(1 / 60, 0, 1, false, false);
  expect(g.height).toBeGreaterThan(y);
  expect(g.player.z).toBeGreaterThan(z - 20);
  const at = g.snapshot();
  advance(g, 0.5);
  expect(g.snapshot()).toEqual(at);
  const restored = new Game();
  restored.roofHeight = g.roofHeight;
  restored.restore(at);
  advance(restored, 0.5);
  expect(restored.snapshot()).toEqual(at);
  g.tick(1 / 60, 0, 1, false, false, -1);
  expect(g.height).toBeCloseTo(at.flightY! - 17 / 60, 5);
  const height = g.height;
  for (let i = 0; i < 25; i++) g.tick(1 / 60, 1, 0, false, false);
  expect(g.height).toBeCloseTo(height, 5);
});

test("the pilot only anticipates roofs on the live course within the campus", () => {
  // A facade too high to clear in time still stops forward movement.
  const { g, y, z } = approachRoof();
  g.roofHeight = (_, v) => (v <= z - 8 ? y + 40 : 0);
  for (let i = 0; i < 17; i++) g.tick(1 / 60, 0, 1, false, false);
  expect(g.height).toBe(y);
  for (let i = 0; i < 10; i++) g.tick(1 / 60, 0, 1, false, false);
  expect(g.player.z).toBeGreaterThan(z - 8);
  expect(g.height).toBeGreaterThan(y);
  expect(g.speed).toBe(0);

  // No probing roofs beyond the world while pressing against its edge.
  const edge = new Game();
  edge.toggleFlight();
  advance(edge, 5, 0, 1);
  edge.view = 0;
  edge.player.z = bounds.north + 0.1;
  edge.roofHeight = (_, v) => {
    expect(v).toBeGreaterThanOrEqual(bounds.north);
    return 0;
  };
  const height = edge.height;
  advance(edge, 0.2, 1);
  expect(edge.player.z).toBe(bounds.north);
  expect(edge.height).toBe(height);
  expect(edge.speed).toBe(0);
});

test("a pending district load cannot steer or raise the pilot toward an unloaded roof", () => {
  const { g, y, z } = approachRoof();
  const gate = z - 15;
  g.canTravel = (p) => p.z >= gate;
  const roof = g.roofHeight!;
  g.roofHeight = (u, v) => {
    expect(v).toBeGreaterThanOrEqual(gate);
    return roof(u, v);
  };
  advance(g, 1, 1);
  expect(g.height).toBe(y);
  expect(g.player.z).toBeGreaterThanOrEqual(gate);
  // The boost helper covers 86 m/s. Refuse the first step outside the gate.
  expect(g.player.z).toBeLessThan(gate + 86 / 60);
  expect(g.speed).toBe(0);
  g.roofHeight = roof;
  g.canTravel = undefined;
  advance(g, 1, 1);
  expect(g.player.z).toBeLessThan(z - 20);
  expect(g.height).toBeCloseTo(y + 6.7);
});

test("boosted sideways flight follows the stick while the rider is still turning", () => {
  const { g, x, y, z } = approachRoof();
  g.view = -Math.PI / 2;
  g.firstPerson = true;
  for (let i = 0; i < 18; i++) {
    const prev = g.height;
    g.tick(1 / 60, 1, 0, true, false);
    expect(g.height - prev).toBeLessThanOrEqual(1.001);
    expect(g.player.x).toBeCloseTo(x, 4);
    expect(z - g.player.z).toBeCloseTo(((i + 1) * 86) / 60, 4);
  }
  expect(g.height).toBeCloseTo(y + 6.7);
});
