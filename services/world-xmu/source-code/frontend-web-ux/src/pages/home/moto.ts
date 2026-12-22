import * as T from "three";
import { cockpit } from "./cockpit";
import type { Game } from "./game";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type Point = [number, number, number];
const navy = 0x192447,
  blue = 0x116adf,
  orange = 0xff650f,
  white = 0xf4f8ff;
const alloy = 0x9fbad5,
  graphite = 0x384361,
  rubber = 0x121629;
const ice = 0x62faff,
  amber = 0xffab29;
const sides = [-1, 1];
const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.17 });
const glow = new T.MeshBasicMaterial({ vertexColors: true });

// Keep each moving assembly to one painted mesh and at most one strip of lights.
class Parts {
  private panels: T.BufferGeometry[] = [];
  private lights: T.BufferGeometry[] = [];

  add(color: number, shape: T.BufferGeometry) {
    const geometry = shape.index ? shape.toNonIndexed() : shape;
    geometry.deleteAttribute("uv");
    const n = geometry.getAttribute("position").count;
    const colors = new T.BufferAttribute(new Float32Array(n * 3), 3);
    const { r, g, b } = new T.Color(color);
    for (let i = 0; i < n; i++) colors.setXYZ(i, r, g, b);
    geometry.setAttribute("color", colors);
    (color === ice || color === amber ? this.lights : this.panels).push(geometry);
  }

  bar(color: number, a: Point, b: Point, radius: number, end = radius, segments = 12) {
    const start = new T.Vector3(...a),
      delta = new T.Vector3(...b).sub(start);
    const geo = new T.CylinderGeometry(end, radius, delta.length(), segments);
    const center = start.addScaledVector(delta, 0.5);
    geo.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize()),
    );
    this.add(color, geo.translate(center.x, center.y, center.z));
  }

  panel(
    color: number,
    points: [number, number][],
    depth: number,
    offset: number,
    horizontal = false,
  ) {
    const path = points.map(([a, b]) => new T.Vector2(horizontal ? a : -a, b));
    const edge = Math.min(0.009, depth * 0.21);
    const plate = new T.ExtrudeGeometry(new T.Shape(path), {
      depth,
      bevelSegments: 1,
      bevelSize: edge,
      bevelThickness: edge,
    });
    plate.translate(0, 0, -depth * 0.5);
    this.add(
      color,
      horizontal
        ? plate.rotateX(Math.PI * 0.5).translate(0, offset, 0)
        : plate.rotateY(Math.PI * 0.5).translate(offset, 0, 0),
    );
  }

  // Longitudinal stations describe the centre, half-width and half-height of the shell.
  shell(color: number, stations: [number, number, number, number][], x = 0) {
    const points: number[] = [],
      indices: number[] = [];
    const count = 10;
    for (const [i, [z, y, w, h]] of stations.entries()) {
      for (let j = 0; j < count; j++) {
        const angle = (j * Math.PI * 2) / count;
        points.push(x + Math.sin(angle) * w, y + Math.cos(angle) * h, z);
        if (!i) continue;
        const a = i * count + j,
          b = i * count + ((j + 1) % count);
        indices.push(a - count, a, b, b, b - count, a - count);
      }
    }
    const last = (stations.length - 1) * count;
    for (let i = 1; i < count - 1; i++) indices.push(0, i, i + 1, last, last + i + 1, last + i);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    this.add(color, geo);
  }

  build(parent: T.Group) {
    for (const [parts, mat] of [
      [this.panels, paint],
      [this.lights, glow],
    ] as const) {
      if (!parts.length) continue;
      const mesh = new T.Mesh(mergeGeometries(parts), mat);
      mesh.castShadow = mesh.receiveShadow = mat === paint;
      parent.add(mesh);
    }
  }
}

