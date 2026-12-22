import * as T from "three";

type P = [number, number, number];
const sides = [-1, 1] as const;
const tau = Math.PI * 2;
const ink = 0x17212d,
  rubber = 0x171923,
  silver = 0xbccbd1,
  gold = 0xfbb057,
  pearl = 0xfff1d3;

// Assemble each rigid part once. The resulting mesh carries no material groups.
class Parts {
  private xyz: number[] = [];
  private rgb: number[] = [];
  private normals: number[] = [];
  private indices: number[] = [];
  private color = new T.Color();

  add(shape: T.BufferGeometry, p: P, color: number) {
    const base = this.xyz.length / 3;
    const { position, normal } = shape.attributes;
    const c = this.color.set(color);
    for (let i = 0; i < position!.count; i++) {
      this.xyz.push(position!.getX(i) + p[0], position!.getY(i) + p[1], position!.getZ(i) + p[2]);
      this.normals.push(normal!.getX(i), normal!.getY(i), normal!.getZ(i));
      this.rgb.push(c.r, c.g, c.b);
    }
    for (const i of shape.index!.array) this.indices.push(base + i);
    shape.dispose();
  }
  oval(p: P, radii: P, color: number, pitch = 0, n = 12) {
    const shape = new T.SphereGeometry(1, n, Math.ceil(n / 1.6)).scale(...radii);
    if (pitch) shape.rotateX(pitch);
    this.add(shape, p, color);
  }
  box(p: P, size: P, color: number, pitch = 0) {
    this.add(new T.BoxGeometry(...size).rotateX(pitch), p, color);
  }
  rod(a: P, b: P, r: number, color: number, end = r, segments = 8) {
    const start = new T.Vector3(...a),
      vector = new T.Vector3(...b).sub(start);
    const mid = start.addScaledVector(vector, 0.5);
    const shape = new T.CylinderGeometry(end, r, vector.length(), segments);
    shape.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), vector.normalize()),
    );
    this.add(shape, [mid.x, mid.y, mid.z], color);
  }
  line(points: P[], r: number, color: number) {
    for (let i = 1; i < points.length; i++) this.rod(points[i - 1]!, points[i]!, r, color, r, 6);
  }
  // Sweep successive counterclockwise profiles in the direction of travel.
  skin(rings: P[][], color: number, capped = true) {
    const points = rings.flat(),
      n = rings[0]!.length,
      last = points.length - n;
    const index: number[] = [];
    for (let k = 0; k < last; k += n)
      for (let i = 0; i < n; i++) {
        const a = k + i,
          b = k + ((i + 1) % n);
        index.push(a, b, a + n, b, b + n, a + n);
      }
    if (capped)
      for (let i = 1; i < n - 1; i++) {
        index.push(0, i + 1, i, last, last + i, last + i + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points.flat(), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    this.add(g, [0, 0, 0], color);
  }
  mesh(material: T.Material) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(this.normals, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.rgb, 3));
    g.setIndex(this.indices);
    return new T.Mesh(g, material);
  }
}

function paint(shininess = 22, specular = 0x36393e) {
  return new T.MeshPhongMaterial({ vertexColors: true, shininess, specular });
}

function lamps() {
  return new T.MeshBasicMaterial({ vertexColors: true });
}

// The city sun's shadow map is cached. Keep moving contact shadows self-contained.
function shadow(rx: number, rz: number) {
  const g = new T.CircleGeometry(1, 32).rotateX(-Math.PI / 2).scale(rx, 1, rz);
  const rgba = new Float32Array(g.attributes.position!.count * 4);
  rgba[3] = 0.68;
  g.setAttribute("color", new T.BufferAttribute(rgba, 4));
  const mesh = new T.Mesh(
    g,
    new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  );
  mesh.position.y = 0.016;
  return mesh;
}

