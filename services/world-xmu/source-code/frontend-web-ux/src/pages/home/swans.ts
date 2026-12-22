import * as T from "three";

import { furongLevel } from "./heightmap";
type Section = [x: number, y: number, z: number, height: number, width: number];

// Sweep elliptical sections towards the bill. The two poses share the same
// rings so each bird, including its eyes and feathers, needs one draw.
function plumage(feeding: boolean) {
  const positions: number[] = [],
    colors: number[] = [],
    faces: number[] = [];
  const tint = new T.Color();
  function sweep(spine: Section[], color: string, sides = 10) {
    const start = positions.length / 3;
    for (let i = 0; i < spine.length; i++) {
      const [x, y, z, h, w] = spine[i]!;
      const prev = spine[Math.max(0, i - 1)]!,
        next = spine[Math.min(i + 1, spine.length - 1)]!;
      const a = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
      const ring = start + sides * i;
      for (let k = 0; k < sides; k++) {
        const angle = (k * Math.PI * 2) / sides,
          rise = h * Math.cos(angle);
        positions.push(x - Math.sin(a) * rise, y + Math.cos(a) * rise, z + w * Math.sin(angle));
        tint.set(color).multiplyScalar(0.82 + 0.18 * Math.cos(angle));
        colors.push(tint.r, tint.g, tint.b);
        if (i + 1 === spine.length) continue;
        const u = ring + k,
          v = ring + ((k + 1) % sides);
        if (h > 0) faces.push(u, v, u + sides);
        if (next[3] > 0) faces.push(v, v + sides, u + sides);
      }
    }
  }

  sweep(
    [
      [-0.56, 0.16, 0, 0, 0],
      [-0.42, 0.115, 0, 0.06, 0.088],
      [-0.28, 0.106, 0, 0.128, 0.173],
      [-0.11, 0.119, 0, 0.172, 0.223],
      [0.08, 0.105, 0, 0.156, 0.201],
      [0.246, 0.079, 0, 0.116, 0.143],
      [0.366, 0.075, 0, 0.071, 0.074],
      [0.408, 0.065, 0, 0, 0],
    ],
    "#363237",
    18,
  );

  // Black swans show a sliver of white flight feathers below their curled tips.
  for (const s of [-1, 1]) {
    sweep(
      [
        [-0.48, 0.121, 0.114 * s, 0, 0],
        [-0.312, 0.138, 0.166 * s, 0.028, 0.03],
        [-0.11, 0.095, 0.206 * s, 0.013, 0.016],
        [0.03, 0.092, 0.183 * s, 0, 0],
      ],
      "#dddace",
    );
    sweep(
      [
        [-0.452, 0.171, 0.129 * s, 0, 0],
        [-0.318, 0.189, 0.153 * s, 0.075, 0.051],
        [-0.135, 0.188, 0.162 * s, 0.114, 0.072],
        [0.034, 0.151, 0.144 * s, 0.092, 0.06],
        [0.206, 0.113, 0.128 * s, 0, 0],
      ],
      "#434047",
    );
    for (let row = 0; row < 3; row++) {
      for (let j = 0; j < 9; j++) {
        const t = j / 8;
        const x = -0.396 + 0.516 * t + row * 0.012;
        const z = s * (0.074 + 0.058 * row + 0.024 * Math.sin(3 * t));
        const y = 0.211 - 0.041 * row + 0.063 * Math.sin(2.83 * t) - 0.073 * t;
        const lift = 0.087 * (1 - t) ** 2 + 0.026 * Math.sin(2.37 * j + row);
        sweep(
          [
            [x - 0.08, y + 0.078 + lift, z * 0.72, 0, 0],
            [x - 0.094, y + 0.069 + lift, z * 0.83, 0.016, 0.027],
            [x - 0.092, y + 0.06 + lift * 0.83, z * 0.9, 0.022, 0.032],
            [x - 0.068, y + 0.059 + lift * 0.43, z * 0.96, 0.022, 0.036],
            [x - 0.018, y + 0.047, z, 0.04, 0.045],
            [x + 0.046, y + 0.026, z, 0.044, 0.041],
            [x + 0.15, y - 0.041, z * 0.82, 0, 0],
          ],
          ["#575158", "#46434a", "#39373e"][(j + row) % 3]!,
          7,
        );
      }
    }
  }

  const headX = feeding ? 0.825 : 0.474,
    headY = feeding ? 0.211 : 0.73;
  const curve = new T.CatmullRomCurve3([
    new T.Vector3(0.255, 0.076, 0),
    new T.Vector3(0.358, 0.139, 0),
    ...(feeding
      ? [
          [0.428, 0.31],
          [0.568, 0.421],
          [0.735, 0.398],
        ]
      : [
          [0.39, 0.31],
          [0.37, 0.539],
          [0.39, 0.67],
        ]
    ).map(([x, y]) => new T.Vector3(x, y, 0)),
    new T.Vector3(headX, headY, 0),
  ]);
  const neck: Section[] = curve.getSpacedPoints(22).map(({ x, y, z }, i) => {
    const r = 0.041 + 0.038 * Math.exp(-i * 0.23) + 0.007 * Math.max(0, (i - 17) / 5);
    return [x, y, z, r, r * 0.96];
  });
  sweep(neck, "#211f25", 14);
  const a = feeding ? -1.13 : -0.51;
  function point(x: number, y: number, z: number, h: number, w: number): Section {
    return [
      headX + x * Math.cos(a) - y * Math.sin(a),
      headY + x * Math.sin(a) + y * Math.cos(a),
      z,
      h,
      w,
    ];
  }
  sweep(
    [
      point(-0.088, 0, 0, 0, 0),
      point(-0.084, 0, 0, 0.023, 0.021),
      point(-0.077, 0, 0, 0.038, 0.034),
      point(-0.06, 0, 0, 0.054, 0.051),
      point(-0.036, 0, 0, 0.066, 0.062),
      point(0, 0, 0, 0.071, 0.064),
      point(0.038, 0, 0, 0.064, 0.059),
      point(0.066, 0, 0, 0.048, 0.049),
      point(0.09, 0, 0, 0, 0),
    ],
    "#201e22",
    14,
  );
  sweep(
    [
      point(0.04, 0, 0, 0.036, 0.035),
      point(0.105, -0.008, 0, 0.032, 0.032),
      point(0.174, -0.013, 0, 0.021, 0.034),
      point(0.206, -0.017, 0, 0.015, 0.028),
    ],
    "#db2420",
  );
  sweep(
    [
      point(0.191, -0.017, 0, 0.02, 0.032),
      point(0.216, -0.018, 0, 0.017, 0.027),
      point(0.234, -0.024, 0, 0, 0),
    ],
    "#fff0d2",
  );
  for (const s of [-1, 1]) {
    const z = s * 0.059;
    sweep(
      [
        point(-0.002, 0.012, z, 0, 0),
        point(0.011, 0.012, z, 0.013, 0.008),
        point(0.024, 0.012, z, 0, 0),
      ],
      "#a13a1e",
    );
    sweep(
      [
        point(0.002, 0.012, z * 1.08, 0, 0),
        point(0.011, 0.012, z * 1.08, 0.009, 0.006),
        point(0.02, 0.012, z * 1.08, 0, 0),
      ],
      "#100d11",
    );
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  if (!feeding) geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

// Broken highlights on the surface are excluded from the lake mirror.
function wake() {
  const positions: number[] = [],
    faces: number[] = [];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j <= 64; j++) {
      const a = (j * Math.PI) / 32;
      const d = 0.6 + i * 0.177 + 0.016 * Math.sin(8 * a + i);
      const w = 0.016 * (1 + Math.sin(7 * a - i)) * (1 - 0.18 * i);
      const k = positions.length / 3;
      for (const r of [d, d + w])
        positions.push(r * Math.cos(a) - i * 0.101, 0, r * 0.64 * Math.sin(a));
      if (j > 0) faces.push(k - 2, k, k - 1, k - 1, k, k + 1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(faces);
  return geometry;
}

export function lakeBirds(scene: T.Scene) {
  const geometry = plumage(false),
    bent = plumage(true);
  geometry.morphAttributes.position = [bent.getAttribute("position")];
  geometry.morphAttributes.normal = [bent.getAttribute("normal")];
  const feathers = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
  });
  const ripple = wake(),
    glint = new T.MeshBasicMaterial({
      color: 0xd9e8cb,
      transparent: true,
      depthWrite: false,
      opacity: 0.135,
    });
  const pair = [0, 1].map((i) => {
    const body = new T.Mesh(geometry, feathers);
    body.name = "Furong swan " + i;
    body.castShadow = true;
    const waves = new T.Mesh(ripple, glint);
    waves.userData.ground = true;
    scene.add(body, waves);
    return (t: number) => {
      const drift = Math.sin(t * 0.23 + i);
      body.position.set(
        -547.92 - i * 1.48 + drift * 0.14,
        furongLevel + 0.011 + 0.006 * Math.sin(t * 1.87 + i),
        -246.69 - i * 2.67 - drift * 0.21,
      );
      body.rotation.y = (i ? -1.96 : -1.83) + drift * 0.3;
      body.morphTargetInfluences![0] = T.MathUtils.smoothstep(
        Math.sin(t * 0.66 + i * 2.9),
        0.28,
        0.96,
      );
      waves.position.copy(body.position);
      waves.position.y = furongLevel + 0.021;
      waves.rotation.y = body.rotation.y;
      waves.scale.setScalar(1 + 0.065 * Math.sin(t * 2 + i));
    };
  });
  return (t: number) => {
    for (const swim of pair) swim(t);
  };
}