function wheel(parent: T.Group, rear: boolean) {
  const axle = new T.Group(),
    rim = new T.Group(),
    parts = new Parts();
  const strut = new T.Group(),
    fork = new Parts();
  parent.add(axle, strut);
  axle.add(rim);
  const radius = rear ? 0.35 : 0.33,
    width = rear ? 0.105 : 0.078;
  const ring = (color: number, r: number, t: number, x = 0) =>
    parts.add(color, new T.TorusGeometry(r, t, 10, 40).rotateY(Math.PI / 2).translate(x, 0, 0));
  parts.add(
    rubber,
    new T.TorusGeometry(radius - 0.06, 0.06, 14, 48).rotateY(Math.PI / 2).scale(width / 0.06, 1, 1),
  );
  ring(graphite, radius - 0.117, 0.022);
  for (const s of sides) {
    ring(orange, radius - 0.109, 0.007, width * 0.64 * s);
    parts.bar(alloy, [width * s, 0, 0], [(width + 0.048) * s, 0, 0], 0.039, 0.031, 8);
    const x = s * (rear ? 0.131 : 0.105);
    if (rear) {
      fork.panel(
        alloy,
        [
          [-0.05, -0.081],
          [0.211, -0.113],
          [0.62, -0.186],
          [0.68, -0.149],
          [0.658, -0.1],
          [0.23, 0.045],
          [-0.033, 0.053],
        ],
        0.045,
        x,
      );
      fork.panel(
        graphite,
        [
          [0.032, -0.054],
          [0.48, -0.111],
          [0.181, 0.002],
          [0.08, 0.003],
        ],
        0.006,
        x + 0.034 * s,
      );
    } else {
      fork.bar(alloy, [x, -0.66, -0.24], [x, 0, 0], 0.027);
      fork.bar(orange, [x, -0.45, -0.164], [x, -0.15, -0.055], 0.036);
      fork.bar(graphite, [x, -0.667, -0.238], [x, -0.48, -0.176], 0.041);
    }
  }
  strut.position.set(0, rear ? 0.49 : 0.99, rear ? 0.13 : -0.54);
  fork.bar(
    orange,
    [rear ? 0.077 : -0.103, rear ? -0.117 : -0.738, rear ? 0.755 : -0.136],
    [rear ? 0.077 : -0.103, rear ? -0.05 : -0.578, rear ? 0.746 : -0.098],
    0.035,
  );
  fork.build(strut);
  const disc = rear ? 0.068 : -0.058;
  ring(alloy, 0.144, 0.019, disc);
  ring(graphite, 0.106, 0.017, disc);
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    parts.bar(
      alloy,
      [0, Math.sin(a) * 0.04, Math.cos(a) * 0.04],
      [0, Math.sin(a + 0.29) * (radius - 0.12), Math.cos(a + 0.29) * (radius - 0.12)],
      0.021,
      0.012,
      6,
    );
    parts.bar(
      graphite,
      [disc, 0.041 * Math.cos(a), 0.041 * Math.sin(a)],
      [disc, 0.141 * Math.cos(a), 0.141 * Math.sin(a)],
      0.012,
      0.009,
      6,
    );
    const y = 0.144 * Math.cos(a + 0.29),
      z = 0.144 * Math.sin(a + 0.29);
    parts.bar(navy, [disc - 0.02, y, z], [disc + 0.02, y, z], 0.007, 0.007, 6);
  }
  parts.bar(graphite, [-width, 0, 0], [width, 0, 0], 0.062);
  parts.build(rim);
  return (distance: number, fold: number) => {
    strut.scale.set(1, 1 - (rear ? 0.78 : 0.42) * fold, 1 - (rear ? 0.41 : 0.74) * fold);
    axle.position.copy(strut.position);
    axle.position.y += (radius - strut.position.y) * strut.scale.y;
    axle.position.z += (rear ? 0.64 : -0.24) * strut.scale.z;
    axle.rotation.z = fold * Math.PI * 0.5;
    rim.rotation.x = -distance / radius;
  };
}

