import { expect, test } from "bun:test";
import * as T from "three";
import { bicycle } from "../src/bicycle";
import { bridge, bridgePoint, support } from "../src/landform";
import { navigation } from "../src/navigation";
import { Explorer, idle } from "../src/player";
import { arc, foyer } from "../src/survey";

const frame = 1 / 60;
const radius = 0.338;

test("wheels follow signed travel, freewheeling on reversal and at rest", () => {
  const { group, update } = bicycle(new T.MeshBasicMaterial(), false);
  const front = group.getObjectByName("Front wheel")!;
  const rear = group.getObjectByName("Rear wheel")!;
  const cranks = group.getObjectByName("Crankset")!;
  const feet = support(3, 110);
  const eye = { x: 3, z: 110, y: feet + 1.51, yaw: 0, pitch: 0 };
  const rider = { feet, moved: 0, speed: 6, steady: true };
  expect(group.visible).toBe(false);
  update(eye, rider, 0);
  expect(group.visible).toBe(true);
  eye.z -= 0.1;
  rider.moved += 0.1;
  update(eye, rider, frame);
  expect(front.rotation.x).toBeCloseTo(-0.1 / radius, 6);
  expect(rear.rotation.x).toBe(front.rotation.x);
  const phase = cranks.rotation.x;
  expect(phase).toBeLessThan(0);
  for (const pedal of cranks.children) expect(pedal.rotation.x + phase).toBeCloseTo(0, 6);
  eye.z += 0.1;
  rider.moved += 0.1;
  update(eye, rider, 2 * frame);
  expect(front.rotation.x).toBeCloseTo(0, 6);
  eye.x += 0.1;
  rider.moved += 0.1;
  update(eye, rider, 3 * frame);
  rider.speed = 0;
  update(eye, rider, 4 * frame);
  expect(front.rotation.x).toBeCloseTo(0, 6);
  expect(cranks.rotation.x).toBe(phase);
});

test("steering wraps at a full turn, respects reduced motion and resets after a pause", () => {
  for (const steady of [true, false]) {
    const { group, update } = bicycle(new T.MeshBasicMaterial(), true);
    const feet = support(3, 110);
    const eye = { x: 3, z: 110, y: feet + 1.51, yaw: 2 * Math.PI - 0.01, pitch: 0 };
    const rider = { feet, moved: 0, speed: 7, steady };
    update(eye, rider, 0);
    eye.yaw = 0.01;
    update(eye, rider, frame);
    const wheel = group.getObjectByName("Front wheel")!;
    const axle = wheel.getWorldQuaternion(new T.Quaternion());
    expect(new T.Vector3(1, 0, 0).applyQuaternion(axle).z).toBeLessThan(-0.015);
    if (steady) expect(group.rotation.z).toBe(0);
    else expect(group.rotation.z).toBeGreaterThan(0);
    update(eye, rider, 1);
    expect(group.rotation.z).toBe(0);
    expect(wheel.getWorldQuaternion(axle).angleTo(group.quaternion)).toBeCloseTo(0, 6);
  }
});

// Check the entire rolling circle. An axle is above the tread directly
// below it when the tyre is already resting on the next stair nose.
function clearance(hub: T.Vector3, yaw: number) {
  let nearest = Infinity;
  const s = Math.sin(yaw),
    c = Math.cos(yaw);
  for (let i = -128; i <= 128; i++) {
    const a = (i * Math.PI) / 256,
      d = radius * Math.sin(a);
    const y = hub.y - radius * Math.cos(a);
    nearest = Math.min(nearest, y - support(hub.x + s * d, hub.z + c * d));
  }
  return nearest;
}

