import { protagonist } from "./hero";
import { coachwork } from "./vehicle";
import { stairSurface } from "./hillside-steps";
import { terrainHeight, slopeAlong, tunnelZ, tunnelYaw, tunnelFloor } from "./relief";
import { elevation } from "./geography";
import { beachZ } from "./beach-profile";
import { surfaceHeight } from "./paving";
import { contact } from "./details";
import { createSportWheels } from "./sport-wheels";
import { addEnergyPlates } from "./sport-plate";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Game } from "./game";

const ink = "#162535",
  skin = "#e59b66",
  navy = "#184364";

function sportsCar(scene: T.Scene) {
  const car = new T.Group();
  car.name = "Electric sports coupe";
  scene.add(car);
  contact(car, 4.08, 6.66);
  const stopLights = coachwork(car);
  addEnergyPlates(car);
  const turnWheels = createSportWheels(car);
  let previousSpeed = 0;
  return (g: Game, hide: boolean) => {
    car.visible = !hide;
    const { x, z, yaw } = g.car;
    car.position.set(x, standingHeight(x, z), z);
    car.rotation.set(
      Math.atan(slopeAlong(x, z, yaw)),
      -yaw,
      Math.atan(slopeAlong(x, z, yaw + Math.PI / 2)),
      "YXZ",
    );
    // Game.wheel is expressed in radians for the original 38 cm effective radius.
    turnWheels(g.wheel * (0.38 / 0.37), g.steer);
    const speed = g.driving ? Math.abs(g.speed) : 0;
    stopLights(g.driving && (speed === 0 || speed < previousSpeed));
    previousSpeed = speed;
  };
}

function standingHeight(x: number, z: number) {
  const ground = terrainHeight(x, z);
  return ground + (elevation(x, z, ground) || surfaceHeight(x, z));
}
export function actors(scene: T.Scene, updateStudent: Awaited<ReturnType<typeof protagonist>>) {
  const updateCar = sportsCar(scene);
  return (game: Game, t: number, hide: boolean) => {
    updateStudent(game, t, hide);
    updateCar(game, hide);
  };
}