function exhaust(parent: T.Group, point: Point, warm: boolean) {
  const layers = [0.035, 0.064, 0.093, 0.135, 0.19].map((r, j) => {
    const geo = new T.CylinderGeometry(0.002, r, 1, 10, 9, true)
      .translate(0, 0.5, 0)
      .rotateX(Math.PI / 2);
    const pos = geo.getAttribute("position"),
      color = [];
    const tone = new T.Color(j === 0 ? 0xffffff : warm ? 0xff6309 : 0x05beff);
    for (let i = 0; i < pos.count; i++) {
      const k = (1 - pos.getZ(i)) ** 1.32;
      color.push(tone.r, tone.g, tone.b, k * (j === 0 ? 0.89 : 0.97 / j ** 1.75));
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(color, 4));
    return geo;
  });
  const plume = new T.Mesh(
    mergeGeometries(layers),
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  plume.position.set(...point);
  parent.add(plume);
  return plume;
}

function wing(parent: T.Group, s: number) {
  const pivot = new T.Group(),
    parts = new Parts();
  pivot.position.set(s * 0.14, 0.62, 0.2);
  pivot.scale.x = s;
  parent.add(pivot);
  parts.panel(
    navy,
    [
      [0, -0.51],
      [1.29, -0.31],
      [2.82, 0.4],
      [2.47, 0.67],
      [0.48, 0.79],
      [0, 0.72],
    ],
    0.105,
    -0.049,
    true,
  );
  parts.panel(
    white,
    [
      [0, -0.52],
      [1.31, -0.31],
      [2.73, 0.38],
      [2.46, 0.545],
      [1.83, 0.49],
      [1.55, 0.34],
      [1.33, 0.58],
      [0.47, 0.7],
      [0, 0.61],
    ],
    0.086,
    0.001,
    true,
  );
  parts.panel(
    blue,
    [
      [1.43, 0.605],
      [1.59, 0.411],
      [1.81, 0.53],
      [2.38, 0.6],
      [2.18, 0.66],
    ],
    0.014,
    0.031,
    true,
  );
  parts.panel(
    orange,
    [
      [2.32, 0.16],
      [2.88, 0.389],
      [2.72, 0.584],
      [2.57, 0.62],
      [2.63, 0.411],
    ],
    0.062,
    0.04,
    true,
  );
  parts.bar(ice, [0.19, 0.068, -0.494], [1.22, 0.068, -0.333], 0.013, 0.009);
  parts.bar(amber, [2.53, 0.062, 0.406], [2.79, 0.062, 0.527], 0.023, 0.043);
  for (let i = 0; i < 3; i++) {
    const x = 1.24 + i * 0.133;
    parts.panel(
      i === 2 ? orange : blue,
      [
        [x, -0.11 + i * 0.065],
        [x + 0.077, -0.088 + i * 0.065],
        [x + 0.181, 0.23],
        [x + 0.125, 0.23],
      ],
      0.005,
      0.051,
      true,
    );
  }
  parts.bar(alloy, [0.79, 0.04, 0.12], [0.79, 0.066, 0.12], 0.39, 0.366, 32);
  parts.bar(navy, [0.79, 0, 0.12], [0.79, 0.068, 0.12], 0.35, 0.3, 32);
  parts.add(
    ice,
    new T.TorusGeometry(0.263, 0.015, 6, 32).rotateX(Math.PI / 2).translate(0.79, 0.079, 0.12),
  );
  parts.build(pivot);
  const fan = new T.Group(),
    blades = new Parts();
  pivot.add(fan);
  fan.position.set(0.79, 0.072, 0.12);
  blades.bar(blue, [0, 0, 0], [0, 0.055, 0], 0.093, 0.059);
  for (let i = 0; i < 10; i++)
    blades.add(
      alloy,
      new T.BoxGeometry(0.147, 0.013, 0.046)
        .rotateX(-0.39)
        .translate(0.157, 0.018, 0.047)
        .rotateY((i * Math.PI) / 5),
    );
  blades.build(fan);
  const trail = exhaust(pivot, [2.7, 0, 0.5], true);
  return (k: number, length: number, t: number) => {
    pivot.visible = k > 0.005;
    pivot.rotation.y = -s * (1 - k) * 1.09;
    fan.rotation.y = -t * 13.4;
    pivot.scale.x = s * (0.05 + 0.95 * k);
    trail.scale.set(0.72, 0.72, length * T.MathUtils.smoothstep(k, 0.7, 1));
  };
}

export function moto(group: T.Group) {
  const instruments = cockpit(group);
  const frame = new Parts();
  frame.shell(navy, [
    [-0.68, 0.74, 0.11, 0.12],
    [-0.38, 0.53, 0.2, 0.33],
    [0.08, 0.51, 0.16, 0.29],
    [0.35, 0.68, 0.15, 0.14],
    [0.71, 0.84, 0.07, 0.06],
  ]);
  frame.shell(white, [
    [-1.04, 0.8, 0.038, 0.04],
    [-0.78, 0.86, 0.24, 0.139],
    [-0.59, 0.855, 0.25, 0.18],
    [-0.28, 0.92, 0.173, 0.137],
    [0.05, 0.81, 0.105, 0.04],
  ]);
  frame.shell(blue, [
    [-0.97, 0.86, 0.05, 0.03],
    [-0.77, 0.973, 0.155, 0.074],
    [-0.62, 1.11, 0.158, 0.053],
  ]);
  frame.shell(rubber, [
    [-0.09, 0.806, 0.11, 0.045],
    [0.14, 0.806, 0.13, 0.043],
    [0.38, 0.866, 0.15, 0.048],
  ]);
  frame.shell(white, [
    [0.24, 0.77, 0.147, 0.06],
    [0.41, 0.86, 0.213, 0.073],
    [0.84, 0.95, 0.17, 0.079],
    [1.08, 1.015, 0.106, 0.029],
  ]);
  frame.bar(navy, [0, 1.036, -0.32], [0, 1.068, -0.32], 0.084, 0.069, 20);
  frame.bar(alloy, [0, 1.068, -0.32], [0, 1.074, -0.32], 0.048, 0.048, 18);
  frame.bar(graphite, [-0.235, 0.475, 0.104], [0.235, 0.475, 0.104], 0.097, 0.097, 10);
  const jets: T.Mesh[] = [],
    wings: ReturnType<typeof wing>[] = [];
  for (const s of sides) {
    frame.bar(graphite, [s * 0.145, 0.34, -0.14], [s * 0.286, 0.34, -0.14], 0.024);
    frame.bar(alloy, [0, 0.99, -0.58], [s * 0.254, 1.095, -0.53], 0.029);
    frame.bar(rubber, [s * 0.212, 1.095, -0.53], [s * 0.36, 1.095, -0.53], 0.029);
    frame.bar(orange, [s * 0.346, 1.095, -0.53], [s * 0.365, 1.095, -0.53], 0.031);
    frame.bar(graphite, [s * 0.178, 1.095, -0.53], [s * 0.237, 1.095, -0.53], 0.043);
    frame.bar(orange, [s * 0.211, 1.133, -0.523], [s * 0.211, 1.14, -0.523], 0.017);
    frame.bar(ice, [s * 0.195, 1.094, -0.489], [s * 0.218, 1.094, -0.489], 0.006);
    frame.bar(alloy, [s * 0.206, 1.095, -0.56], [s * 0.377, 1.08, -0.59], 0.012, 0.008);
    frame.bar(blue, [s * 0.153, 1.014, -0.412], [s * 0.128, 0.881, -0.146], 0.022, 0.016);
    frame.shell(
      orange,
      [
        [-0.966, 0.765, 0.016, 0.025],
        [-0.64, 0.775, 0.078, 0.115],
        [-0.47, 0.698, 0.062, 0.192],
        [-0.299, 0.795, 0.004, 0.027],
      ],
      s * 0.198,
    );
    frame.panel(
      white,
      [
        [-0.526, 0.622],
        [-0.371, 0.634],
        [-0.205, 0.51],
        [-0.273, 0.393],
        [-0.056, 0.398],
        [-0.28, 0.216],
        [-0.424, 0.214],
        [-0.389, 0.42],
      ],
      0.036,
      s * 0.193,
    );
    frame.panel(
      navy,
      [
        [-0.444, 0.572],
        [-0.327, 0.553],
        [-0.29, 0.497],
        [-0.393, 0.505],
      ],
      0.011,
      s * 0.222,
    );
    frame.panel(
      blue,
      [
        [-0.37, 0.247],
        [-0.242, 0.329],
        [-0.179, 0.327],
        [-0.284, 0.248],
      ],
      0.009,
      s * 0.221,
    );
    for (let i = 0; i < 3; i++) {
      const z = -0.654 + 0.049 * i;
      frame.panel(
        white,
        [
          [z, 0.728],
          [z + 0.02, 0.728],
          [z + 0.067, 0.818],
          [z + 0.043, 0.818],
        ],
        0.011,
        s * (0.272 - i * 0.004),
      );
    }
    frame.bar(navy, [s * 0.04, 0.826, -1.022], [s * 0.203, 0.931, -0.808], 0.035, 0.044);
    frame.bar(ice, [s * 0.059, 0.845, -1.039], [s * 0.232, 0.959, -0.823], 0.015, 0.011);
    frame.bar(alloy, [s * 0.236, 0.475, 0.104], [s * 0.246, 0.475, 0.104], 0.071, 0.059, 10);
    frame.bar(navy, [s * 0.246, 0.475, 0.104], [s * 0.252, 0.475, 0.104], 0.043, 0.043, 8);
    frame.bar(orange, [s * 0.252, 0.475, 0.104], [s * 0.254, 0.475, 0.104], 0.026, 0.026, 8);
    frame.panel(
      alloy,
      [
        [0.113, 0.568],
        [0.239, 0.685],
        [0.451, 0.813],
        [0.228, 0.575],
      ],
      0.043,
      s * 0.172,
    );
    frame.bar(ice, [s * 0.192, 0.602, 0.178], [s * 0.192, 0.73, 0.344], 0.011, 0.008);
    const x = s * 0.158;
    frame.shell(
      blue,
      [
        [0.34, 0.735, 0.052, 0.04],
        [0.63, 0.805, 0.125, 0.113],
        [0.894, 0.866, 0.108, 0.105],
      ],
      x,
    );
    frame.panel(
      white,
      [
        [0.478, 0.827],
        [0.686, 0.935],
        [1.045, 1.021],
        [0.93, 0.938],
        [0.676, 0.843],
      ],
      0.034,
      s * 0.227,
    );
    frame.bar(ice, [s * 0.268, 0.793, 0.597], [s * 0.259, 0.858, 0.874], 0.012, 0.006);
    frame.bar(alloy, [x, 0.866, 0.875], [x, 0.866, 0.916], 0.116, 0.112, 20);
    frame.bar(graphite, [x, 0.866, 0.913], [x, 0.866, 0.998], 0.109, 0.083, 20);
    frame.bar(ice, [x, 0.866, 0.998], [x, 0.866, 1.002], 0.065, 0.068, 20);
    frame.bar(navy, [0, 0.989, 1.062], [s * 0.227, 1.006, 1.024], 0.029, 0.023);
    frame.bar(amber, [0, 0.991, 1.088], [s * 0.23, 1.008, 1.046], 0.014, 0.011);
    const jet = exhaust(group, [x, 0.866, 1], false);
    jet.rotation.y = s * 0.054;
    jets.push(jet);
    wings.push(wing(group, s));
  }
  frame.build(group);
  const roll = [wheel(group, true), wheel(group, false)];
  let prev = 0,
    distance = 0,
    deployment = 0;
  return (t: number, game: Game) => {
    instruments(game);
    const { speed, boosted: boost } = game;
    const air = game.flying && !game.falling;
    const dt = T.MathUtils.clamp(t - prev, 0, 0.1);
    prev = t;
    deployment = T.MathUtils.clamp(deployment + (air ? 1 : -1) * dt * 1.65, 0, 1);
    const k = T.MathUtils.smoothstep(deployment, 0, 1);
    distance += speed * dt * (1 - k);
    const length =
      (boost ? 6.5 : 0.08 + Math.abs(speed) * 0.016 + k * 2) * (1 + 0.07 * Math.sin(46 * t));
    const radius = boost ? 1.16 : 0.68 + 0.19 * k;
    for (const jet of jets) jet.scale.set(radius, radius, length);
    for (const animate of wings) animate(k, length, t);
    for (const move of roll) move(distance, k);
  };
}