function wheel(radius: number, width: number, scooter: boolean) {
  const b = new Parts(),
    rim = radius * 0.69,
    h = width / 2;
  function turn(section: [number, number][], color: number) {
    b.skin(
      section.map(([x, r]) =>
        Array.from(
          { length: 28 },
          (_, i): P => [x, r * Math.cos((i * tau) / 28), r * Math.sin((i * tau) / 28)],
        ),
      ),
      color,
      false,
    );
  }
  turn(
    [
      [-h * 0.92, rim],
      [-h, radius * 0.87],
      [-h * 0.84, radius * 0.97],
      [-h * 0.6, radius],
      [h * 0.6, radius],
      [h * 0.84, radius * 0.97],
      [h, radius * 0.87],
      [h * 0.92, rim],
    ],
    rubber,
  );
  b.rod([-h * 0.66, 0, 0], [h * 0.66, 0, 0], rim, 0x28303a, rim, 24);
  for (const s of scooter ? sides : [1]) {
    const x = s * h;
    const lip: [number, number][] = [
      [x * 0.63, rim],
      [x * 0.92, rim * 1.04],
      [x * 0.96, rim * 0.92],
      [x * 0.63, rim * 0.89],
    ];
    turn(s > 0 ? lip : lip.reverse(), silver);
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6;
      b.rod(
        [x * 0.99, 0, 0],
        [x * 0.8, Math.cos(a) * rim, Math.sin(a) * rim],
        0.14 * rim,
        silver,
        0.075 * rim,
        5,
      );
    }
    b.rod([x * 0.84, 0, 0], [x, 0, 0], rim * 0.28, ink);
    b.rod([x, 0, 0], [x * 1.03, 0, 0], rim * 0.13, gold);
  }
  return b.mesh(paint(45));
}

function wheels(parent: T.Group, scooter: boolean) {
  const radius = scooter ? 0.225 : 0.308,
    base = scooter ? 0.61 : 1.18;
  const prototype = wheel(radius, scooter ? 0.105 : 0.226, scooter);
  const tires: T.Mesh[] = [];
  for (const z of [-base, base])
    for (const x of scooter ? [0] : [-0.73, 0.73]) {
      const tire = prototype.clone();
      tire.position.set(x, radius, z);
      tire.rotation.order = "YXZ";
      if (x < 0) tire.scale.x = -1;
      parent.add(tire);
      tires.push(tire);
    }
  let previous: number | undefined,
    angle = 0;
  return (time: number, speed: number, steering: number) => {
    const dt = T.MathUtils.clamp(time - (previous ?? time), 0, 0.1);
    previous = time;
    angle = (angle - (speed * dt) / radius) % tau;
    for (const tire of tires) {
      tire.rotation.x = angle;
      if (tire.position.z < 0) tire.rotation.y = -steering * (scooter ? 0.36 : 0.42);
    }
  };
}

function mirrorProfile(right: P[]): P[] {
  return [
    ...right,
    ...right
      .slice()
      .reverse()
      .map(([x, y, z]): P => [-x, y, z]),
  ];
}

