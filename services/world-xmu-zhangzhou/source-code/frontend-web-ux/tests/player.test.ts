import { expect, test } from "bun:test";
import { Box3, SkinnedMesh, Vector3 } from "three";
import { Journey, neutral } from "../src/journey";
import { Navigation } from "../src/navigation";
import { Land, decode } from "../src/land";
import { FollowCamera } from "../src/perspective";
import { places, origin } from "../src/places";
import { plantings } from "../src/plantings";
import { playerModel } from "../src/player";
import { grip, pedal, steering } from "../src/cycle-pose";
const data = (key: string) =>
  Bun.file(new URL("../src/assets/" + key, import.meta.url)).arrayBuffer();
const land = new Land(decode(await data("land.bin")));
const nav = new Navigation(land, plantings(land, 517));

test("all 15 stops allow a third-person arrival without changing the saved lens or position", () => {
  const j = new Journey(nav),
    cam = new FollowCamera();
  for (const p of places) {
    expect(j.moveTo(p)).toBeTrue();
    cam.reset();
    const saved = j.serialize();
    const v = cam.view(j, 0);
    expect(v, p.name).not.toBe(j.eye);
    expect(Math.hypot(v.x - j.eye.x, v.z - j.eye.z)).toBeGreaterThan(1.5);
    expect(nav.cameraClear(v.x, v.y, v.z), p.id).toBeTrue();
    expect(j.serialize()).toBe(saved);
  }
});
test("wall pull-in uses real column heights and releases back to a sleeping camera", () => {
  const j = new Journey(nav),
    cam = new FollowCamera();
  // The central library wall ends at z = 0.84 m. Look away from it.
  expect(j.moveTo({ x: 0, z: 1.64 }, Math.PI, 0)).toBeTrue();
  expect(cam.view(j, 0)).toBe(j.eye);
  j.look(Math.PI, 0);
  for (let i = 1; i <= 45; i++) {
    const v = cam.view(j, i / 30);
    expect(nav.cameraClear(v.x, v.y, v.z)).toBeTrue();
  }
  expect(cam.settling).toBeFalse();
  expect(cam.view(j, 2).z).toBeGreaterThan(j.eye.z + 3);
  expect(nav.cameraClear(0, 1, 0)).toBeFalse();
  expect(nav.cameraClear(0, 58, 0)).toBeTrue();
});
test("panning around a stationary figure and strafing do not share the same heading", () => {
  const j = new Journey(nav);
  j.look(1.02, 0);
  expect(j.heading).toBeCloseTo(origin.yaw);
  for (let i = 0; i < 30; i++) j.tick({ ...neutral(), right: 1 });
  expect(j.heading).toBeCloseTo(j.eye.yaw + Math.PI / 2, 2);
  const recovered = new Journey(nav);
  expect(recovered.restore(j.serialize())).toBeTrue();
  expect(recovered.heading).toBeCloseTo(recovered.eye.yaw);
});
for (const suit of ["egret", "lanyu"]) {
  test(
    suit + " rig follows pedals and steering, stands at grade, and finishes its landing",
    async () => {
      const player = await playerModel(await data(suit + ".glb"));
      const j = new Journey(nav);
      const root = player.root;
      let calls = 0;
      root.traverse((o) => {
        if (o instanceof SkinnedMesh) calls++;
      });
      expect(calls).toBeGreaterThanOrEqual(1);
      expect(calls).toBeLessThanOrEqual(4);
      const position = (name: string) =>
        root.worldToLocal(root.getObjectByName(name)!.getWorldPosition(new Vector3()));
      expect(player.update(j, 0)).toBe("Idle");
      // A rendered frame updates the skeleton and bindMatrixInverse together.
      // Do the same on both sides of the first/last contact comparison.
      root.updateMatrixWorld(true);
      const start = new Box3().setFromObject(root.children[0]!, true);
      expect(start.min.y).toBeGreaterThanOrEqual(0);
      expect(start.min.y).toBeLessThan(0.02);
      expect(start.max.y).toBeGreaterThan(1.77);
      j.ride();
      for (let i = 0; i < 84; i++) {
        j.tick({ ...neutral(), forward: 1, right: i < 13 ? 0 : i < 44 ? 1 : -1 });
        expect(player.update(j, (i + 1) / 60)).toBe("Bike");
        root.updateMatrixWorld(true);
        for (const side of [-1, 1]) {
          const suffix = side < 0 ? "L" : "R";
          const ankle = pedal(side, j.crankAngle, new Vector3()).add(new Vector3(0, 0.116, 0.065));
          const wrist = grip(side, steering(j), new Vector3()).add(new Vector3(0, 0.012, 0.068));
          expect(position("Boot_" + suffix).distanceTo(ankle)).toBeLessThan(0.003);
          expect(position("Hand_" + suffix).distanceTo(wrist)).toBeLessThan(0.02);
        }
      }
      j.ride();
      expect(player.update(j, 1.5)).toBe("Run");
      j.moveTo(origin);
      j.fly();
      expect(player.update(j, 1.6)).toBe("Hover");
      for (let i = 0; i < 25; i++) j.tick({ ...neutral(), forward: 1 });
      expect(player.update(j, 2.1)).toBe("Glide");
      j.moveTo(origin);
      for (let i = 0; i < 15; i++) expect(player.update(j, 2.2 + i / 30)).toBe("Idle");
      expect(player.settling).toBeFalse();
      root.updateMatrixWorld(true);
      const end = new Box3().setFromObject(root.children[0]!, true);
      expect(end.min.y).toBeCloseTo(start.min.y, 2);
      expect(end.max.y).toBeCloseTo(start.max.y, 1);
    },
  );
}
