import * as T from "three";
import type { ReflectionMap } from "./water";
import { frame } from "./mesh";
import { Work } from "./workshop";
import { museumShell } from "./museum-shell";
import {
  lightBase,
  courtLights,
  courtyard,
  doorRunner,
  gardenPines,
  museumFloor,
  museumPoint,
  pool,
  rearPlinth,
  streetLights,
  streetPots,
} from "./museum-plan";
import { local, museumGate as gate, sample, type Pose, type Vec } from "./geography";
import { Leaves, shrub, tree } from "./foliage";
import { Earth, Flags, Glass, Rock } from "./finishes";
import { registerMuseum } from "./walking";
import type { Shade } from "./contact";

const iron = 0x383b3c,
  trim = 0x52545a,
  edge = 0x88847e,
  white = 0xf6f2e8;
function gateFrame(b: Work) {
  const { at, box } = frame(b, gate.x, gate.z, gate.angle);
  const member = (a: Vec, c: Vec, w = 0.096, h = w, t = iron) =>
    b.beam(at(...a), at(...c), w, h, t);
  b.surface = 0;
  // 8 equal bays. Paired diagonal braces carry the two projecting
  // canopies and the open central clerestory, visible through the gate.
  for (const s of [-1, 1]) {
    box(0, 4.067, s * 2.66, 8.86, 0.373, 0.229, iron);
    box(0, 4.248, s * 2.66, 8.81, 0.056, 0.28, edge);
    box(0, 5.008, s * 4.43, 11.56, 0.164, 0.15, trim);
    box(0, 6.577, s * 1.489, 11.58, 0.181, 0.164, iron);
    box(0, 7.162, s * 1.72, 11.63, 0.152, 0.187, trim);
    for (let j = -4; j <= 4; j++) {
      const x = j * 1.417;
      // Keep the cap proud of the glass along the full sloping seam.
      member([x, 6.743, s * 1.45], [x, 5.135, s * 4.89], 0.096, 0.196, trim);
      member([x, 8.116, 0], [x, 7.216, s * 1.86], 0.092, 0.163, trim);
      member([x, 6.02, s * 2.58], [x, 7.38, s * 1.504], 0.072, 0.083, edge);
      member([x, 6.018, s * 2.58], [x, 5.018, s * 4.409], 0.086);
      box(x, 5.032, s * 4.91, 0.134, 0.119, 0.127, 0xd6ceb9);
      if (Math.abs(j) > 2) continue;
      member([x, 4.225, s * 2.66], [x, 5.09, s * 4.4], 0.056, 0.087);
      member([x, 4.225, s * 2.66], [x, 6.725, s * 1.43], 0.058, 0.086);
      if (j)
        member([x, 4.225, s * 2.66], [x + Math.sign(x) * 1.414, 6.784, s * 1.47], 0.056, 0.074);
    }
    box(4.273 * s, 2.491, 0, 0.607, 4.994, 6.077, 0x514f4b);
    box(4.274 * s, 0.231, 0, 0.643, 0.466, 6.127, iron);
    for (const v of [-2.79, 2.79]) {
      box(s * 4.277, 2.633, v, 0.702, 5.267, 0.441, trim);
      member([s * 4.2, 4.27, v], [s * 5.664, 5.1, v * 1.544], 0.108, 0.159);
    }
    for (let j = -3; j <= 3; j++) box(s * 3.951, 2.075, j * 0.101, 0.117, 3.684, 0.044, iron);
    for (const y of [0.26, 2.62, 3.87]) box(3.926 * s, y, 0, 0.134, 0.089, 0.754, iron);
    // The west wall has an open rhythm of panels. Leave the eastern
    // return clear for the raised characters on the white plaster.
    for (let j = 0; j < 4 && s < 0; j++) {
      const x = s * (8.71 + j * 2.388);
      box(x, 3.716, 3.801, 0.083, 0.831, 0.189, trim);
      box(x, 3.31, 3.806, 2.389, 0.113, 0.191, trim);
    }
    for (const v of [-1, 1])
      member([s * 4.266, 4.24, 2.57 * v], [s * 4.277, 6.669, 1.546 * v], 0.151, 0.204);
  }
  box(0, 8.183, 0, 11.71, 0.141, 0.193, trim);
  for (let i = -3; i <= 3; i++) box(i * 1.389, 6.505, 0, 0.125, 0.19, 3.125, iron);
  const lettering = (label: string, y: number, w: number, h: number) => {
    b.signs.push({
      label,
      p: at(10.44, y, 3.855),
      angle: gate.angle,
      width: w,
      height: h,
      dark: false,
      lettersOnly: true,
    });
  };
  lettering("苏州博物馆", 2.044, 3.874, 0.756);
  lettering("SUZHOU MUSEUM", 1.588, 3.76, 0.285);
  // The small stone fret above the inscription follows the gate silhouette.
  for (const s of [-1, 1]) {
    box(10.44 + s * 0.192, 2.622, 3.836, 0.046, 0.414, 0.08, edge);
    box(10.44, 2.622 + s * 0.19, 3.836, 0.353, 0.04, 0.08, edge);
    member([10.44, 2.62, 3.836], [10.44 + s * 0.141, 2.53, 3.836], 0.067, 0.036, edge);
  }
  box(10.44, 2.669, 3.836, 0.353, 0.038, 0.08, edge);
}