function coupe() {
  const root = new T.Group(),
    sprung = new T.Group();
  root.add(sprung, shadow(1.28, 2.53));
  const roll = wheels(root, false);
  const body = new Parts(),
    glass = new Parts(),
    light = new Parts();
  const blue = 0x1470b9,
    dark = 0x123052,
    red = 0xff2541;
  const arches = (z: number) =>
    0.308 + Math.sqrt(Math.max(0, 0.353 ** 2 - (Math.abs(z) - 1.18) ** 2));
  // Beltline and coachwork are independent of the wheel cutouts.
  const sections: [number, number, number][] = [
    [-1.94, 0.61, 0.51],
    [-1.89, 0.75, 0.56],
    [-1.74, 0.839, 0.63],
    [-1.55, 0.871, 0.7],
    [-1.53, 0.873, 0.71],
    [-1.48, 0.879, 0.73],
    [-1.37, 0.884, 0.76],
    [-1.18, 0.889, 0.79],
    [-1, 0.886, 0.81],
    [-0.88, 0.877, 0.82],
    [-0.83, 0.871, 0.823],
    [-0.81, 0.866, 0.824],
    [-0.63, 0.845, 0.832],
    [0, 0.837, 0.849],
    [0.58, 0.86, 0.868],
    [0.81, 0.88, 0.88],
    [0.83, 0.883, 0.884],
    [0.88, 0.887, 0.886],
    [1, 0.89, 0.893],
    [1.18, 0.897, 0.9],
    [1.37, 0.89, 0.9],
    [1.48, 0.884, 0.89],
    [1.53, 0.88, 0.88],
    [1.55, 0.879, 0.879],
    [1.73, 0.863, 0.87],
    [1.87, 0.795, 0.849],
    [1.9, 0.69, 0.84],
  ];
  body.skin(
    sections.map(([z, w, h]) => {
      const cut = Math.abs(Math.abs(z) - 1.18) < 0.353,
        y = cut ? arches(z) : 0.18;
      return mirrorProfile([
        [0.57, 0.195, z],
        [0.61, y, z],
        [w - 0.018, y + 0.016, z],
        [w, y + (h - y) * 0.61, z],
        [w - 0.013, h - 0.037, z],
        [w - 0.072, h, z],
        [w * 0.64, h + 0.009, z],
        [0.22, h + 0.016, z],
      ]);
    }),
    blue,
  );
  // Dark panoramic glass, with an inset roof and a painted arch on each side.
  const canopy: [number, number, number, number, number][] = [
    [-1.04, 0.715, 0.8, 0.839, 0.674],
    [-0.9, 0.744, 0.807, 0.916, 0.668],
    [-0.44, 0.747, 0.816, 1.221, 0.613],
    [-0.296, 0.758, 0.822, 1.277, 0.6],
    [-0.16, 0.76, 0.834, 1.307, 0.59],
    [0.24, 0.762, 0.843, 1.33, 0.59],
    [0.57, 0.77, 0.847, 1.31, 0.607],
    [0.78, 0.774, 0.861, 1.269, 0.62],
    [1.13, 0.745, 0.885, 1.125, 0.649],
    [1.54, 0.713, 0.886, 0.912, 0.689],
  ];
  const roofProfile = ([z, w, y, top, edge]: (typeof canopy)[number]) =>
    mirrorProfile([
      [w, y, z],
      [edge + 0.024, top - 0.029, z],
      [edge, top, z],
      [edge * 0.67, top + 0.027, z],
      [0.18, top + 0.044, z],
    ]);
  glass.skin(canopy.map(roofProfile), 0x213949);
  body.skin(
    canopy.slice(3, 8).map((row) => {
      const [, , , top, edge] = row,
        z = row[0];
      return mirrorProfile([
        [edge + 0.005, top - 0.027, z],
        [edge + 0.027, top - 0.014, z],
        [edge, top + 0.014, z],
        [edge * 0.67, top + 0.043, z],
        [0.18, top + 0.058, z],
      ]);
    }),
    blue,
  );
  for (const s of sides) {
    for (const axle of [-1.18, 1.18]) {
      const arc = Array.from({ length: 13 }, (_, i): P => {
        const a = (i * Math.PI) / 12;
        return [
          s * (0.867 + 0.02 * Math.sin(a)),
          0.312 + 0.347 * Math.sin(a),
          axle + 0.351 * Math.cos(a),
        ];
      });
      body.line(arc, 0.019, dark);
    }
    body.line(
      canopy.map(([z, , , top, edge]) => [s * (edge + 0.024), top - 0.014, z]),
      0.023,
      blue,
    );
    body.line(
      canopy.map(([z, w, y]) => [s * (w - 0.004), y + 0.039, z]),
      0.011,
      silver,
    );
    body.rod([s * 0.766, 0.86, 0.294], [s * 0.615, 1.335, 0.294], 0.035, ink);
    body.rod([s * 0.737, 0.916, 1.295], [s * 0.628, 1.26, 0.79], 0.047, blue, 0.026);
    body.rod([s * 0.714, 0.889, -0.65], [s * 0.9, 0.91, -0.59], 0.022, ink);
    body.oval([s * 0.927, 0.925, -0.6], [0.105, 0.048, 0.082], blue);
    glass.oval([s * 0.93, 0.925, -0.555], [0.087, 0.035, 0.049], silver);
    body.line(
      [
        [s * 0.845, 0.249, -0.83],
        [s * 0.833, 0.195, 0.55],
        [s * 0.88, 0.285, 0.826],
      ],
      0.035,
      dark,
    );
    body.line(
      [
        [s * 0.846, 0.77, 0.36],
        [s * 0.849, 0.56, 0.397],
        [s * 0.838, 0.234, 0.301],
      ],
      0.005,
      dark,
    );
    body.oval([s * 0.844, 0.761, 0.232], [0.017, 0.019, 0.089], silver);
    body.line(
      [
        [s * 0.65, 0.653, -1.72],
        [s * 0.58, 0.74, -1.475],
        [s * 0.492, 0.823, -1.023],
      ],
      0.014,
      blue,
    );
    const head: P[] = [
      [s * 0.32, 0.484, -1.941],
      [s * 0.617, 0.474, -1.94],
      [s * 0.756, 0.504, -1.879],
      [s * 0.842, 0.583, -1.704],
    ];
    body.line(head, 0.052, ink);
    light.line(
      head.map(([x, y, z]) => [x + s * 0.025, y + 0.029, z - 0.035]),
      0.015,
      0xd7f6ff,
    );
    const tail: P[] = [
      [s * 0.683, 0.721, 1.902],
      [s * 0.795, 0.74, 1.878],
      [s * 0.863, 0.78, 1.719],
      [s * 0.875, 0.804, 1.58],
    ];
    body.line(tail, 0.058, ink);
    light.line(
      tail.map(([x, y, z]) => [x + s * 0.047, y + 0.022, z + 0.034]),
      0.017,
      red,
    );
    light.rod([s * 0.386, 0.686, 1.965], [s * 0.709, 0.696, 1.962], 0.019, red);
    body.rod([s * 0.77, 0.284, 1.84], [s * 0.756, 0.45, 1.884], 0.046, dark);
    light.rod([s * 0.587, 0.301, 1.92], [s * 0.717, 0.301, 1.904], 0.014, red);
  }
  body.box([0, 0.302, -1.933], [1.16, 0.161, 0.053], ink);
  body.box([0, 0.192, -1.883], [1.515, 0.063, 0.19], ink);
  body.box([0, 0.727, 1.907], [1.383, 0.128, 0.074], ink);
  light.rod([-0.732, 0.743, 1.955], [0.732, 0.743, 1.955], 0.0165, red);
  body.box([0, 0.86, 1.825], [1.477, 0.036, 0.185], dark);
  body.box([0, 0.695, 1.953], [0.079, 0.031, 0.013], silver);
  body.box([0, 0.47, 1.901], [0.501, 0.163, 0.034], ink);
  body.box([0, 0.47, 1.921], [0.446, 0.128, 0.013], 0x55aa98);
  body.box([0, 0.199, 1.832], [1.471, 0.112, 0.198], ink);
  for (let i = -2; i <= 2; i++)
    body.box([i * 0.202, 0.201, 1.908], [0.024, 0.116, 0.101], dark, -0.24);
  // The city sky is a procedural dome, so bake its cool horizon tint into the windows.
  const windows = glass.mesh(paint(82, 0x98bace));
  const colors = windows.geometry.getAttribute("color");
  const positions = windows.geometry.getAttribute("position");
  const tint = new T.Color(),
    sky = new T.Color(0x638494);
  for (let i = 0; i < colors.count; i++) {
    if (colors.getX(i) > 0.1) continue; // Keep the silver mirror faces.
    tint.set(0x101924).lerp(sky, T.MathUtils.smoothstep(positions.getY(i), 0.88, 1.43));
    colors.setXYZ(i, tint.r, tint.g, tint.b);
  }
  sprung.add(body.mesh(paint(62, 0x747d86)), windows, light.mesh(lamps()));
  return {
    root,
    animate(time: number, speed: number, steering: number) {
      roll(time, speed, steering);
      sprung.rotation.z = steering * Math.min(0.027, Math.abs(speed) * 0.003);
      sprung.position.y = Math.sin(time * 7) * Math.min(0.006, Math.abs(speed) * 0.001);
    },
  };
}

