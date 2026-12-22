import * as T from "three";
import { contact } from "./details";
import { gatePoint, gates } from "./gates";
import { terrainHeight } from "./relief";
import { Form, limbs, portrait } from "./pedestrian-shapes";

const navy = 0x162539,
  blue = 0x285887,
  gold = 0xf2ba48,
  skin = 0xffc99e;
const gate = gates.find((g) => g.id === "danan")!;
const here = gatePoint(gate, 4.9, 16);

// The mortarboard shades her eyes. A small, warm reflected fill keeps the
// expression readable in the shade without relighting the street.
function portraitFill() {
  const material = new T.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      "outgoingLight += diffuseColor.rgb * vec3(0.32, 0.28, 0.23);\n#include <opaque_fragment>",
    );
  };
  return material;
}

function expression(smile: number) {
  const details = new Form();
  details.oval(
    0xac4e45,
    0,
    0.04,
    -0.105,
    0.024 + smile * 0.009,
    0.005 + smile * 0.003,
    0.003,
    0,
    16,
  );
  details.oval(0xfff5df, 0, 0.042, -0.109, 0.023, 0.0001 + smile * 0.0038, 0.001, 0, 16);
  for (const s of [-1, 1]) {
    details.oval(
      0x392021,
      0.036 * s,
      0.116 + smile * 0.004,
      -0.096,
      0.021,
      0.0035,
      0.005,
      -0.004 * s,
      10,
    );
    details.oval(0xfff7ed, 0.036 * s, 0.094, -0.096, 0.017, 0.009 - smile * 0.002, 0.005, 0, 12);
    details.oval(0x25171b, 0.034 * s, 0.094, -0.101, 0.008, 0.009 - smile * 0.002, 0.004, 0, 10);
    details.oval(0xffffff, 0.034 * s - 0.002, 0.097, -0.105, 0.0026, 0.0026, 0.001);
    details.oval(0x3a2929, 0.036 * s, 0.1 - smile * 0.001, -0.098, 0.017, 0.0029, 0.003, 0, 12);
  }
  const geometry = details.shape();
  const positions = geometry.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      y = positions.getY(i);
    if (y < 0.06) {
      const corner = (x / 0.033) ** 2;
      positions.setY(i, y + (0.005 + 0.009 * smile) * corner);
      positions.setZ(i, positions.getZ(i) + 0.007 * corner);
    } else {
      const u = (Math.abs(x) - 0.036) / 0.021;
      positions.setZ(i, positions.getZ(i) + 0.008 * u);
      if (y > 0.109) positions.setY(i, y - 0.005 * u * u);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

function regalia() {
  const cloth = new Form();
  cloth.loft(
    navy,
    [
      [-0.54, 0.27, 0.195],
      [-0.51, 0.27, 0.195],
      [-0.22, 0.235, 0.162],
      [0.18, 0.17, 0.112],
      [0.36, 0.2, 0.129],
      [0.421, 0.226, 0.105],
      [0.446, 0.173, 0.099],
      [0.47, 0.081, 0.076],
    ],
    20,
  );
  cloth.loft(
    0xf9f7e9,
    [
      [0.281, 0.025, 0.012, -0.124],
      [0.418, 0.09, 0.065, -0.063],
      [0.493, 0.068, 0.075],
    ],
    12,
  );
  // A V-shaped satin hood and the two embroidered stripes.
  for (const s of [-1, 1]) {
    cloth.loft(blue, [
      [0.097, 0.008, 0.009, -0.131, 0.01 * s],
      [0.155, 0.043, 0.018, -0.13, 0.043 * s],
      [0.372, 0.065, 0.021, -0.115, 0.116 * s],
      [0.449, 0.056, 0.054, -0.061, 0.123 * s],
      [0.462, 0.046, 0.08, 0, 0.112 * s],
    ]);
    cloth.loft(gold, [
      [0.098, 0.004, 0.004, -0.141, 0.009 * s],
      [0.176, 0.006, 0.007, -0.147, 0.059 * s],
      [0.422, 0.005, 0.005, -0.103, 0.147 * s],
    ]);
    for (let i = 0; i < 3; i++) {
      const x = s * (0.066 + i * 0.053);
      cloth.loft(0x1a2d42, [
        [-0.53, 0.018, 0.018, -0.181 + i * 0.026, x * 1.2],
        [-0.13, 0.028, 0.016, -0.129 + i * 0.023, x],
        [0.09, 0.016, 0.014, -0.1 + i * 0.023, x * 0.87],
      ]);
    }
  }
  cloth.oval(gold, 0, 0.143, -0.152, 0.023, 0.023, 0.008);
  const sleeve = new Form();
  sleeve.loft(navy, [
    [-0.31, 0.098, 0.094],
    [-0.19, 0.094, 0.082],
    [0, 0.08, 0.085],
    [0.055, 0.047, 0.067],
  ]);
  sleeve.loft(blue, [
    [-0.289, 0.099, 0.096],
    [-0.255, 0.098, 0.094],
  ]);
  const cuff = new Form();
  cuff.loft(navy, [
    [-0.25, 0.108, 0.082],
    [-0.188, 0.1, 0.089],
    [-0.092, 0.085, 0.078],
    [0.062, 0.078, 0.076],
  ]);
  cuff.loft(gold, [
    [-0.224, 0.11, 0.089],
    [-0.215, 0.11, 0.09],
  ]);
  cuff.loft(0xf4efd9, [
    [-0.278, 0.047, 0.042],
    [-0.2, 0.056, 0.054],
  ]);
  const hand = new Form();
  hand.oval(skin, 0, -0.3, 0, 0.05, 0.066, 0.025);
  for (let i = 0; i < 4; i++)
    hand.oval(
      skin,
      (i - 1.5) * 0.024,
      -0.358,
      0,
      0.011,
      [0.037, 0.049, 0.055, 0.048][i]!,
      0.012,
      (1.5 - i) * 0.004,
    );
  hand.oval(skin, -0.053, -0.314, -0.009, 0.014, 0.039, 0.019, 0.022);
  return { robe: cloth.shape(), upper: sleeve.shape(), lower: cuff.shape(), hand: hand.shape() };
}

export function graduate() {
  const floor = terrainHeight(here.x, here.z);
  const figure = new T.Group();
  figure.name = "阿禾";
  figure.position.set(here.x, floor + 0.024, here.z);
  figure.rotation.y = gate.yaw + Math.PI;
  contact(figure, 1.02, 0.71);
  const cloth = new T.MeshLambertMaterial({ vertexColors: true });
  const kit = regalia(),
    legs = limbs();
  function piece(
    parent: T.Object3D,
    geo: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    color?: number,
  ) {
    const part = new T.Mesh(
      geo,
      color === undefined ? cloth : new T.MeshLambertMaterial({ color }),
    );
    parent.add(part);
    part.position.set(x, y, z);
    part.castShadow = part.receiveShadow = true;
    return part;
  }
  for (const s of [-1, 1]) {
    piece(figure, legs.calf, s * 0.099, 0.47, 0, 0x252531);
    piece(figure, legs.shoe, s * 0.099, 0.077, 0).rotation.y = -s * 0.123;
  }
  const body = piece(figure, kit.robe, 0, 0.91, 0);
  const face = piece(body, portrait(3, true), 0, 0.558, 0);
  const calm = expression(0),
    smile = expression(1);
  calm.morphAttributes.position = [smile.getAttribute("position")];
  calm.morphAttributes.normal = [smile.getAttribute("normal")];
  const features = piece(face, calm, 0, 0, 0);
  features.material = face.material = portraitFill();
  piece(face, new T.CylinderGeometry(0.113, 0.112, 0.093, 18), 0, 0.203, 0, navy);
  const cap = piece(face, new T.BoxGeometry(0.347, 0.019, 0.347), 0, 0.256, 0, navy);
  cap.rotation.y = 0.72;
  piece(face, new T.CylinderGeometry(0.013, 0.013, 0.011, 10), 0, 0.268, 0, gold);
  const tassel = new T.Group();
  face.add(tassel);
  tassel.position.set(-0.171, 0.26, -0.063);
  piece(tassel, new T.CylinderGeometry(0.003, 0.004, 0.132, 6), 0, -0.066, 0, gold);
  piece(tassel, new T.CylinderGeometry(0.007, 0.021, 0.102, 10), 0, -0.179, 0, 0xe89326);
  const holding = piece(body, kit.upper, -0.207, 0.382, 0);
  holding.rotation.set(0.14, 0, -0.24);
  const arm = piece(holding, kit.lower, 0, -0.286, 0);
  arm.rotation.set(1.17, 0, 0.82);
  const scroll = piece(
    arm,
    new T.CylinderGeometry(0.034, 0.034, 0.342, 24),
    0,
    -0.31,
    -0.02,
    0xfff6ce,
  );
  scroll.rotation.z = -1.25;
  const grip = new Form();
  grip.oval(skin, 0.044, 0.012, 0.016, 0.041, 0.05, 0.038);
  for (let i = 0; i < 4; i++) {
    const y = 0.043 - 0.022 * i;
    grip.oval(skin, -0.007, y, -0.034, 0.045, 0.011, 0.013, 0.006);
    grip.oval(skin, -0.039, y, -0.009, 0.014, 0.011, 0.026);
  }
  grip.oval(skin, 0.035, 0.034, -0.025, 0.012, 0.044, 0.016, -0.014);
  piece(scroll, grip.shape(), 0, 0, 0);
  for (const end of [-0.172, 0.172]) {
    piece(scroll, new T.CylinderGeometry(0.023, 0.023, 0.002, 18), 0, end, 0, 0x997450);
  }
  piece(scroll, new T.CylinderGeometry(0.036, 0.036, 0.035, 18), 0, -0.068, 0, 0xb3322d);
  for (const edge of [-0.086, -0.05]) {
    piece(scroll, new T.CylinderGeometry(0.037, 0.037, 0.003, 18), 0, edge, 0, gold);
  }
  const shoulder = piece(body, kit.upper, 0.207, 0.382, 0);
  const elbow = piece(shoulder, kit.lower, 0, -0.286, 0);
  const hand = piece(elbow, kit.hand, 0, 0, 0);
  const eye = gatePoint(gate, 5.04, 19.12);
  const aim = gatePoint(gate, 4.63, 16);
  return {
    figure,
    cap,
    face,
    hand,
    camera: [eye.x, floor + 1.08, eye.z, aim.x, floor + 1.27, aim.z, 28] as const,
    animate(t: number, sinceCall: number) {
      const k =
        T.MathUtils.smoothstep(sinceCall, 0, 0.68) *
        (1 - T.MathUtils.smoothstep(sinceCall, 3.1, 3.88));
      const swing = Math.sin(sinceCall * 6.45) * k;
      features.morphTargetInfluences![0] =
        T.MathUtils.smoothstep(sinceCall, 0.08, 0.52) *
        (1 - T.MathUtils.smoothstep(sinceCall, 3.4, 4.25));
      shoulder.rotation.set(0.093 + k * 0.19, 0, 0.235 + 1.1 * k);
      elbow.rotation.set(0.155 + 0.24 * k, 0, 0.01 + k * 1.57 + 0.29 * swing);
      hand.rotation.z = 0.17 * swing;
      const breath = Math.sin(t * 2.32);
      body.position.y = 0.91 + 0.004 * breath;
      body.rotation.set(-0.028 * k, 0.048 * k, -0.056 * k);
      face.rotation.set(
        -0.108 + 0.025 * k + 0.016 * breath,
        0.044 - 0.04 * k,
        0.114 * k + 0.019 * breath,
      );
      tassel.rotation.z = Math.sin(t * 4) * 0.055 + swing * 0.07;
      return k;
    },
  };
}
