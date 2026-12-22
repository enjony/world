import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { noise, monumentZ as z } from "./survey";

// The gallery's third photograph gives the plinth, folded coat, stance,
// raised left arm and flowers. The rear and small features are conjectural.
function foundry() {
  const parts: T.BufferGeometry[] = [];
  function section(slices: number[][], crease = 0.03) {
    const pos: number[] = [],
      index: number[] = [];
    const n = 32;
    for (let j = 0; j < slices.length; j++) {
      const s = slices[j]!;
      const [x = 0, y = 0, z = 0, width = 1, depth = 1] = s;
      for (let k = 0; k < n; k++) {
        const a = (k * Math.PI * 2) / n,
          v = 1 + crease * (Math.sin(a * 7 + y * 6) + 0.5 * Math.cos(a * 11 - y * 12));
        pos.push(x + Math.cos(a) * width * v, y, z + Math.sin(a) * depth * v);
        if (j > 0) {
          const i = (j - 1) * n + k,
            q = (j - 1) * n + ((k + 1) % n);
          index.push(i, i + n, q, q, i + n, q + n);
        }
      }
    }
    const bottom = (slices.length - 1) * n;
    for (let k = 1; k < n - 1; k++) index.push(0, k, k + 1, bottom, bottom + k + 1, bottom + k);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    parts.push(g);
  }
  function round(x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, rz = 0) {
    const geo = new T.SphereGeometry(1, 16, 12);
    geo.scale(w, h, d);
    geo.rotateX(rx);
    geo.rotateZ(rz);
    geo.translate(x, y, z);
    geo.deleteAttribute("uv");
    parts.push(geo);
  }
  function fold(points: number[][], r: number) {
    const line = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(p[0], p[1], p[2])));
    const g = new T.TubeGeometry(line, points.length * 3, r, 7, false);
    g.deleteAttribute("uv");
    parts.push(g);
  }
  for (const s of [-1, 1]) {
    const x = 0.108 * s,
      d = s * 0.027;
    round(x, 0.045, 0.049 + d, 0.07, 0.055, 0.153, 0, 0.03 * s);
    section(
      [
        [x, 0.033, d, 0.08, 0.096],
        [x, 0.083, d, 0.074, 0.092],
        [x, 0.119, d - 0.016, 0.077, 0.072],
        [x, 0.17, d - 0.027, 0.084, 0.087],
        [x * 0.96, 0.31, d - 0.024, 0.075, 0.08],
        [0.09 * s, 0.498, d + 0.008, 0.083, 0.091],
        [0.093 * s, 0.554, d - 0.01, 0.089, 0.099],
        [x, 0.68, d - 0.018, 0.104, 0.098],
        [0.09 * s, 0.908, 0, 0.119, 0.112],
      ],
      0.057,
    );
    fold(
      [
        [x, 0.118, 0.069 + d],
        [x, 0.28, 0.064 + d],
        [0.09 * s, 0.51, 0.095 + d],
        [x, 0.74, 0.096],
      ],
      0.008,
    );
  }
  section([
    [0, 0.77, -0.018, 0.241, 0.169],
    [0, 0.81, -0.018, 0.239, 0.168],
    [0, 0.98, -0.014, 0.206, 0.155],
    [0, 1.059, -0.008, 0.2, 0.141],
    [0, 1.23, 0.011, 0.222, 0.154],
    [0, 1.385, 0.007, 0.249, 0.145],
    [0, 1.424, 0, 0.256, 0.123],
    [0, 1.474, 0, 0.181, 0.093],
    [0, 1.51, 0, 0.084, 0.068],
  ]);
  for (const s of [-1, 1]) {
    fold(
      [
        [s * 0.073, 1.499, 0.06],
        [s * 0.144, 1.382, 0.122],
        [s * 0.112, 1.354, 0.15],
        [s * 0.152, 1.318, 0.127],
        [0.007, 1.134, 0.149],
      ],
      0.018,
    );
    fold(
      [
        [s * 0.088, 1.458, 0.079],
        [s * 0.061, 1.36, 0.151],
        [0.003, 1.125, 0.157],
      ],
      0.009,
    );
    fold(
      [
        [s * 0.198, 0.97, 0.043],
        [s * 0.157, 0.955, 0.1],
        [s * 0.084, 0.95, 0.135],
      ],
      0.012,
    );
  }
  for (let k = 0; k < 4; k++) round(0.011, 1.135 - k * 0.081, 0.151, 0.013, 0.013, 0.009);
  // Right sleeve falls to the pocket, the other folds towards the lapel.
  section(
    [
      [-0.167, 0.919, 0.16, 0.047, 0.05],
      [-0.196, 0.974, 0.138, 0.069, 0.062],
      [-0.269, 1.085, 0.064, 0.074, 0.095],
      [-0.277, 1.153, -0.007, 0.082, 0.085],
      [-0.251, 1.299, -0.012, 0.08, 0.088],
      [-0.22, 1.411, 0, 0.079, 0.096],
      [-0.2, 1.448, -0.006, 0.051, 0.062],
    ],
    0.058,
  );
  round(-0.15, 0.912, 0.161, 0.047, 0.081, 0.036, 0.07, -0.45);
  section(
    [
      [0.244, 1.076, 0.022, 0.068, 0.079],
      [0.259, 1.119, 0.048, 0.08, 0.098],
      [0.254, 1.237, 0, 0.084, 0.079],
      [0.229, 1.413, -0.013, 0.072, 0.09],
      [0.195, 1.45, 0, 0.053, 0.056],
    ],
    0.046,
  );
  section(
    [
      [0.253, 1.095, 0.055, 0.055, 0.069],
      [0.239, 1.135, 0.117, 0.076, 0.112],
      [0.207, 1.205, 0.172, 0.076, 0.096],
      [0.17, 1.296, 0.186, 0.057, 0.061],
      [0.153, 1.338, 0.18, 0.056, 0.049],
    ],
    0.054,
  );
  round(0.123, 1.364, 0.17, 0.048, 0.073, 0.049, -0.24, 0.61);
  for (let k = 0; k < 4; k++)
    round(0.117 + k * 0.006, 1.4 - k * 0.019, 0.199, 0.041, 0.012, 0.013, -0.24, -0.33);
  round(0.079, 1.35, 0.158, 0.018, 0.04, 0.02, 0, 0.7);
  // Neck, chin, brow, cheekbones and a swept cap of hair.
  section(
    [
      [0, 1.453, 0.015, 0.073, 0.075],
      [0, 1.516, 0.016, 0.069, 0.068],
      [0, 1.551, 0.049, 0.079, 0.068],
      [0, 1.578, 0.052, 0.082, 0.083],
      [0, 1.626, 0.045, 0.101, 0.097],
      [0, 1.677, 0.036, 0.104, 0.104],
      [0, 1.728, 0.021, 0.098, 0.101],
      [0, 1.768, 0.016, 0.074, 0.078],
      [0, 1.786, 0.016, 0.042, 0.046],
    ],
    0.009,
  );
  round(0, 1.706, -0.015, 0.103, 0.093, 0.103, -0.1);
  round(0, 1.619, 0.145, 0.018, 0.045, 0.021, -0.41);
  round(0, 1.586, 0.163, 0.024, 0.014, 0.014);
  round(0, 1.557, 0.133, 0.038, 0.009, 0.012);
  for (const s of [-1, 1]) {
    round(0.103 * s, 1.614, 0.025, 0.015, 0.035, 0.021);
    round(0.041 * s, 1.659, 0.132, 0.042, 0.012, 0.011, 0, -s * 0.061);
    round(0.042 * s, 1.638, 0.13, 0.021, 0.006, 0.009);
  }
  const shape = mergeGeometries(parts)!;
  const material = new T.MeshStandardMaterial({
    color: 0x62483c,
    metalness: 0.65,
    roughness: 0.43,
  });
  const statue = new T.Mesh(shape, material);
  statue.scale.setScalar(1.53);
  statue.position.set(0, 3.823, z);
  statue.name = "陈嘉庚铜像";
  statue.castShadow = statue.receiveShadow = true;
  return statue;
}