// Torso and daypack in hip-local coordinates. The two poses share joint proportions.
function traveler(b: Parts, riding: boolean) {
  const jacket = riding ? 0xed6536 : 0x176b73,
    contrast = riding ? 0xa53729 : 0x103e51;
  const skin = 0xdd9167,
    hair = 0x2b2330,
    pack = riding ? 0x1f3953 : 0x14304d;
  const shoulderZ = riding ? -0.137 : -0.058,
    headZ = shoulderZ - 0.042;
  b.oval([0, 0, 0], [0.184, 0.127, 0.141], ink);
  b.rod([0, 0.013, 0], [0, 0.396, shoulderZ], 0.148, jacket, 0.187, 12);
  b.oval([0, 0.411, shoulderZ], [0.215, 0.122, 0.154], jacket);
  b.rod([0, 0.449, shoulderZ], [0, 0.616, headZ], 0.066, skin);
  b.oval([0, 0.489, shoulderZ], [0.171, 0.061, 0.155], riding ? gold : 0xde412c);
  b.oval([0, 0.651, headZ], [0.106, 0.132, 0.119], skin);
  b.oval([0, 0.625, headZ - 0.106], [0.021, 0.025, 0.028], skin, 0, 8);
  if (riding) {
    b.oval([0, 0.699, headZ + 0.017], [0.148, 0.155, 0.149], pearl, 0, 16);
    b.oval([0, 0.683, headZ - 0.052], [0.141, 0.079, 0.134], ink);
    b.oval([0, 0.701, headZ - 0.073], [0.131, 0.05, 0.122], 0x38546a);
    b.oval([0, 0.699, headZ + 0.018], [0.035, 0.157, 0.152], 0xe34f29, 0, 16);
    b.oval([0, 0.639, headZ + 0.035], [0.144, 0.032, 0.13], ink);
  } else {
    b.oval([0, 0.721, headZ + 0.019], [0.123, 0.099, 0.133], hair);
    for (let i = -2; i <= 2; i++)
      b.oval(
        [i * 0.038, 0.765, headZ + 0.071],
        [0.044, 0.062, 0.138 - 0.012 * Math.abs(i)],
        hair,
        -0.31,
        8,
      );
    b.oval([0, 0.689, headZ + 0.014], [0.125, 0.026, 0.134], gold);
  }
  for (const s of sides) {
    const shoulder: P = [s * 0.196, 0.398, shoulderZ];
    const elbow: P = riding ? [s * 0.277, 0.23, -0.361] : [s * 0.436, 0.265, -0.007];
    const wrist: P = riding ? [s * 0.31, 0.268, -0.606] : [s * 0.662, 0.312, -0.102];
    b.rod(shoulder, elbow, 0.083, jacket, 0.069);
    b.oval(shoulder, [0.087, 0.094, 0.089], jacket);
    b.oval(elbow, [0.071, 0.068, 0.069], contrast, 0, 8);
    b.rod(elbow, wrist, 0.07, jacket, 0.048);
    b.oval(wrist, [0.055, 0.05, 0.055], contrast, 0, 8);
    b.oval(
      [wrist[0] + (riding ? 0 : s * 0.058), wrist[1], wrist[2] - 0.04],
      riding ? [0.054, 0.048, 0.061] : [0.082, 0.031, 0.049],
      riding ? ink : skin,
      0,
      8,
    );
    b.oval([s * 0.109, 0.647, headZ], [0.022, 0.033, 0.022], skin, 0, 8);
    if (riding) b.rod([s * 0.136, 0.665, headZ], [s * 0.149, 0.665, headZ], 0.032, gold);
    else b.oval([s * 0.042, 0.657, headZ - 0.112], [0.011, 0.011, 0.007], ink, 0, 8);
    b.line(
      [
        [s * 0.158, 0.139, 0.061],
        [s * 0.143, 0.427, shoulderZ + 0.08],
        [s * 0.125, 0.486, shoulderZ],
        [s * 0.123, 0.441, shoulderZ - 0.124],
        [s * 0.146, 0.18, shoulderZ - 0.04],
      ],
      0.022,
      pack,
    );
  }
  const z = shoulderZ + 0.232;
  b.box([0, 0.285, z], [0.28, 0.296, 0.132], pack, Math.atan(shoulderZ / 0.41));
  b.oval([0, 0.29, z], [0.165, 0.194, 0.105], pack, -0.18);
  b.oval([0, 0.424, z - 0.031], [0.159, 0.065, 0.094], 0x375a71);
  b.box([0, 0.221, z + 0.094], [0.238, 0.124, 0.065], 0x335674, -0.14);
  b.box([0, 0.267, z + 0.125], [0.219, 0.008, 0.018], gold, -0.14);
  b.box([0, 0.395, z + 0.069], [0.045, 0.067, 0.023], gold);
  for (const s of sides) b.box([s * 0.096, 0.362, z + 0.057], [0.02, 0.149, 0.026], ink, -0.19);
}

