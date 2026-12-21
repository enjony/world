import { protagonist } from "./hero";
import { coachwork } from "./vehicle";
import { terrainHeight, slopeAlong, tunnelZ, tunnelYaw } from "./relief";
import { elevation } from "./geography";
import { surfaceHeight } from "./paving";
import { contact, decal, enamel } from "./details";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Game } from "./game";

const ink = "#162535",
  skin = "#e59b66",
  navy = "#184364";
const materials = new Map<string, T.MeshPhongMaterial>();
function material(color: string) {
  if (!materials.has(color))
    materials.set(color, new T.MeshPhongMaterial({ color, shininess: 22, specular: 0x191919 }));
  return materials.get(color)!;
}
function joint(parent: T.Object3D, x: number, y: number, z: number) {
  const node = new T.Group();
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}
function part(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  r = 0.028,
) {
  const mesh = new T.Mesh(new RoundedBoxGeometry(w, h, d, 1, r), material(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function oval(
  root: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
) {
  const mesh = new T.Mesh(new T.SphereGeometry(1, 16, 12), material(color));
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}

function bodywork(car: T.Group, paint: string, tire: string, window: string) {
  contact(car, 4.27, 6.79);
  enamel(material(paint), false);
  enamel(material(window), true);
  coachwork(car, material(paint), material(window));
  part(car, 0, 0.289, 0, 1.57, 0.18, 4.37, tire, 0.072);
  part(car, 0, 0.353, 2.216, 1.674, 0.195, 0.174, tire, 0.074);
  part(car, 0, 0.484, 2.289, 0.584, 0.17, 0.04, "#161b23");
  decal(car, "闽D·1921", 0.487, 2.313, 0.493, 0.137, "#15558f");
  part(car, 0, 0.777, 2.292, 1.531, 0.156, 0.044, "#251622", 0.019);
  part(car, 0, 0.807, 2.319, 1.549, 0.019, 0.014, "#ed2531");
  part(car, 0, 0.935, 2.208, 1.649, 0.029, 0.135, "#191b21", 0.014);
  part(car, 0, 0.752, 2.319, 0.137, 0.043, 0.012, "#dadcdd").rotation.z = 0.08;
  part(car, 0, 0.434, -2.298, 1.314, 0.167, 0.081, tire, 0.035);
  for (let j = 0; j < 4; j++)
    part(car, 0, 0.387 + 0.032 * j, -2.342, 1.27, 0.009, 0.012, "#454a4d");
  for (const side of [-1, 1]) trim(car, side, paint, tire);
}
function trim(car: T.Group, s: number, paint: string, tire: string) {
  part(car, s * 0.591, 0.767, 2.319, 0.349, 0.049, 0.012, "#a7131f");
  for (let i = 0; i < 10; i++)
    part(car, s * (0.463 + i * 0.03), 0.77, 2.327, 0.012, 0.039, 0.012, "#ff4434").rotation.z =
      s * 0.389;
  for (const y of [0.775, 0.81])
    part(car, s * 0.834, y, 2.237, 0.266, 0.021, 0.031, "#ff3528").rotation.y = s * 0.737;
  part(car, s * 0.682, 0.314, 2.302, 0.224, 0.083, 0.045, "#a4a79f");
  part(car, s * 0.682, 0.314, 2.33, 0.19, 0.058, 0.02, tire);
  part(car, s * 0.715, 0.647, -2.218, 0.365, 0.086, 0.063, "#fff7db").rotation.y = -s * 0.57;
  part(car, s * 0.967, 1.02, -0.738, 0.185, 0.04, 0.089, tire);
  oval(car, s * 1.043, 1.055, -0.755, 0.122, 0.057, 0.082, paint);
  oval(car, s * 1.043, 1.055, -0.701, 0.102, 0.041, 0.039, "#182b32");
  part(car, s * 0.966, 0.849, 0.49, 0.016, 0.03, 0.18, "#39292a");
  part(car, s * 0.911, 0.211, 0, 0.06, 0.074, 2.04, tire);
  for (const z of [-1.42, 1.4]) oval(car, s * 0.806, 0.389, z, 0.112, 0.433, 0.434, tire);
}
function coupe(scene: T.Scene) {
  const car = joint(scene, 0, 0, 0);
  const paint = "#ac1119",
    tire = "#11141a",
    window = "#0b161d";
  bodywork(car, paint, tire, window);
  const wheels: T.Group[] = [];
  for (const side of [-1, 1]) {
    for (const z of [-1.42, 1.4]) {
      const pivot = joint(car, side * 0.875, 0.39, z);
      const wheel = joint(pivot, 0, 0, 0);
      for (const [r, h, col] of [
        [0.39, 0.263, tire],
        [0.279, 0.276, "#979da2"],
        [0.256, 0.282, tire],
        [0.058, 0.314, "#919597"],
      ] as const) {
        const cyl = new T.Mesh(new T.CylinderGeometry(r, r, h, 36), material(col));
        cyl.rotation.z = Math.PI / 2;
        cyl.castShadow = true;
        wheel.add(cyl);
      }
      for (let i = 0; i < 7; i++)
        part(wheel, side * 0.146, 0, 0, 0.013, 0.523, 0.022, "#b0b5b6").rotation.x =
          (i * Math.PI) / 7;
      wheels.push(wheel);
    }
  }
  return (g: Game, hide: boolean) => {
    car.visible = !hide;
    car.position.set(g.car.x, standingHeight(g.car.x, g.car.z), g.car.z);
    const { x, z, yaw } = g.car;
    car.rotation.set(
      Math.atan(slopeAlong(x, z, yaw)),
      -yaw,
      Math.atan(slopeAlong(x, z, yaw + Math.PI / 2)),
      "YXZ",
    );
    for (const wheel of wheels) {
      wheel.rotation.x = -g.wheel;
      if (wheel.parent!.position.z < 0) wheel.parent!.rotation.y = -g.steer * 0.43;
    }
  };
}

function standingHeight(x: number, z: number) {
  return terrainHeight(x, z) + (elevation(x, z) || surfaceHeight(x, z));
}
export function actors(scene: T.Scene, updateStudent: Awaited<ReturnType<typeof protagonist>>) {
  const updateCar = coupe(scene);
  return (game: Game, t: number, hide: boolean) => {
    updateStudent(game, t, hide);
    updateCar(game, hide);
  };
}

// Distant sidewalk pedestrians share a single draw call.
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
  const beachEnd = lanes.length * 4 + 126;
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
  const mesh = crowd(scene, count),
    node = new T.Object3D();
  return (t: number, photo: boolean) => {
    let slot = 0;
    function segment(x: number, y: number, z: number, w: number, h: number, d: number, swing = 0) {
      node.position.set(x, y, z);
      node.scale.set(w, h, d);
      node.rotation.x = swing;
      node.updateMatrix();
      mesh.setMatrixAt(slot++, node.matrix);
    }
    for (let i = 0; i < beachEnd; i++) {
      const phase = (t * (1.12 + 0.08 * (i % 4)) + i * 147.17) % 246;
      const along = Math.abs(phase - 123) - 60;
      const x =
          i >= 24 ? -248 + ((i * 47) % 174) + along * 0.21 : lanes[i % lanes.length]! + along * 0.9,
        z =
          i >= 24
            ? 257 + (x + 230) * 0.46 + ((i * 31) % 58)
            : -510 + (lanes[i % lanes.length]! + 745) * 0.425 + along * 0.38 + (i % 2 ? 5.8 : -5.8);
      node.rotation.y = phase < 123 ? -1.98 : 1.16;
      const step = Math.sin(phase * 4.9),
        y = 0.77 + Math.abs(step) * 0.038;
      pedestrianPose(segment, x, y, z, step, node.rotation.y);
    }
    for (const p of people) {
      const phase = (p.phase + t * 1.12 + 4 * p.span) % (2 * p.span);
      const along = Math.abs(phase - p.span) - p.span * 0.5;
      const x = p.x + Math.sin(p.yaw) * along + Math.cos(p.yaw) * p.offset;
      const z = p.z - Math.cos(p.yaw) * along + Math.sin(p.yaw) * p.offset;
      node.rotation.y = -p.yaw + (phase < p.span ? Math.PI : 0);
      const step = Math.sin(phase * 4.2);
      // Keep the Qunxian plinth in view for long-lens architectural studies.
      pedestrianPose(
        segment,
        x,
        photo && p.x === -987 ? -80 : 0.77 + Math.abs(step) * 0.038,
        z,
        step,
        node.rotation.y,
      );
    }
    for (let i = 0; i < 49; i++) {
      const phase = (t * 1.24 + i * 42.73) % 2056;
      const x = Math.abs(phase - 1028) - 210;
      const z = tunnelZ(x) + (i % 2 ? 1 : -1) * (1.51 + 0.87 * Math.sin(3.65 * i));
      node.rotation.y = -Math.PI / 2 - tunnelYaw + (phase < 1028 ? Math.PI : 0);
      const step = Math.sin(phase * 3.98);
      pedestrianPose(segment, x, 0.79 + Math.abs(step) * 0.04, z, step, node.rotation.y);
    }
    mesh.instanceMatrix.needsUpdate = true;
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

function crowd(scene: T.Scene, count: number) {
  const mesh = new T.InstancedMesh(
    new RoundedBoxGeometry(1, 1, 1, 1, 0.38),
    new T.MeshLambertMaterial(),
    count * 8,
  );
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);
  dressWalkers(mesh, count);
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
      y * 0.5,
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