function flowers() {
  const random = noise(121);
  const count = 22;
  const points: number[][] = [];
  for (let i = 0; i < count; i++)
    for (let j = 0; j < count; j++) {
      if (Math.abs(i - 10.5) < 5 && Math.abs(j - 10.5) < 5) continue;
      points.push([
        (i - 10.5) * 0.182,
        (j - 10.5) * 0.182,
        Math.max(Math.abs(i - 10.5), Math.abs(j - 10.5)),
      ]);
    }
  const petals = new T.IcosahedronGeometry(1, 0);
  const clusters = new T.InstancedMesh(
    petals,
    new T.MeshStandardMaterial({ roughness: 0.82 }),
    points.length * 9,
  );
  const pots = new T.InstancedMesh(
    new T.CylinderGeometry(0.09, 0.064, 0.17, 9),
    new T.MeshStandardMaterial({ color: 0x9d4d28 }),
    points.length,
  );
  const color = new T.Color(),
    tmp = new T.Object3D();
  for (let i = 0; i < points.length; i++) {
    const [x = 0, d = 0, t = 0] = points[i]!;
    tmp.position.set(x, 0.085, z + d);
    tmp.scale.set(1, 1, 1);
    tmp.rotation.set(0, 0, 0);
    tmp.updateMatrix();
    pots.setMatrixAt(i, tmp.matrix);
    const hue = t > 9 || t < 7 ? 0xc5171b : 0xffbe15;
    for (let n = 0; n < 9; n++) {
      const leaf = n < 5,
        alpha = random() * Math.PI * 2;
      tmp.scale.set(leaf ? 0.078 : 0.05, leaf ? 0.13 : 0.049, leaf ? 0.047 : 0.05);
      tmp.position.set(
        x + 0.06 * Math.sin(alpha),
        0.224 + 0.095 * random() + (leaf ? 0 : 0.088) + (10.5 - t) * 0.033,
        z + d + 0.06 * Math.cos(alpha),
      );
      tmp.rotation.set(0.72, alpha, 0.34);
      tmp.updateMatrix();
      clusters.setMatrixAt(9 * i + n, tmp.matrix);
      clusters.setColorAt(
        9 * i + n,
        color.setHex(leaf ? 0x376321 : hue).multiplyScalar(0.51 + random() * 0.82),
      );
    }
  }
  clusters.castShadow = clusters.receiveShadow = pots.receiveShadow = true;
  return [pots, clusters];
}
export function monument() {
  const group = new T.Group();
  group.add(foundry(), ...flowers());
  return group;
}