function legs(b: Parts, riding: boolean) {
  for (const s of sides) {
    const hip: P = [s * 0.114, 0, 0],
      knee: P = riding ? [s * 0.155, -0.112, -0.391] : [s * 0.138, -0.401, -0.122 + s * 0.13];
    const ankle: P = riding ? [s * 0.157, -0.476, -0.298] : [s * 0.172, -0.791, s * 0.178];
    b.rod(hip, knee, 0.105, 0x25324a, 0.082, 10);
    b.oval(knee, [0.085, 0.083, 0.086], 0x25324a);
    b.rod(knee, ankle, 0.081, 0x202e47, 0.052, 10);
    const [x, y, z] = ankle;
    b.rod([x, y - 0.028, z], [x, y + 0.064, z], 0.059, 0x182139);
    b.oval([x, y - 0.025, z - 0.047], [0.07, 0.066, 0.137], pearl, -0.097);
    b.oval([x, y - 0.068, z - 0.047], [0.072, 0.028, 0.141], ink);
    b.oval([x, y - 0.023, z + 0.052], [0.057, 0.039, 0.034], 0xeb6239, 0, 8);
  }
}

function scooter() {
  const root = new T.Group(),
    lean = new T.Group();
  const b = new Parts(),
    light = new Parts(),
    person = new Parts();
  const mint = 0x1bafa0,
    teal = 0x0a675f,
    saddle = 0x68332b;
  const roll = wheels(lean, true);
  root.add(shadow(0.49, 1.08), lean);
  b.box([0, 0.214, -0.11], [0.437, 0.082, 0.603], teal);
  b.box([0, 0.253, -0.115], [0.403, 0.027, 0.595], rubber);
  b.oval([0, 0.653, -0.464], [0.241, 0.404, 0.108], mint, 0.23, 16);
  b.oval([0, 0.661, -0.538], [0.071, 0.316, 0.066], teal, 0.23);
  b.oval([0, 0.498, -0.62], [0.098, 0.069, 0.248], mint, 0.064);
  b.rod([0, 0.794, -0.474], [0, 1.096, -0.439], 0.052, silver);
  b.rod([-0.38, 1.088, -0.435], [0.38, 1.088, -0.435], 0.026, ink);
  b.oval([0, 1.091, -0.461], [0.241, 0.096, 0.131], mint);
  b.rod([0, 1.09, -0.538], [0, 1.09, -0.608], 0.095, silver, 0.096, 18);
  light.oval([0, 1.09, -0.605], [0.081, 0.079, 0.028], 0xffebc1);
  b.oval([0, 0.496, 0.412], [0.23, 0.263, 0.396], mint, 0.12, 16);
  b.oval([0, 0.727, 0.411], [0.205, 0.082, 0.372], saddle, 0.085, 16);
  b.oval([0, 0.706, 0.411], [0.208, 0.044, 0.375], pearl, 0.085, 16);
  b.oval([0, 0.335, 0.64], [0.084, 0.184, 0.198], rubber, 0.028);
  b.box([0, 0.447, 0.816], [0.195, 0.11, 0.024], ink, -0.16);
  b.box([0, 0.447, 0.831], [0.16, 0.077, 0.012], 0x8dc9bd, -0.16);
  b.oval([0, 0.604, 0.792], [0.141, 0.069, 0.042], silver);
  light.oval([0, 0.608, 0.814], [0.121, 0.055, 0.035], 0xff232e);
  b.rod([-0.192, 0.778, 0.803], [0.192, 0.778, 0.803], 0.015, silver);
  for (const s of sides) {
    b.rod([s * 0.089, 0.222, -0.61], [s * 0.089, 0.58, -0.496], 0.024, silver);
    b.rod([s * 0.094, 0.222, 0.61], [s * 0.149, 0.422, 0.264], 0.054, ink);
    b.oval([s * 0.174, 0.459, 0.444], [0.091, 0.18, 0.302], mint, 0.168);
    b.line(
      [
        [s * 0.221, 0.224, -0.322],
        [s * 0.226, 0.216, 0.127],
        [s * 0.249, 0.389, 0.312],
        [s * 0.27, 0.461, 0.443],
        [s * 0.246, 0.529, 0.642],
      ],
      0.012,
      silver,
    );
    b.line(
      [
        [s * 0.242, 1.101, -0.463],
        [s * 0.305, 1.246, -0.529],
        [s * 0.367, 1.284, -0.524],
      ],
      0.011,
      silver,
    );
    b.oval([s * 0.364, 1.28, -0.525], [0.068, 0.054, 0.028], ink);
    b.oval([s * 0.364, 1.28, -0.512], [0.059, 0.046, 0.023], silver);
    b.line(
      [
        [s * 0.18, 0.619, 0.605],
        [s * 0.192, 0.778, 0.652],
        [s * 0.192, 0.778, 0.803],
      ],
      0.014,
      silver,
    );
    light.oval([s * 0.163, 0.566, 0.751], [0.038, 0.035, 0.032], 0xff9d28, 0, 8);
  }
  traveler(person, true);
  legs(person, true);
  const rider = person.mesh(paint(15, 0x171821));
  rider.position.set(0, 0.821, 0.21);
  lean.add(b.mesh(paint(53, 0x575960)), light.mesh(lamps()), rider);
  return {
    root,
    animate(time: number, speed: number, steering: number) {
      roll(time, speed, steering);
      const motion = Math.min(1, Math.abs(speed) * 0.22);
      lean.rotation.z = -steering * 0.23 * motion;
      lean.position.y = 0.0315 * Math.abs(Math.sin(lean.rotation.z));
      rider.rotation.z = -steering * 0.056 * motion;
      rider.rotation.x = -motion * 0.032 + Math.sin(time * 2.7) * 0.005;
    },
  };
}