// Ring of a square reveal, exact across all four corners. The centre is a
// real opening. Behind it the vestibule continues to the second glass wall.
function moonScreen(b: Work) {
  const { at } = frame(b, gate.x, gate.z, gate.angle);
  const size = 1.327;
  const outline = (i: number, v: number, outer: boolean) => {
    const a = (i * Math.PI) / 32,
      x = Math.cos(a),
      y = Math.sin(a);
    const r = outer ? size / Math.max(Math.abs(x), Math.abs(y)) : 0.934;
    return at(x * r, 1.407 + y * r, v);
  };
  b.surface = 0;
  for (let i = 0; i < 64; i++) {
    const h = (j: number, v: number) => outline(j, v, false),
      q = (j: number, v: number) => outline(j, v, true);
    const front = -22.967,
      rear = -23.111;
    b.quad(q(i, front), q(i + 1, front), h(i + 1, front), h(i, front), 0xbebfb9);
    b.quad(q(i + 1, rear), q(i, rear), h(i, rear), h(i + 1, rear), 0x777978);
    b.quad(h(i, front), h(i + 1, front), h(i + 1, rear), h(i, rear), iron);
    b.quad(q(i + 1, front), q(i, front), q(i, rear), q(i + 1, rear), trim);
  }
}

function hall(b: Work) {
  const { at, box } = frame(b, gate.x, gate.z, gate.angle);
  b.surface = 0;
  for (const [x, z] of courtLights) {
    box(x, 0.197, z, lightBase.width, 0.376, lightBase.depth, iron);
    box(x, 0.545, z, 0.305, 0.339, 0.348, 0xc3c9ba);
    box(x, 0.762, z, 0.415, 0.12, 0.423, trim);
    for (const a of [-1, 1])
      for (const c of [-1, 1]) box(x + a * 0.155, 0.54, z + c * 0.169, 0.042, 0.357, 0.043, iron);
  }
  // An inset entry bay between the measured diagonal granite returns.
  // Keep its glazing behind the sill and the circular stone screen.
  b.surface = Glass;
  box(0.031, 1.553, -26.868, 8.91, 3.008, 0.185, 0x35444a);
  box(0.031, 5.513, -23.2, 8.9, 5.627, 0.223, 0x263338);
  b.surface = 0;
  box(0.022, 0.013, -24.9, 8.611, 0.132, 4.69, 0x686767);
  box(0, 2.835, -24.969, 8.791, 0.239, 3.912, iron);
  box(0, 2.778, -22.99, 8.86, 0.172, 0.182, edge);
  box(0, 2.773, -22.876, 0.303, 0.067, 0.108, iron);
  box(0, 5.623, -23.043, 8.866, 0.135, 0.136, iron);
  box(0.039, 8.272, -23.075, 8.97, 0.304, 0.269, trim);
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.88;
    box(x, 4.187, -23.033, 0.062, 2.797, 0.11, iron);
    box(x, 1.466, -26.756, 0.062, 2.825, 0.127, iron);
  }
  for (const s of [-1, 1]) {
    b.surface = Glass;
    box(s * 3.755, 1.435, -23.223, 1.273, 2.732, 0.188, 0x2e4344);
    box(s * 2.212, 1.387, -23.614, 1.658, 2.65, 0.097, 0x42605c);
    b.surface = 0;
    box(s * 3.124, 1.443, -23.054, 0.145, 2.813, 0.238, trim);
    box(s * 1.378, 1.424, -23.05, 0.099, 2.793, 0.175, trim);
    box(s * 1.63, 1.163, -23.488, 0.051, 0.682, 0.128, 0xb79461);
    for (let i = 0; i < 5; i++) {
      const x = 1.81 + 0.552 * i;
      box(s * x, 1.343, x < 3 ? -23.552 : -23.111, 0.052, 0.052, 0.007, 0xd4d2c6);
    }
    box(s * 4.398, 4.186, -23.046, 0.289, 8.371, 0.422, trim);
    // Upper stucco spandrels end at the pitch of the triangular fanlight.
    const face = (x: number, y: number) => at(x, y, -23.005);
    const panel: [Vec, Vec, Vec, Vec] = [
      face(0, 7.615),
      face(s * 4.405, 5.571),
      face(s * 4.405, 8.217),
      face(0, 8.217),
    ];
    if (s < 0) panel.reverse();
    b.quad(...panel, white);
    b.beam(at(0, 7.612, -22.98), at(s * 4.449, 5.58, -22.98), 0.174, 0.21, trim);
    // Each half has two triangular panes. Rafters change pitch on the
    // diagonal fold and return to the lintel, leaving the lamps free.
    const end = s < 0 ? -4.402 : 4.474,
      lip = s < 0 ? -18.817 : -18.754;
    const front = (t: number, offset: number) =>
      at(0.036 + (end - 0.036) * t, 5.647 - 2.197 * t - offset, -18.785 + (lip + 18.785) * t);
    const fold = (t: number, offset: number) =>
      at(0.042 + (end - 0.042) * t, 5.636 - 2.186 * t - offset, -23.127 + (lip + 23.127) * t);
    const outside = front(1, 0.044);
    b.beam(front(0, 0.044), outside, 0.181, 0.205, trim);
    b.beam(front(0, 0.158), front(1, 0.158), 0.12, 0.045, 0xd3d0ba);
    b.beam(fold(0, 0.098), fold(1, 0.098), 0.144, 0.139, trim);
    b.beam(at(s * 4.409, 3.263, -23.046), front(1, 0.187), 0.129, 0.149, iron);
    b.beam(at(s * 4.409, 5.57, -23.061), outside, 0.136, 0.156, trim);
    for (let j = 1; j < 4; j++) {
      const t = j / 4;
      b.beam(front(t, 0.142), fold(t, 0.142), 0.068, 0.104, iron);
      b.beam(fold(t, 0.142), at(0.042 + (end - 0.042) * t, 5.493, -23.12), 0.068, 0.104, iron);
    }
    box(s * 10.68, 1.786, -28.275, 10.044, 3.602, 0.343, white);
    box(s * 10.73, 3.536, -28.271, 10.129, 0.193, 0.509, trim);
    box(s * 10.662, 0.286, rearPlinth.v, 10.094, 0.607, rearPlinth.depth, trim);
  }
  box(0, 6.503, -23.026, 0.086, 1.954, 0.197, iron);
  moonScreen(b);
}
function court(b: Work, leaves: Leaves) {
  const { box } = frame(b, gate.x, gate.z, gate.angle);
  // Paired lanterns along Dongbei, with the same bases used by the walk.
  b.surface = 0;
  for (const u of streetLights) {
    const [x, z] = museumPoint(u, 6.19);
    b.pole(x, 0.025, z, 0.146, 0.128, iron, 8);
    b.pole(x, 0.153, z, 0.108, 0.813, iron, 8, 0.088);
    b.pole(x, 0.966, z, 0.058, 3.319, iron, 8, 0.044);
    box(u, 4.138, 6.19, 1.084, 0.064, 0.106, iron);
    for (const s of [-1, 1]) {
      const a = u + 0.343 * s;
      box(a, 3.796, 6.19, 0.357, 0.576, 0.256, 0xd2d6cc);
      for (const sign of [-1, 1]) {
        box(a, 3.796 + sign * 0.298, 6.19, 0.421, 0.049, 0.302, iron);
        box(a + sign * 0.18, 3.796, 6.19, 0.037, 0.581, 0.282, iron);
      }
    }
  }
  b.surface = Flags;
  box(-2.278, -0.015, 5.958, 108.23, 0.098, 5.79, 0xb5ada2);
  box(0, 0, -14.29, 32.42, 0.112, 28.58, 0xc2b5a1);
  box(0, 0.002, 1.8125, 8.502, 0.108, 3.625, 0x928776);
  b.patch(courtyard, [], 0.065, 0x898886);
  for (const s of [-1, 1]) {
    box(s * 3.889, 0.05, -9.297, 0.269, 0.048, 26.12, 0x62656b);
    box(s * 4.158, 0.05, -9.297, 0.101, 0.051, 26.12, 0xdfd7c3);
    box(0, 0.051, -10.326 + s * 2.737, 31.462, 0.039, 0.16, 0x595a59);
    box(
      0,
      doorRunner.top - 0.0195,
      doorRunner.v * s,
      doorRunner.width,
      0.039,
      doorRunner.depth,
      0x857d72,
    );
  }
  // Stone tree wells on the street and two low garden pines flanking
  // the cross-shaped stone inlay. The centre remains open in both axes.
  for (const [i, [u, v]] of [
    ...gardenPines,
    ...streetPots.map((x) => [x, 5.46] as const),
  ].entries()) {
    const [x, z] = museumPoint(u, v);
    const pine = i < 2;
    const r = pine ? 1.96 : 0.85;
    b.surface = Rock;
    b.pole(x, 0.019, z, r * 0.91, 0.413, trim, 8, r * 0.964);
    b.pole(x, 0.42, z, r, 0.103, 0x878579, 8);
    b.surface = Earth;
    b.pole(x, 0.514, z, r * 0.863, 0.029, 0x413b28, 8);
    if (pine || i === 2 || i === 5 || i === 8)
      tree(b, leaves, x, z, 3305 + i, pine ? 0.696 : 1.066, !pine, false, 0.15);
    for (let j = 0; j < 13; j++) {
      const a = 2.4 * j;
      shrub(
        leaves,
        [x + Math.cos(a) * r * 0.627, 0.514, z + Math.sin(a) * r * 0.627],
        (pine ? 0.676 : 0.533) + 0.156 * sample(i * 13 + j),
        435 + i * 19 + j,
        0x587539,
      );
    }
  }
}
export function details(b: Work, leaves = new Leaves()) {
  gateFrame(b);
  hall(b);
  court(b, leaves);
}
// Clip the reflection to the individual panes behind the stone, thin
// mullions and door handles. The circular opening is left unobstructed.
export function entranceGlass(map: ReflectionMap) {
  const b = new Work();
  const { at } = frame(b, gate.x, gate.z, gate.angle);
  function pane(left: number, right: number, low: number, top: number, v: number) {
    b.quad(at(left, low, v), at(right, low, v), at(right, top, v), at(left, top, v), 0xffffff);
  }
  for (const [left, right, v] of [
    [1.391, 3.04, -23.561],
    [3.195, 4.25, -23.121],
  ] as const) {
    pane(left, right, 0.098, 2.694, v);
    pane(-right, -left, 0.098, 2.694, v);
  }
  pane(-4.27, 4.27, 2.828, 5.602, -23.079);
  b.tri(at(-4.275, 5.61, -23.079), at(4.275, 5.61, -23.079), at(0, 7.62, -23.079), 0xffffff);
  const fade = { value: 1 },
    span = { value: new T.Vector2(1, 1) };
  const material = new T.ShaderMaterial({
    uniforms: { reflected: map.reflected, projection: map.projection, fade, span },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform mat4 projection;
      varying vec4 screen;
      varying vec3 eye, axis;
      void main(){
        screen=projection*vec4(position,1.);
        eye=cameraPosition-position;
        axis=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D reflected;
      uniform float fade;
      uniform vec2 span;
      varying vec4 screen;
      varying vec3 eye,axis;
      void main(){
        vec2 uv=screen.xy/max(screen.w,0.0001);
        vec2 margin=min(uv,1.-uv);
        float edge=smoothstep(0.,.016,min(margin.x,margin.y));
        float angle=clamp(dot(normalize(eye),normalize(axis)),0.,1.);
        float strength=.49+.43*pow(1.-angle,5.);
        vec3 view=texture2D(reflected,uv*span).rgb;
        gl_FragColor=vec4(view*vec3(.70,.87,1.),fade*strength*edge);
        #include <colorspace_fragment>
      }`,
  });
  const glass = b.finish("前院玻璃倒影", material);
  glass.visible = glass.castShadow = glass.receiveShadow = false;
  const center = new T.Vector3(...at(0, 3.1, -23.077));
  const eye = new T.PerspectiveCamera(),
    frustum = new T.Frustum(),
    clip = new T.Matrix4();
  const sphere = glass.geometry.boundingSphere!;
  function capture(camera: T.PerspectiveCamera, target: T.WebGLRenderTarget) {
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!frustum.setFromProjectionMatrix(clip).intersectsSphere(sphere)) return;
    // Project the actual window bounds from the same eye. This excludes
    // side streets from the reflected frustum. A full-screen panel, or
    // a viewer inside the bounding sphere, uses the full camera instead.
    const distance = camera.position.distanceTo(sphere.center);
    span.value.set(1, 1);
    if (distance < 10) return camera;
    eye.position.copy(camera.position);
    eye.lookAt(sphere.center);
    eye.fov = T.MathUtils.radToDeg(2 * Math.asin((1.08 * sphere.radius) / distance));
    eye.near = camera.near;
    eye.far = camera.far;
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    const resolution = Math.min(1, Math.max(0.32, (1.35 * eye.fov) / camera.fov));
    const w = Math.ceil(target.width * resolution),
      h = Math.ceil(target.height * resolution);
    target.viewport.set(0, 0, w, h);
    target.scissor.copy(target.viewport);
    target.scissorTest = true;
    span.value.set(w / target.width, h / target.height);
    return eye;
  }
  const front = { pane: glass, center, yaw: -gate.angle, capture };
  function face({ x, z }: Pick<Pose, "x" | "z">) {
    const [u, v] = local(x, z, gate, gate.angle);
    if (v < -22.82 || v > 23 || Math.abs(u) > 17) return;
    fade.value =
      (1 - T.MathUtils.smoothstep(Math.abs(u), 12, 17)) * (1 - T.MathUtils.smoothstep(v, 18, 23));
    return front;
  }
  return { glass, face };
}
export function museum(material: T.Material, leaf: T.Material, map?: ReflectionMap) {
  const b = new Work(),
    leaves = new Leaves();
  museumShell(b, true);
  details(b, leaves);
  const root = b.build("苏州博物馆 · 东北街", material);
  const facade = map && entranceGlass(map);
  if (facade) root.add(facade.glass);
  leaves.addTo(root, leaf);
  registerMuseum(museumFloor);
  function shadow({ spot }: Shade) {
    for (const [u, v] of gardenPines) spot(...museumPoint(u, v), 3.757, 0.76);
    for (const u of streetPots) spot(...museumPoint(u, 5.46), 1.65, 0.71);
    for (const s of [-1, 1]) {
      spot(...museumPoint(4.5 * s, 0), 1.51, 0.85, 5.2, gate.angle);
      spot(...museumPoint(15.86 * s, -14.3), 2.622, 0.76, 20.92, gate.angle);
    }
    spot(...museumPoint(0, -23.63), 10.61, 0.78, 5.787, gate.angle);
  }
  return { root, shadow, glass: facade?.face, survey: { ponds: [[pool]], paths: [], outline: [] } };
}
