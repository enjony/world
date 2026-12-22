import * as T from "three";
import { sample, type Vec } from "./geography";
import { Bark } from "./finishes";
import { tone, type Batch } from "./mesh";

// Two translucent cutouts with real stems and leaf blades. Left is a broad
// bough. Right is a set of thin pendulous willow shoots, rooted at the top.
export function foliage(clock: { value: number }) {
  const atlas = document.createElement("canvas");
  atlas.width = 1024;
  atlas.height = 512;
  const g = atlas.getContext("2d")!;
  let seed = 344;
  const rand = () => sample(seed++);
  function leaf(x: number, y: number, size: number, rot: number, w: number) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    const value = Math.round(165 + rand() * 89);
    g.fillStyle = "rgb(" + value + "," + value + "," + (value - 8) + ")";
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-size * w, size * 0.34, -size * w * 0.72, size * 0.7, 0, size);
    g.bezierCurveTo(size * w * 0.89, size * 0.72, size * w, size * 0.27, 0, 0);
    g.fill();
    g.strokeStyle = "#ffffff74";
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, size * 0.82);
    g.stroke();
    g.restore();
  }
  function stem(x: number, y: number, u: number, v: number, w: number) {
    g.strokeStyle = "#8d8167";
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(u, v);
    g.stroke();
  }
  stem(254, 512, 248, 126, 5);
  for (let k = 0; k < 18; k++) {
    let x = 250,
      y = 425 - k * 16.5;
    const s = k % 2 ? -1 : 1;
    const spread = (105 + 105 * rand()) * Math.sin((k / 19 + 0.37) * 2.31);
    const height = Math.min(y - 57, 74 + 145 * rand());
    for (let j = 0; j < 10; j++) {
      const u = x + spread * 0.1 * s + rand() * 14 - 7,
        v = y - height * 0.1 + rand() * 11 - 5.5;
      stem(x, y, u, v, 2.5 - 0.18 * j);
      for (const dir of [-1, 1])
        leaf(
          u,
          v,
          22 + rand() * 34,
          Math.PI + 0.64 * s + dir * (rand() * 0.83 + 0.42),
          0.27 + rand() * 0.18,
        );
      x = u;
      y = v;
    }
  }
  for (let i = 0; i < 11; i++) {
    let x = 768,
      y = 0;
    const spread = (i - 5) * 42;
    const stop = 300 + rand() * 180;
    for (let j = 0; j < 28; j++) {
      const u = x + (spread / 28) * (j < 7 ? 2.82 : 0.38) + 7 * (rand() - 0.5),
        v = y + stop / 28;
      stem(x, y, u, v, 2.69 - j * 0.072);
      const dir = j % 2 ? 1 : -1;
      leaf(u, v, 23 + rand() * 33, dir * (0.36 + rand() * 0.657), 0.091 + rand() * 0.064);
      x = u;
      y = v;
    }
  }
  const texture = new T.CanvasTexture(atlas);
  texture.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshLambertMaterial({
    map: texture,
    alphaTest: 0.32,
    side: T.DoubleSide,
    vertexColors: true,
  });
  mat.alphaToCoverage = true;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock;
    shader.vertexShader =
      "uniform float clock;attribute float sway;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
  #include <begin_vertex>
  vec3 anchor=position;
  #ifdef USE_INSTANCING
    anchor=(instanceMatrix*vec4(position,1.)).xyz;
  #endif
  float gust=sin(.66*anchor.z+.39*anchor.x+clock*1.52);
  transformed.xz+=sway*vec2(.05,.022)*(gust+.43*cos(position.x*1.35-clock*2.4));`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `
  #include <normal_fragment_maps>
  if(!gl_FrontFacing)normal=-normal;
  totalEmissiveRadiance+=diffuseColor.rgb*.14;`,
    );
  };
  return mat;
}

export class Leaves {
  private positions: number[] = [];
  private colors: number[] = [];
  private normals: number[] = [];
  private uvs: number[] = [];
  private weights: number[] = [];
  private indices: number[] = [];
  spray(
    origin: Vec,
    yaw: number,
    pitch: number,
    w: number,
    h: number,
    color: number,
    willow = false,
  ) {
    const i = this.positions.length / 3;
    const c = new T.Color(color),
      cs = Math.cos(yaw),
      sn = Math.sin(yaw),
      up = Math.cos(pitch),
      out = Math.sin(pitch);
    for (const [s, t] of [
      [-0.5, 0],
      [0.5, 0],
      [0.5, 1],
      [-0.5, 1],
    ] as const) {
      this.positions.push(
        origin[0] + s * w * cs - t * h * sn * out,
        origin[1] + t * h * up,
        origin[2] + s * w * sn + t * h * cs * out,
      );
      const light = t ? (willow ? 0.87 : 1.25) : 0.71;
      this.colors.push(c.r * light, c.g * light, c.b * light);
      this.normals.push(-sn * 0.38 + s * cs, 0.74 + 0.25 * t, cs * 0.38 + s * sn);
      this.uvs.push((willow ? 0.75 : 0.25) + s * 0.487, willow ? 1 - t : t);
      this.weights.push(t * t * Math.min(1.66, h * 0.8));
    }
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  addTo(group: T.Group, mat: T.Material) {
    if (!this.indices.length) return;
    const geo = new T.BufferGeometry();
    for (const [key, a, k] of [
      ["position", this.positions, 3],
      ["normal", this.normals, 3],
      ["color", this.colors, 3],
      ["uv", this.uvs, 2],
      ["sway", this.weights, 1],
    ] as const) {
      geo.setAttribute(key, new T.Float32BufferAttribute(a, k));
    }
    geo.setIndex(this.indices);
    geo.computeBoundingSphere();
    const leaves = new T.Mesh(geo, mat);
    leaves.name = "夏叶";
    leaves.castShadow = true;
    leaves.receiveShadow = true;
    group.add(leaves);
  }
}
function limb(
  b: Batch,
  a: Vec,
  c: Vec,
  r: number,
  s: number,
  n: number,
  color: number,
  horizontal = false,
) {
  const dir = new T.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
  // A continuous trunk uses horizontal rings. Tilting each ring independently
  // at a bend would open a wedge of daylight between two pieces of bark.
  if (horizontal) dir.set(0, 1, 0);
  const u = new T.Vector3(dir.z, 0, -dir.x);
  if (u.lengthSq() < 0.000001) u.set(1, 0, 0);
  u.normalize();
  const v = new T.Vector3().crossVectors(dir, u);
  function point(center: Vec, radius: number, i: number): Vec {
    const angle = (i * 2 * Math.PI) / n,
      x = Math.cos(angle) * radius,
      y = Math.sin(angle) * radius;
    return [
      center[0] + u.x * x + v.x * y,
      center[1] + u.y * x + v.y * y,
      center[2] + u.z * x + v.z * y,
    ];
  }
  for (let i = 0; i < n; i++)
    b.quad(point(a, r, i), point(a, r, i + 1), point(c, s, i + 1), point(c, s, i), color);
}

export function tree(
  b: Batch,
  leaves: Leaves,
  x: number,
  z: number,
  id: number,
  size: number,
  willow = false,
  low = false,
  lean = 0,
) {
  let seed = id * 415;
  const rand = () => sample(++seed);
  b.surface = Bark;
  const base = willow ? 0x524634 : 0x635443;
  const green = willow
    ? 0x819a4d
    : [0x507433, 0x416c31, 0x69934f, 0x43643a, 0x5e853c][Math.abs(id % 5)]!;
  const q = (dx: number, y: number, dz: number): Vec => [x + size * dx, y * size, z + size * dz];
  const trunk = [
    q(0, -0.08, 0),
    q(0.026, 0.45, 0.01),
    q(-0.06 + lean * 0.2, 1.69, 0.09),
    q(0.18 + lean * 0.42, 2.8, 0.29),
    q(0.18 + lean * 0.59, 3.98, 0.11),
    q(0.31 + lean * 0.7, 5.355, 0.28),
  ];
  const radii = [0.34, 0.223, 0.198, 0.17, 0.125, 0.056];
  for (let i = 1; i < trunk.length; i++)
    limb(
      b,
      trunk[i - 1]!,
      trunk[i]!,
      radii[i - 1]! * size,
      radii[i]! * size,
      low ? 6 : 9,
      base,
      true,
    );
  const branches = low ? 9 : willow ? 12 : 13;
  for (let i = 0; i < branches; i++) {
    let a = i * 2.39996 + 0.6 * rand() + id;
    if (lean > 0 && Math.cos(a) < -0.08) a = Math.PI - a;
    const u = 1.96 + rand() * 1.13,
      v = 1.46 + rand() * 1.18;
    const j = Math.min(4, 2 + Math.floor(i / (low ? 3 : 4)));
    const root = trunk[j]!;
    const step = (o: Vec, len: number, y: number, angle: number): Vec => [
      o[0] + Math.cos(angle) * len * size,
      o[1] + y * size,
      o[2] + Math.sin(angle) * len * size,
    ];
    const mid = step(root, u * 0.424, v * 0.55, a - 0.34),
      tip = step(mid, u * 0.576, v * 0.51, a + 0.21);
    limb(b, root, mid, 0.11 * size, 0.064 * size, 5, base);
    limb(b, mid, tip, 0.069 * size, 0.032 * size, 5, base);
    const count = low ? 2 : 6;
    for (let k = 0; k < count; k++) {
      const dir = a + 0.98 * (k % 2 ? 1 : -1) * (0.4 + rand());
      const twig = step(tip, 0.48 + rand() * 0.786, rand() * 0.93 - (willow ? 0.54 : 0.12), dir);
      limb(b, tip, twig, 0.038 * size, 0.014 * size, 4, base);
      const tint = tone(green, 0.69 + 0.57 * rand() + i * 0.017);
      const scale = size * (low ? 1.49 : 0.928);
      for (let j = 0; j < (low ? 2 : 5); j++) {
        const yaw = dir + j * 1.523 + rand() * 0.46;
        leaves.spray(
          twig,
          yaw,
          0.12 + rand() * 1.37,
          (1.99 + rand() * 0.94) * scale,
          (1.29 + rand() * 0.68) * scale,
          tint,
        );
      }
      if (willow) {
        const height = Math.max(0.42, Math.min(twig[1] - 1.41, (1.02 + 2.23 * rand()) * size));
        for (let j = 0; j < 2; j++)
          leaves.spray(
            twig,
            dir + j * 1.4,
            Math.PI - 0.29 * rand(),
            1.09 * scale,
            height,
            tone(tint, 1.19),
            true,
          );
      }
    }
  }
}
export function shrub(leaves: Leaves, p: Vec, size: number, id: number, color = 0x6d8b38) {
  for (let i = 0; i < 9; i++) {
    const k = sample(id * 19 + i);
    leaves.spray(
      p,
      i * 2.3999 + id,
      0.24 + k * 1.05,
      (0.75 + k * 0.59) * size,
      (0.57 + sample(id + i) * 0.57) * size,
      tone(color, 0.63 + k * 0.77),
    );
  }
}