test("tyres stay on the central stairs, terrace and bridge while the handlebars follow the rider", () => {
  const bike = bicycle(new T.MeshBasicMaterial(), false);
  const front = bike.group.getObjectByName("Front wheel")!;
  const rear = bike.group.getObjectByName("Rear wheel")!;
  const bars = bike.group.getObjectByName("Handlebars")!;
  const player = new Explorer(navigation());
  const camera = new T.PerspectiveCamera(65, 16 / 9, 0.085, 2500);
  const a = new T.Vector3(),
    b = new T.Vector3(),
    clamp = new T.Vector3();
  let clock = 0;
  for (const path of [
    { x: 2, z: 55, yaw: 0, length: 15, boost: true },
    { x: 47, z: 41 + arc(47), yaw: Math.PI, length: 15, boost: false },
    { ...bridgePoint(-21), yaw: bridge.yaw - Math.PI / 2, length: 43, boost: false },
  ]) {
    player.travel({ ...path, pitch: 0 });
    player.cycle();
    expect(player.ride).toBe("bike");
    for (let i = 0; i < 70; i++) player.update(idle(), frame);
    const start = player.moved;
    clock++;
    let last = 0,
      jump = 0,
      gap = 0;
    for (let i = 0; i < 300 && player.moved - start < path.length; i++) {
      player.update({ ...idle(), forward: 1, boost: path.boost }, frame);
      const eye = player.eye;
      bike.update(eye, player, (clock += frame));
      bike.group.updateMatrixWorld();
      front.getWorldPosition(a);
      rear.getWorldPosition(b);
      expect(a.distanceTo(b)).toBeCloseTo(1.111, 5);
      gap = Math.max(gap, Math.abs(clearance(a, eye.yaw)), Math.abs(clearance(b, eye.yaw)));
      camera.position.set(eye.x, eye.y, eye.z);
      camera.rotation.set(eye.pitch, eye.yaw, 0, "YXZ");
      camera.updateMatrixWorld();
      clamp.set(0, 1.222, -0.635).applyMatrix4(bars.matrixWorld).project(camera);
      const line = (1 - clamp.y) * 0.5;
      if (i) jump = Math.max(jump, Math.abs(line - last));
      last = line;
      expect(line).toBeGreaterThan(0.68);
      expect(line).toBeLessThan(0.97);
    }
    expect(player.moved - start).toBeGreaterThanOrEqual(path.length);
    expect(gap).toBeLessThan(0.012);
    expect(jump).toBeLessThan(0.04);
  }
});

test("the A3 door stops the front tyre, still opens on foot and accepts earlier bike saves", () => {
  const player = new Explorer(navigation(), true);
  player.travel({ x: 0, z: 1, pitch: 0, yaw: 0 });
  player.cycle();
  for (let i = 0; i < 90; i++) player.update({ ...idle(), forward: 1, boost: true }, frame);
  const parked = player.snapshot();
  expect(player.ride).toBe("bike");
  expect(player.blocked).toBe(true);
  expect(player.z - foyer.door).toBeGreaterThan(1.03);
  expect(player.z - foyer.door).toBeLessThan(1.2);
  player.cycle();
  for (let i = 0; i < 50; i++) player.update({ ...idle(), forward: 1 }, frame);
  expect(player.z - foyer.door).toBeCloseTo(0.47, 1);
  player.cycle();
  expect(player.ride).toBe("walk");
  player.enter();
  expect(player.door).toBe(1);
  expect(player.restore({ ...parked, z: foyer.door + 0.59 })).toBe(true);
  expect(player.ride).toBe("bike");
  expect(player.z - foyer.door).toBeGreaterThan(1.03);
  for (let i = 0; i < 30; i++) player.update({ ...idle(), forward: -1 }, frame);
  expect(player.z).toBeGreaterThan(0);
});

test("the bike clears a trunk at grip height without moving the player or changing the save", () => {
  const player = new Explorer(navigation([{ x: 4.9, z: 109, r: 0.18 }]), true);
  player.yaw = 0;
  player.cycle();
  const bike = bicycle(new T.MeshBasicMaterial(), true);
  const bars = bike.group.getObjectByName("Handlebars")!;
  const bounds = new T.Box3();
  let gap = Infinity;
  for (let i = 0; i < 90; i++) {
    player.update({ ...idle(), forward: 1, boost: true }, frame);
    const before = player.snapshot();
    bike.update(player.eye, player, i * frame);
    expect(player.snapshot()).toEqual(before);
    bike.group.updateMatrixWorld();
    gap = Math.min(gap, bounds.setFromObject(bars, true).min.z - 109.18);
  }
  expect(player.blocked).toBe(true);
  expect(gap).toBeGreaterThan(0);
  player.look(Math.PI, 0);
  for (let i = 90; i < 140; i++) bike.update(player.eye, player, i * frame);
  expect(bike.group.position.z).toBeCloseTo(player.z, 3);
});