// A small double-sided fabric grid. Pin the collar and advect the folds aft.
// Vertex colours keep both woven borders in the same draw as the cloth.
function cape() {
  const columns = 17,
    rows = 15;
  const g = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(columns * rows * 3), 3);
  points.setUsage(T.DynamicDrawUsage);
  const rgb: number[] = [],
    indices: number[] = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const edge = Math.min(i, columns - 1 - i, rows - 1 - j);
      const c = new T.Color(edge === 0 ? 0xffc55e : edge === 1 ? 0x972730 : 0xf04a26);
      rgb.push(c.r, c.g, c.b);
      if (i && j) {
        const a = j * columns + i;
        indices.push(a - columns - 1, a - 1, a, a - columns - 1, a, a - columns);
      }
    }
  g.setIndex(indices);
  g.setAttribute("position", points);
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  const mat = paint(8, 0x111111);
  mat.side = T.DoubleSide;
  const cloth = new T.Mesh(g, mat);
  cloth.position.set(0, 0.467, 0.066);
  g.boundingSphere = new T.Sphere(new T.Vector3(0, -0.38, 0.59), 1.17);
  function ripple(time: number, motion: number, turn: number) {
    for (let j = 0; j < rows; j++) {
      const t = j / (rows - 1),
        phase = time * 4.25 - t * 5.3;
      for (let i = 0; i < columns; i++) {
        const u = (2 * i) / (columns - 1) - 1;
        const length = t * (0.994 - 0.147 * Math.cos(u * 4.02) * t * t);
        // Wind catches the cloth only below the bottom of the pack.
        const free = Math.max(0, length - 0.414);
        const wave = Math.sin(phase + u * 3.1) * t * t;
        const pleat = Math.sin(11 * u + 0.5 * Math.sin(phase)) * t;
        points.setXYZ(
          j * columns + i,
          u * (0.174 + 0.304 * t) + t * t * (0.069 * Math.sin(phase) - turn * 0.266),
          -length * 0.93 +
            free * motion * 0.81 +
            wave * (0.046 + 0.076 * motion) +
            pleat * motion * 0.069,
          length * 0.231 + free * (0.35 + 0.58 * motion) + pleat * 0.048 + wave * 0.061,
        );
      }
    }
    points.needsUpdate = true;
    g.computeVertexNormals();
  }
  return { cloth, ripple };
}

