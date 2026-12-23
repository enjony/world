import * as T from "three";
import { batch } from "./moving-parts";
import { clamp, type XYZ } from "./survey";
import type { Explorer } from "./player";
import type { bicycle } from "./bicycle";

export { FollowCamera } from "./follow";

const jade = 0x14645e,
  teal = 0x198375,
  mint = 0x9cdacc,
  gold = 0xf5ad3f;
const ink = 0x1b3042,
  denim = 0x304760,
  cream = 0xfff2d7,
  sole = 0xcad6cd;
const hair = 0x2e2424,
  skin = 0xd69265,
  strap = 0x263741,
  leather = 0xaf5831;
const down = new T.Vector3(0, -1, 0);
type Parts = ReturnType<typeof batch>;

// Each articulated section is a single mesh using campus light and shadows.
function jacket(b: Parts) {
  function seam(points: XYZ[], r: number, color: number) {
    for (let i = 1; i < points.length; i++) {
      b.rod(points[i - 1]!, points[i]!, r, color);
      if (i < points.length - 1) b.dome(points[i]!, r, r, r, color);
    }
  }
  b.dome([0, 0, 0], 0.177, 0.126, 0.127, denim);
  b.add(
    new T.CylinderGeometry(0.213, 0.168, 0.393, 20).scale(1, 1, 0.66).translate(0, 0.246, 0),
    teal,
  );
  b.add(
    new T.CylinderGeometry(0.173, 0.17, 0.056, 20).scale(1, 1, 0.68).translate(0, 0.061, 0),
    jade,
  );
  b.dome([0, 0.437, 0], 0.233, 0.093, 0.141, teal);
  b.rod([0, 0.45, 0], [0, 0.6, 0], 0.077, skin, 0.065);
  b.dome([0, 0.51, 0.022], 0.143, 0.058, 0.122, cream);
  b.dome([0, 0.481, 0.064], 0.172, 0.068, 0.129, jade);
  b.rod([0, 0.076, -0.114], [0, 0.47, -0.146], 0.009, cream);
  for (const s of [-1, 1]) {
    seam(
      [
        [s * 0.094, 0.1, -0.088],
        [s * 0.145, 0.35, -0.114],
        [s * 0.138, 0.49, -0.057],
        [s * 0.142, 0.487, 0.071],
        [s * 0.09, 0.36, 0.162],
      ],
      0.025,
      strap,
    );
    b.rod([s * 0.144, 0.345, -0.116], [s * 0.14, 0.396, -0.102], 0.026, gold);
  }
  // A two-pocket daypack with piping, a woven X patch and a side bottle.
  b.dome([0, 0.276, 0.166], 0.19, 0.228, 0.121, ink);
  b.add(
    new T.CylinderGeometry(0.169, 0.18, 0.284, 20).scale(1, 1, 0.58).translate(0, 0.249, 0.182),
    ink,
  );
  seam(
    [
      [-0.166, 0.167, 0.204],
      [-0.148, 0.368, 0.225],
      [0, 0.462, 0.243],
      [0.148, 0.368, 0.225],
      [0.166, 0.167, 0.204],
    ],
    0.009,
    leather,
  );
  b.dome([0, 0.165, 0.252], 0.143, 0.096, 0.061, jade);
  b.rod([-0.118, 0.198, 0.291], [0.118, 0.198, 0.291], 0.008, gold);
  b.rod([0.082, 0.204, 0.301], [0.073, 0.162, 0.315], 0.008, leather);
  b.dome([0, 0.338, 0.282], 0.055, 0.056, 0.012, cream);
  for (const s of [-1, 1])
    b.rod([s * 0.023, 0.309, 0.294], [-s * 0.023, 0.367, 0.294], 0.008, jade);
  b.rod([0.177, 0.147, 0.177], [0.177, 0.312, 0.177], 0.035, mint);
  b.rod([0.177, 0.302, 0.177], [0.177, 0.331, 0.177], 0.027, gold);
  b.rod([0.173, 0.113, 0.177], [0.173, 0.212, 0.177], 0.044, denim);
}
function cap(b: Parts) {
  b.dome([0, 0.002, -0.012], 0.11, 0.139, 0.116, skin);
  b.dome([0, 0.035, 0.022], 0.124, 0.136, 0.128, hair);
  for (const s of [-1, 1]) {
    b.dome([s * 0.108, -0.013, -0.012], 0.022, 0.034, 0.023, skin);
    b.dome([s * 0.087, 0.022, -0.06], 0.033, 0.054, 0.04, hair);
    b.dome([s * 0.044, 0, -0.119], 0.009, 0.012, 0.007, hair);
  }
  b.dome([0, 0.088, 0.005], 0.14, 0.112, 0.147, cream);
  b.dome([0, 0.061, -0.126], 0.137, 0.02, 0.119, jade);
  b.add(
    new T.CylinderGeometry(0.138, 0.14, 0.03, 24).scale(1, 1, 1.05).translate(0, 0.063, 0.005),
    jade,
  );
  b.dome([0, 0.2, 0], 0.02, 0.012, 0.02, gold);
  b.rod([-0.047, 0.064, 0.149], [0.047, 0.064, 0.149], 0.012, gold);
}
function wings(b: Parts) {
  for (const s of [-1, 1]) {
    // Swept rigid wings with a raised tip and gold end stripe.
    const section = (x: number): XYZ => [s * x, 0.328 + x * x * 0.08, 0.205 + x * 0.26];
    const strip = (a: number, z: number, c: number) => {
      const p = section(a),
        q = section(z);
      const chord = (x: number) => 0.42 - 0.22 * x;
      const vertices: number[] = [];
      for (const [r, t] of [
        [p, a],
        [q, z],
      ] as const) {
        for (const [dy, dz] of [
          [0, 0],
          [0.045, 0.3],
          [0, 1],
          [-0.035, 0.3],
        ] as const)
          vertices.push(r[0], r[1] + dy, r[2] + chord(t) * dz);
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
      const indices = [
        0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 4, 5, 6, 4, 6, 7,
      ];
      g.setIndex(s > 0 ? indices.reverse() : indices);
      g.computeVertexNormals();
      b.add(g, c);
    };
    strip(0.06, 0.42, jade);
    strip(0.42, 1.13, cream);
    strip(1.13, 1.24, gold);
    strip(1.24, 1.39, teal);
    b.rod(section(0.09), section(1.39), 0.024, ink, 0.012);
    b.rod(section(1.39), [s * 1.47, 0.627, 0.68], 0.035, teal, 0.013);
  }
}

// Bend the knee forward and elbow back, in the plane of the joint target.
// The end remains attached to the pedal or handle even on steep treads.
function chain(top: T.Mesh, bottom: T.Mesh, length: number, bend: number) {
  const middle = new T.Vector3(),
    axis = new T.Vector3(),
    normal = new T.Vector3();
  function align(mesh: T.Mesh, a: T.Vector3, b: T.Vector3) {
    mesh.position.copy(a);
    axis.subVectors(b, a);
    mesh.scale.y = axis.length() / length;
    mesh.quaternion.setFromUnitVectors(down, axis.normalize());
  }
  return (root: T.Vector3, end: T.Vector3) => {
    axis.subVectors(end, root);
    const span = axis.length();
    axis.normalize();
    normal.set(0, 0, bend);
    normal.addScaledVector(axis, -normal.dot(axis)).normalize();
    middle
      .lerpVectors(root, end, 0.5)
      .addScaledVector(normal, Math.sqrt(Math.max(0, length * length - (span * span) / 4)));
    align(top, root, middle);
    align(bottom, middle, end);
  };
}

export function traveller(material: T.Material, small: boolean) {
  const group = new T.Group();
  group.name = "Campus traveller";
  const part = (name: string, make: (b: Parts) => void, parent: T.Object3D = group) => {
    const b = batch(material, small);
    make(b);
    const body = b.mesh(name);
    parent.add(body);
    return body;
  };
  const torso = part("Jacket and daypack", jacket);
  const head = part("Cap", cap, torso);
  head.position.set(0, 0.661, -0.022);
  const wing = part("Glider", wings, torso);
  const shade = new T.Mesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 p;void main(){gl_FragColor=vec4(.017,.034,.042,.44*(1.-smoothstep(.07,.5,length(p))));}",
    }),
  );
  group.add(shade);
  const sides = [-1, 1].map((s) => {
    const thigh = part("Trousers", (b) => {
      b.rod([0, 0, 0], [0, -0.45, 0], 0.091, denim, 0.062);
      b.dome([0, -0.006, 0], 0.09, 0.083, 0.087, denim);
      b.dome([0, -0.448, 0], 0.062, 0.069, 0.064, denim);
      b.rod([s * 0.069, -0.017, 0.035], [s * 0.052, -0.396, 0.03], 0.009, ink);
    });
    const shin = part("Cuff", (b) => {
      b.rod([0, 0, 0], [0, -0.14, 0], 0.061, denim, 0.066);
      b.rod([0, -0.14, 0], [0, -0.363, 0], 0.066, denim, 0.045);
      b.rod([0, -0.339, 0], [0, -0.379, 0], 0.051, ink);
      b.rod([0, -0.37, 0], [0, -0.45, 0], 0.037, cream);
      b.rod([0, -0.397, 0], [0, -0.408, 0], 0.038, jade);
    });
    const shoe = part("Trainer", (b) => {
      b.dome([0, -0.041, -0.043], 0.064, 0.05, 0.139, cream);
      b.dome([0, -0.069, -0.046], 0.067, 0.025, 0.143, sole);
      b.dome([0, -0.016, 0.019], 0.058, 0.049, 0.073, jade);
      b.rod([-0.048, -0.032, 0.073], [0.048, -0.032, 0.073], 0.011, gold);
      b.rod([0, 0, 0.084], [0, 0.033, 0.07], 0.009, cream);
    });
    const sleeve = part("Sleeve", (b) => {
      b.dome([0, -0.025, 0], 0.081, 0.087, 0.082, cream);
      b.rod([0, -0.017, 0], [0, -0.292, 0], 0.081, cream, 0.055);
      b.rod([0, -0.132, 0], [0, -0.173, 0], 0.074, jade, 0.071);
      b.rod([0, -0.179, 0], [0, -0.191, 0], 0.07, gold);
      b.dome([0, -0.29, 0], 0.055, 0.06, 0.055, cream);
    });
    const arm = part("Wrist", (b) => {
      b.rod([0, 0, 0], [0, -0.23, 0], 0.056, cream, 0.042);
      b.rod([0, -0.214, 0], [0, -0.247, 0], 0.047, jade, 0.044);
      b.rod([0, -0.242, 0], [0, -0.29, 0], 0.034, skin);
      b.dome([0, -0.298, 0], 0.04, 0.055, 0.045, skin);
    });
    const leg = chain(thigh, shin, 0.45, -1),
      elbow = chain(sleeve, arm, 0.295, 1);
    const hip = new T.Vector3(),
      shoulder = new T.Vector3(),
      hand = new T.Vector3();
    return (
      actor: Explorer,
      cycle: ReturnType<typeof bicycle> | undefined,
      phase: number,
      stride: number,
    ) => {
      const foot = shoe.position;
      hip.set(s * 0.096, 0, 0).add(torso.position);
      shoulder
        .set(s * 0.207, 0.424, 0)
        .applyQuaternion(torso.quaternion)
        .add(torso.position);
      const lift = Math.max(0, -s * Math.sin(phase)),
        swing = s * Math.cos(phase) * stride;
      if (cycle) {
        cycle.contacts(s, hand, foot);
        foot.y += 0.103;
        foot.z += 0.063;
        shoe.rotation.x = 0;
      } else if (actor.ride === "fly") {
        hand.set(s * 0.737, 1.21, 0.182);
        foot.set(s * 0.16, 0.27, 0.42 + s * 0.12);
        shoe.rotation.x = -0.68;
      } else if (!actor.canShoot) {
        foot.set(s * 0.12, 0.32, s * 0.24);
        hand.set(s * 0.46, 1.19, -0.19);
        shoe.rotation.x = -0.31;
      } else {
        foot.set(s * 0.112, 0.094 + lift * lift * 0.225 * stride, -0.32 * swing);
        shoe.rotation.x = -lift * 0.61 * stride;
        hand.set(s * (0.26 + 0.024 * stride), 0.82 + 0.092 * stride, -0.09 + 0.231 * swing);
      }
      leg(hip, foot);
      elbow(shoulder, hand);
    };
  });
  function update(actor: Explorer, cycle?: ReturnType<typeof bicycle>) {
    const flying = actor.ride === "fly";
    const stride = clamp(actor.speed / 3, 0, 1);
    const phase = actor.moved * 2.85;
    const stepping = !cycle && !flying && actor.canShoot;
    const sway = stepping && !actor.steady ? stride * Math.sin(phase) : 0;
    const bob = stepping ? 0.018 * stride * Math.cos(2 * phase) : 0;
    if (cycle) {
      group.position.copy(cycle.group.position);
      group.quaternion.copy(cycle.group.quaternion);
    } else {
      group.position.set(actor.x, actor.feet, actor.z);
      const heading =
        stepping && actor.speed > 0.12 ? Math.atan2(-actor.lateralSpeed, actor.forwardSpeed) : 0;
      group.rotation.set(
        0,
        actor.yaw + heading,
        flying ? clamp(-actor.lateralSpeed * 0.014, -0.29, 0.29) : 0,
        "YXZ",
      );
    }
    torso.position.set(
      0.017 * sway,
      cycle ? 1.017 : flying ? 1.02 : 0.936 - bob,
      cycle ? 0.127 : 0,
    );
    const lean = cycle ? -0.52 : flying ? -0.45 : -0.026 * actor.speed;
    torso.rotation.set(lean, -0.107 * sway, 0.03 * sway);
    head.rotation.set(-lean * 0.8 + actor.pitch * 0.32, 0.107 * sway, 0);
    wing.visible = flying;
    shade.visible = !flying;
    shade.scale.set(cycle ? 0.79 : 0.97, 1, cycle ? 2.27 : 1.19);
    shade.position.set(0, 0.028 - actor.height, 0);
    for (const pose of sides) pose(actor, cycle, phase, stride);
    group.visible = true;
  }
  return { group, update };
}
