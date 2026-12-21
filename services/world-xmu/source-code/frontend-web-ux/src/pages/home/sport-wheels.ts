import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Model one wheel with +X facing out, then rotate the whole assembly for the other side.
// Dimensions in the profiles below are millimetres until the final merge.
const tau = Math.PI * 2;
const graphite = 0x242933,
  alloy = 0xc8d1d8,
  shadow = 0x10141a;
type Profile = [axial: number, radius: number, color: number][];

function lathe(profile: Profile, segments = 48) {
  const points = profile.map(([x, r]) => new T.Vector2(r, x));
  const g = new T.LatheGeometry(points, segments).rotateZ(-Math.PI / 2);
  const shades = profile.flatMap(([, , color]) => new T.Color(color).toArray());
  g.setAttribute(
    "color",
    new T.Float32BufferAttribute(
      Array(segments + 1)
        .fill(shades)
        .flat(),
      3,
    ),
  );
  return g;
}

function tire() {
  const rubber = 0x20232a,
    wall = 0x191c22,
    groove = 0x090b0e;
  const profile: Profile = [
    [-107, 270, wall],
    [-127, 308, wall],
    [-124, 342, rubber],
    [-115, 362, rubber],
    [-98, 370, rubber],
  ];
  for (const x of [-58, 0, 58]) {
    profile.push(
      [x - 5, 370, rubber],
      [x - 3, 363, groove],
      [x + 3, 363, groove],
      [x + 5, 370, rubber],
    );
  }
  profile.push(
    [98, 370, rubber],
    [115, 362, rubber],
    [124, 342, wall],
    [126, 337, wall],
    [127, 334, 0x30333a],
    [126, 331, wall],
    [125, 301, wall],
    [123, 297, 0x393c40],
    [120, 290, groove],
    [116, 271, wall],
  );
  const parts = new Parts();
  parts.pieces.push(lathe(profile));
  // Follow the flat facets of each shoulder so the swept cuts stay inside the tread radius.
  const vertices: number[] = [],
    indices: number[] = [];
  for (const side of [-1, 1]) {
    const start = vertices.length / 3;
    for (const [x, radius, sweep] of [
      [65, 370, 0.3],
      [98, 370, 0.58],
      [115, 362, 0.78],
    ] as const) {
      for (const t of [sweep - side * 0.05, sweep + side * 0.05]) {
        const r = radius + 0.45;
        vertices.push(side * x, -t * r * Math.sin(tau / 48), r * (1 - t + t * Math.cos(tau / 48)));
      }
    }
    for (const a of [start, start + 2]) indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  const cuts = new T.BufferGeometry();
  cuts.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  cuts.setIndex(indices);
  cuts.computeVertexNormals();
  parts.add(cuts, groove, 48);
  return parts.merge();
}

// Extrude an outline in the YZ plane, keeping a flat machined face and bevelled edges.
function casting(points: [number, number][], x: number, depth: number, bevel: number) {
  const shape = new T.Shape(points.map(([y, z]) => new T.Vector2(-z, y)));
  return new T.ExtrudeGeometry(shape, {
    depth,
    bevelSegments: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  })
    .rotateY(Math.PI / 2)
    .translate(x, 0, 0);
}

function cylinder(radius: number, x: number, depth: number, segments = 24) {
  return new T.CylinderGeometry(radius, radius, depth, segments)
    .rotateZ(-Math.PI / 2)
    .translate(x, 0, 0);
}

class Parts {
  pieces: T.BufferGeometry[] = [];

  add(g: T.BufferGeometry, color: number, copies = 1) {
    const count = g.getAttribute("position").count;
    const c = new T.Color(color);
    const colors = new T.BufferAttribute(new Float32Array(3 * count), 3);
    for (let i = 0; i < count; i++) colors.setXYZ(i, c.r, c.g, c.b);
    g.setAttribute("color", colors);
    if (!g.index) g.setIndex(Array.from({ length: count }, (_, i) => i));
    this.pieces.push(g);
    for (let i = 1; i < copies; i++) this.pieces.push(g.clone().rotateX((i * tau) / copies));
  }

  merge() {
    for (const geometry of this.pieces) geometry.deleteAttribute("uv");
    return mergeGeometries(this.pieces);
  }
}

function rotor(parts: Parts) {
  // Twin friction plates leave an open air channel with angled vanes between them.
  for (const x of [31, 47]) {
    parts.pieces.push(
      lathe(
        [
          [x, 107, graphite],
          [x, 205, 0x40464d],
          [x + 7, 205, 0x878e92],
          [x + 7, 199, 0x60676d],
          [x + 7, 118, 0x80868b],
          [x + 7, 107, graphite],
        ],
        36,
      ),
    );
  }
  parts.add(new T.BoxGeometry(9, 54, 6).rotateX(0.3).translate(42.5, 175, 0), graphite, 24);
  for (let i = 0; i < 3; i++) {
    const hole = new T.CircleGeometry(5, 7).rotateY(Math.PI / 2);
    parts.add(hole.translate(54.8, 137 + i * 25, 0).rotateX(i * 0.065), shadow, 18);
  }
  parts.add(cylinder(112, 37, 43, 32), 0x383e45);
}

function rim() {
  const parts = new Parts();
  parts.pieces.push(
    lathe([
      [-115, 277, graphite],
      [116, 278, graphite],
      [122, 275, alloy],
      [123, 267, 0xe2e7e9],
      [118, 261, 0x646d75],
      [111, 258, graphite],
      [106, 258, 0x9098a0],
      [100, 258, graphite],
      [33, 258, shadow],
      [-112, 258, graphite],
      [-115, 277, graphite],
    ]),
  );
  rotor(parts);

  // Both branches taper into the barrel. The shaft sits deeper than the tips.
  const rake = new T.Matrix4().makeShear(0, 0, 0.115, 0, 0, 0);
  const fork = casting(
    [
      [43, -25],
      [104, -26],
      [244, -103],
      [252, -74],
      [135, 0],
      [252, 74],
      [244, 103],
      [104, 26],
      [43, 25],
    ],
    72,
    17,
    4,
  );
  parts.add(fork.applyMatrix4(rake), graphite, 5);
  const face = casting(
    [
      [50, -13],
      [108, -17],
      [246, -92],
      [250, -81],
      [127, 0],
      [250, 81],
      [246, 92],
      [108, 17],
      [50, 13],
    ],
    93,
    1,
    1,
  );
  parts.add(face.applyMatrix4(rake), alloy, 5);
  parts.add(cylinder(74, 76, 41, 32), graphite);
  parts.add(cylinder(31, 99, 8), alloy);
  parts.add(cylinder(26, 104, 5), shadow);
  parts.add(
    cylinder(10, 101, 12, 6)
      .translate(0, 54, 0)
      .rotateX(Math.PI / 5),
    0x969fa8,
    5,
  );
  return parts.merge();
}

function caliper() {
  const parts = new Parts();
  const yellow = 0xffca06;
  parts.add(
    casting(
      [
        [153, -66],
        [165, -91],
        [191, -91],
        [217, -52],
        [224, 0],
        [217, 52],
        [191, 91],
        [165, 91],
        [153, 66],
      ],
      60,
      11,
      5,
    ),
    yellow,
  );
  parts.add(
    casting(
      [
        [209, -48],
        [218, -43],
        [224, 0],
        [218, 43],
        [209, 48],
      ],
      23,
      38,
      2,
    ),
    0xe39800,
  );
  for (const s of [-1, 1]) {
    parts.add(cylinder(6, 76, 3, 6).translate(0, 179, s * 68), graphite);
    parts.add(new T.BoxGeometry(4, 5, 63).translate(76, 188 + s * 6, 0), 0x453315);
  }
  return parts.merge();
}

export function createSportWheels(car: T.Group) {
  function batch(name: string, geometry: T.BufferGeometry, specular: number, shininess: number) {
    const mat = new T.MeshPhongMaterial({ vertexColors: true, specular, shininess });
    const mesh = new T.InstancedMesh(geometry.scale(0.001, 0.001, 0.001), mat, 4);
    mesh.name = name;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.receiveShadow = true;
    // Enclose all steering angles without rebuilding the instanced bounds each frame.
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.37, 0), 2.1);
    car.add(mesh);
    return mesh;
  }
  const tires = batch("Sport tires", tire(), 0x121214, 12);
  const rims = batch("Sport rims and rotors", rim(), 0x9cabb6, 74);
  const brakes = batch("Sport calipers", caliper(), 0x6b6654, 38);
  tires.castShadow = rims.castShadow = true;
  const mount = new T.Object3D();
  let lastRotation = NaN,
    lastSteer = NaN;
  function update(rotation: number, steer: number) {
    if (rotation === lastRotation && steer === lastSteer) return;
    for (let i = 0; i < 4; i++) {
      const front = i < 2;
      const side = i % 2 ? 1 : -1;
      const yaw = (side < 0 ? Math.PI : 0) - (front ? steer * 0.43 : 0);
      mount.position.set(side * 0.866, 0.37, front ? -1.42 : 1.4);
      mount.scale.x = front ? 1 : 282 / 254;
      mount.rotation.set(-rotation * side, yaw, 0, "YXZ");
      mount.updateMatrix();
      tires.setMatrixAt(i, mount.matrix);
      rims.setMatrixAt(i, mount.matrix);
      if (steer !== lastSteer) {
        // Calipers face the middle of the car and steer with the hub, without rolling.
        mount.rotation.x = side * (front ? 1.8 : -1.8);
        mount.updateMatrix();
        brakes.setMatrixAt(i, mount.matrix);
      }
    }
    tires.instanceMatrix.needsUpdate = rims.instanceMatrix.needsUpdate = true;
    if (steer !== lastSteer) brakes.instanceMatrix.needsUpdate = true;
    lastRotation = rotation;
    lastSteer = steer;
  }
  update(0, 0);
  return update;
}