function flight() {
  const root = new T.Group(),
    cloudRider = new T.Group();
  const person = new Parts(),
    cloud = new Parts();
  traveler(person, false);
  legs(person, false);
  const figure = person.mesh(paint(16, 0x1e1e23));
  figure.position.y = 1.15;
  const { cloth, ripple } = cape();
  figure.add(cloth);
  cloud.oval([0, 0.139, 0], [0.462, 0.146, 0.657], 0xd6ebf9, 0, 16);
  cloud.oval([0, 0.132, 0.419], [0.286, 0.104, 0.665], 0xc9e2fb, -0.072);
  for (const s of sides) {
    cloud.oval([s * 0.274, 0.168, -0.201], [0.254, 0.146, 0.304], 0xf1f7ff);
    cloud.oval([s * 0.377, 0.112, 0.157], [0.22, 0.117, 0.313], 0xd1eafa);
    cloud.oval([s * 0.251, 0.153, 0.327], [0.242, 0.124, 0.275], 0xeff9ff);
    cloud.oval([s * 0.329, 0.136, 0.619], [0.134, 0.061, 0.394 + s * 0.089], 0xd3ecfb, -0.057);
    cloud.oval([s * 0.474, 0.172, -0.029], [0.146, 0.105, 0.188], 0xeff9ff);
  }
  cloud.oval([0, 0.21, -0.431], [0.27, 0.187, 0.269], 0xf3faff);
  cloud.oval([0, 0.199, 0.464], [0.196, 0.119, 0.286], 0xf3faff);
  const vapor = cloud.mesh(paint(19, 0x151719));
  cloudRider.add(vapor, figure);
  root.add(cloudRider);
  function animate(time: number, speed: number, steering: number) {
    const motion = Math.min(1, Math.abs(speed) / 9);
    cloudRider.position.y = 0.047 + 0.031 * Math.sin(time * 2.25);
    cloudRider.rotation.z = -steering * 0.203;
    figure.rotation.z = -steering * 0.071 + Math.sin(time * 1.8) * 0.012;
    figure.rotation.x = -motion * 0.129 + Math.sin(time * 2.25) * 0.009;
    vapor.scale.z = 1 + 0.166 * motion + 0.018 * Math.sin(time * 3);
    ripple(time, motion, steering);
  }
  animate(0, 0, 0);
  return { root, animate };
}

export function buildRide(mode: "bike" | "car" | "flight") {
  const ride = mode === "bike" ? scooter() : mode === "car" ? coupe() : flight();
  ride.root.name = mode;
  return ride;
}
