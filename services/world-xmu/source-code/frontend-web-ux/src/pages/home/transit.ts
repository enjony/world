import { platformButton, type ShowTickets } from "./ride-stops";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { modelBytes } from "./model-transfer";
import { type Game } from "./game";
import { terrainHeight } from "./relief";
import { carBody, Fleet, destination, coachPose, type Bus, type Body } from "./transit-fleet";
import { transitNetwork, sample, type Kerb } from "./transit-path";
import { type Outline } from "./geography";
import { beside, furniture, platformBase } from "./transit-platform";
import { printSigns, ledKey, panels } from "./transit-signs";
import { coachGap, passingClearance } from "./transit-camera";

function actors(game: Game): Body[] {
  const car = game.car;
  const bodies: Body[] = [carBody(car.x, car.z, car.yaw)];
  if (
    game.passengerY === undefined &&
    !game.driving &&
    !game.underground &&
    !game.boating &&
    !game.onRoof
  ) {
    const p = game.player;
    bodies.push({
      ...p,
      dx: Math.sin(p.yaw),
      dz: -Math.cos(p.yaw),
      width: 0.32,
      half: game.biking ? 1.15 : 0.32,
      y: game.trafficHeight,
    });
  }
  return bodies;
}

export async function transit(
  scene: T.Scene,
  game: Game,
  high: boolean,
  background = false,
  tickets?: ShowTickets,
) {
  const loader = new GLTFLoader();
  // Only the development server serves the adjacent GLB. Keep Vite from
  // emitting a second, uncompressed copy in the production bundle.
  const kit = import.meta.env.PROD
    ? await loader.parseAsync(await modelBytes("transit.glb", background), "/assets/")
    : await loader.loadAsync(new URL(/* @vite-ignore */ "./transit.glb", import.meta.url).href);
  const group = new T.Group();
  group.name = "思明公交";
  const { stops, routes } = transitNetwork();
  // Reuse the same passenger footprints for the 10 Hz traffic solver.
  // Beach visitors and walkers below the hill never occupy a bus lane.
  const walkers = game.crowd?.people.filter((p) => !p.tunnel && p.route.place !== "sand") ?? [];
  const people = walkers.map(() => ({ x: 0, y: 0, z: 0, dx: 1, dz: 0, width: 0.3, half: 0.3 }));
  function roadUsers() {
    const list = actors(game);
    for (let i = 0; i < walkers.length; i++) {
      const p = walkers[i]!,
        foot = people[i]!;
      foot.x = p.x;
      foot.z = p.z;
      foot.y = terrainHeight(p.x, p.z);
      list.push(foot);
    }
    return list;
  }
  const fleet = new Fleet(routes, roadUsers());
  const atlas = printSigns(stops, routes, high);
  const boards = panels(group, atlas, stops.size * 2),
    leds = panels(group, atlas, fleet.buses.length * 3);
  const material = new T.MeshLambertMaterial({ vertexColors: true });
  function batch(name: string, n: number, dynamic = false) {
    const original = kit.scene.getObjectByName(name);
    if (!(original instanceof T.Mesh)) throw Error("缺少公交模型 " + name);
    const mesh = new T.InstancedMesh(original.geometry, material, n);
    mesh.name = name;
    mesh.castShadow = high;
    mesh.receiveShadow = true;
    mesh.count = 0;
    if (dynamic) {
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled = false;
    }
    group.add(mesh);
    return mesh;
  }
  const shelter = batch("Shelter", stops.size),
    flag = batch("Flag", stops.size);
  const coaches = batch("Coach", fleet.buses.length, true);
  const wheels = batch("Wheel", fleet.buses.length * 4, true);
  const kerbs = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshLambertMaterial(),
    stops.size * 3,
  );
  kerbs.count = 0;
  kerbs.receiveShadow = true;
  group.add(kerbs);
  const root = new T.Object3D(),
    part = new T.Object3D();
  function relative(x: number, y: number, z: number, w = 1, h = 1, d = 1, roll = 0) {
    part.position.set(x, y, z);
    part.rotation.set(0, 0, roll);
    part.scale.set(w, h, d);
    part.updateMatrix();
    return part.matrix.premultiply(root.matrix);
  }
  const footprints: Outline[] = [];
  const aprons: { stop: Kerb; y: number; slope: number }[] = [];
  for (const stop of stops.values()) {
    const model = stop.flag ? flag : shelter;
    const { y, slope } = platformBase(stop);
    aprons.push({ stop, y, slope });
    root.position.set(stop.x, y, stop.z);
    root.rotation.set(0, -Math.atan2(stop.dz, stop.dx), Math.atan(slope), "YXZ");
    root.updateMatrix();
    model.setMatrixAt(model.count++, root.matrix);
    const w = stop.flag ? 1.33 : 8.38,
      d = stop.flag ? 0.56 : 2.56;
    footprints.push(
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => {
        const { x, z } = beside(stop, (a! * w) / 2, (b! * d) / 2);
        return [x, z];
      }),
    );
    kerbs.setColorAt(kerbs.count, new T.Color("#bcbab0"));
    kerbs.setMatrixAt(kerbs.count++, relative(0, -0.18, 0, w, 0.36, d));
    if (!stop.flag) {
      kerbs.setColorAt(kerbs.count, new T.Color("#efba57"));
      kerbs.setMatrixAt(kerbs.count++, relative(0, 0.004, -1.14, w - 0.12, 0.009, 0.16));
      boards.add(stop.id + "-roof", root.matrix, 0, 2.827, -1.224, 7.81, 0.34, Math.PI);
    }
    boards.add(stop.id, root.matrix, 0, 1.55, stop.flag ? -0.084 : 0.754, 0.974, 1.56, Math.PI);
  }
  boards.flush();
  scene.userData.clearGrass?.(footprints);
  game.kerbHeight = (x, z) => {
    for (const { stop: p, y, slope } of aprons) {
      const a = x - p.x,
        b = z - p.z;
      if (Math.abs(a) > 5 || Math.abs(b) > 5) continue;
      const u = a * p.dx + b * p.dz,
        v = b * p.dx - a * p.dz;
      if (Math.abs(u) <= (p.flag ? 0.665 : 4.19) && Math.abs(v) <= (p.flag ? 0.28 : 1.28))
        return y + slope * u;
    }
  };
  scene.userData.lightAddedMeshes?.(group);
  scene.add(group);
  for (const p of stops.values()) game.obstacles.push(...furniture(p));
  if (game.crowd) game.crowd.fleet = fleet;
  game.coachBlocksCar = (x, z, yaw) => fleet.blocksCar(x, z, yaw);
  game.passingBus = (x, y, z, fx, fz, rise, ideal) =>
    passingClearance(fleet.buses, x, y, z, fx, fz, rise, ideal);
  game.busAt = (x, z, r, height) => {
    for (const bus of fleet.nearby(x, z, 7 + r)) {
      const p = bus.pose;
      if (bus.away || Math.abs(p.x - x) > 7 + r || Math.abs(p.z - z) > 7 + r) continue;
      if (coachGap(bus, x, terrainHeight(x, z) + height, z, r, height > 0) < 0) return true;
    }
    return false;
  };
  const atStop = tickets && platformButton(game, stops, routes, tickets);
  const range = high ? 650 : 365,
    near = high ? 210 : 110;
  function move(dt: number) {
    fleet.advance(dt, roadUsers);
  }
  function skipWait() {
    return {
      bodies: roadUsers,
      moved: () => fleet.invalidatePositions(),
      advance() {
        // A person in the road when the ticket opens has to be able to
        // finish crossing. The ticket can be canceled, so keep the actual
        // player and the parked vehicle protected during the wait.
        for (let i = 0; i < 3; i++) game.crowd?.step(1 / 30, game);
        move(0.1);
      },
    };
  }
  function update(camera: T.Camera, inside?: Bus) {
    atStop?.();
    coaches.count = wheels.count = 0;
    const eye = camera.position;
    for (const bus of fleet.buses) {
      if (bus.away || bus === inside) continue;
      const { track, scale, pose } = bus;
      const dist = (pose.x - eye.x) ** 2 + (pose.z - eye.z) ** 2;
      if (dist > range * range) continue;
      const s = bus.previous + (bus.s - bus.previous) * fleet.fraction;
      const p = coachPose(track, s, scale);
      const front = sample(track, s + 2.808 * scale),
        back = sample(track, s - 2.948 * scale);
      const pitch = Math.atan2(front.y - back.y, 5.756 * scale);
      root.position.set(p.x, (front.y + back.y) * 0.5 + 0.07 * scale * Math.sin(pitch), p.z);
      root.rotation.set(0, -Math.atan2(p.dz, p.dx), pitch, "YXZ");
      root.scale.setScalar(scale);
      root.updateMatrix();
      coaches.setMatrixAt(coaches.count++, root.matrix);
      if (dist > near * near) continue;
      const key = ledKey(track.line, destination(bus));
      leds.add(key, root.matrix, 5.258, 2.682, 0, 1.97, 0.336, Math.PI / 2);
      leds.add(key, root.matrix, -5.255, 2.387, 0, 1.56, 0.277, -Math.PI / 2);
      leds.add(key, root.matrix, 2.1, 2.437, 1.269, 1.84, 0.302, 0);
      for (const x of [-2.948, 2.808])
        for (const side of [-1, 1]) {
          const z = side * 1.218;
          let y = 0.463;
          if (!front.raised && !back.raised) {
            const ground = terrainHeight(
              p.x + scale * (x * p.dx - z * p.dz),
              p.z + scale * (x * p.dz + z * p.dx),
            );
            const plane = root.position.y + x * scale * Math.sin(pitch);
            y += T.MathUtils.clamp((ground + 0.006 - plane) / scale, -0.128, 0.128);
          }
          wheels.setMatrixAt(wheels.count++, relative(x, y, z, 1, 1, 1, -s / (0.463 * scale)));
        }
    }
    for (const mesh of [coaches, wheels]) {
      mesh.instanceMatrix.needsUpdate = !!mesh.count;
      mesh.visible = mesh.count > 0;
    }
    leds.flush();
  }
  return { update, stops, routes, fleet, move, skipWait };
}
export type Transit = Awaited<ReturnType<typeof transit>>;