// Keep the animation and identity of each walker as they change detail.
export function pedestrians(scene: T.Scene) {
  const lanes = [-721, -698, -674, -650, -621, -604];
  // Public approaches, shaded walkways and the pedestrian tunnel each get
  // short walking routes. Positions are calculated in local metres.
  const paths = [
    [-748, -506, 1.974, 10, 6],
    [-744, -515, 1.974, 9, 5],
    [-1162, -302, 2.026, 10, 6],
    [-1160, -315, 2.026, 8, 5],
    [-278, 145, 3.026, 10, 5],
    [-289, 145, 3.026, 9, 4],
    [-725, 55, 1.765, 26, 7],
    [-713, 52, 1.765, 17, 5],
    [-709, -316, -1.15, 13, 5],
    [-491, -101, 1.75, 11, 6],
    [-495, -92, 1.75, 11, 5],
    [-493, -108, 1.75, 8, 6],
    [883, -220, 0.96, 15, 6],
    [855, -199, 0.966, 12, 5],
    [801, 491, 1.52, 43, 7],
    [243, 224, 1.6, 14, 4],
    [469, 318, 1.6, 12, 3],
    [-987, -215, 1.13, 38, 6],
  ] as const;
  // Each walk is about 26 m long. Sample its local shoreline heading
  // once, so the bend by the east end stays clear of the waves.
  const beachWalks = Array.from({ length: 126 }, (_, i) => {
    const x = -248 + ((i * 47) % 174);
    const z = beachZ(x) - 13 - ((i * 31) % 58) * 0.66;
    const yaw = Math.atan2(24, beachZ(x + 12) - beachZ(x - 12));
    return { x, z, yaw, dx: 0.21 * Math.sin(yaw), dz: 0.21 * Math.cos(yaw) };
  });
  const beachEnd = lanes.length * 4 + beachWalks.length;
  const people = paths.flatMap(([x, z, yaw, span, n], lane) =>
    Array.from({ length: n }, (_, j) => ({
      x,
      z,
      yaw,
      span,
      phase: (j * 2 * span) / n + Math.sin(lane * 13 + j * 3.76),
      offset: Math.cos(j * 2.3 + lane * 0.5) * 1.31,
    })),
  );
  const count = beachEnd + people.length + 49;
  const near = crowd(scene, count, true),
    far = crowd(scene, count, false);
  const wardrobe = near.instanceColor!.clone();
  const distant = new Uint8Array(count);
  const node = new T.Object3D();
  return (t: number, photo: boolean, camera?: T.PerspectiveCamera, height = 0) => {
    // Do not submit every beach and tunnel walker to all three shadow maps.
    // At distance the bevels on a moving arm occupy less than a pixel.
    const range = Math.max(135, height * (camera?.projectionMatrix.elements[5] ?? 0) * 0.087);
    near.count = far.count = 0;
    let id = 0,
      mesh = near;
    function pose(x: number, y: number, z: number, step: number) {
      const limit = distant[id] ? range * 0.85 : range;
      const eye = camera?.position;
      const useFar = eye && (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 > limit * limit;
      distant[id] = useFar ? 1 : 0;
      mesh = useFar ? far : near;
      // Only the shirt and bag vary by walker.
      mesh.instanceColor!.copyAt(mesh.count, wardrobe, id * 8);
      mesh.instanceColor!.copyAt(mesh.count + 3, wardrobe, id * 8 + 3);
      id++;
      pedestrianPose(segment, x, y, z, step, node.rotation.y);
    }
    function segment(x: number, y: number, z: number, w: number, h: number, d: number, swing = 0) {
      node.position.set(x, y, z);
      node.scale.set(w, h, d);
      node.rotation.x = swing;
      node.updateMatrix();
      mesh.setMatrixAt(mesh.count++, node.matrix);
    }
    for (let i = 0; i < beachEnd; i++) {
      const phase = (t * (1.12 + 0.08 * (i % 4)) + i * 147.17) % 246;
      const along = Math.abs(phase - 123) - 60;
      const path = beachWalks[i - lanes.length * 4];
      const lane = lanes[i % lanes.length]!;
      const x = path ? path.x + path.dx * along : lane + along * 0.9;
      const z = path
        ? path.z + path.dz * along
        : -510 + (lane + 745) * 0.425 + along * 0.38 + (i % 2 ? 5.8 : -5.8);
      node.rotation.y = path ? path.yaw - (phase < 123 ? Math.PI : 0) : phase < 123 ? -1.98 : 1.16;
      const ground = terrainHeight(x, z);
      const step = Math.sin(phase * 4.9),
        y = stairSurface(x, z, ground + elevation(x, z, ground)) + 0.77 + Math.abs(step) * 0.038;
      pose(x, y, z, step);
    }
    for (const p of people) {
      const phase = (p.phase + t * 1.12 + 4 * p.span) % (2 * p.span);
      const along = Math.abs(phase - p.span) - p.span * 0.5;
      const x = p.x + Math.sin(p.yaw) * along + Math.cos(p.yaw) * p.offset;
      const z = p.z - Math.cos(p.yaw) * along + Math.sin(p.yaw) * p.offset;
      node.rotation.y = -p.yaw + (phase < p.span ? Math.PI : 0);
      const step = Math.sin(phase * 4.2);
      // Keep the Qunxian plinth in view for long-lens architectural studies.
      pose(
        x,
        photo && p.x === -987 ? -80 : terrainHeight(x, z) + 0.77 + Math.abs(step) * 0.038,
        z,
        step,
      );
    }
    for (let i = 0; i < 49; i++) {
      const phase = (t * 1.24 + i * 42.73) % 2056;
      const x = Math.abs(phase - 1028) - 210;
      const z = tunnelZ(x) + (i % 2 ? 1 : -1) * (1.51 + 0.87 * Math.sin(3.65 * i));
      node.rotation.y = -Math.PI / 2 - tunnelYaw + (phase < 1028 ? Math.PI : 0);
      const step = Math.sin(phase * 3.98);
      pose(x, tunnelFloor + 0.79 + Math.abs(step) * 0.04, z, step);
    }
    for (const batch of [near, far]) {
      batch.visible = !!batch.count;
      if (!batch.visible) continue;
      for (const attribute of [batch.instanceMatrix, batch.instanceColor!]) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, batch.count * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    }
  };
}

function dressWalkers(mesh: T.InstancedMesh, count: number) {
  const shirts = ["#875d45", "#c3cbe1", "#f8ebd4", "#364051", "#385064", "#7b3332", "#595856"];
  for (let i = 0; i < count; i++) {
    const shirt = shirts[i % shirts.length]!;
    [shirt, skin, ink, shirt, navy, skin, navy, skin].forEach((color, j) =>
      mesh.setColorAt(8 * i + j, new T.Color(color)),
    );
  }
}

function crowd(scene: T.Scene, count: number, detailed: boolean) {
  const mesh = new T.InstancedMesh(
    detailed ? new RoundedBoxGeometry(1, 1, 1, 1, 0.38) : new T.BoxGeometry(),
    new T.MeshLambertMaterial(),
    count * 8,
  );
  mesh.castShadow = detailed;
  mesh.frustumCulled = false;
  scene.add(mesh);
  dressWalkers(mesh, count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.instanceColor!.setUsage(T.DynamicDrawUsage);
  return mesh;
}

function pedestrianPose(
  segment: (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    swing?: number,
  ) => void,
  x: number,
  y: number,
  z: number,
  step: number,
  angle: number,
) {
  segment(x, y + 0.3, z, 0.46, 0.64, 0.275);
  segment(x, y + 0.794, z, 0.219, 0.283, 0.238);
  segment(x, y + 0.926, z, 0.242, 0.151, 0.251);
  segment(x + Math.sin(angle) * 0.14, y + 0.27, z + Math.cos(angle) * 0.14, 0.34, 0.46, 0.16);
  for (const s of [-1, 1]) {
    segment(
      x + s * (0.046 + step * 0.14),
      y - 0.385,
      z + s * (-0.105 + step * 0.06),
      0.162,
      0.777,
      0.18,
      -step * 0.39 * s,
    );
    segment(
      x + s * (0.107 - step * 0.128),
      y + 0.25,
      z - s * (0.24 + step * 0.055),
      0.118,
      0.64,
      0.128,
      step * 0.4 * s,
    );
  }
}
