// The southern street in aerial panorama 0 continues past the playable
// perimeter. Its arcade and the terraced houses give scale to the view
// looking out of the gate. The campus chart stops at the ring road.
import * as T from "three";
import { housing, lowlands, onExit, type OutlyingTree } from "./sepang";
import { ring } from "./districts";
import {
  Finish as F,
  Model,
  type Kit,
  type Paint,
  concrete,
  edge,
  frames,
  ivory,
  pane,
} from "./kit";
import { land } from "./landform";
import { along, distance, local, offset, pose, random, rise } from "./survey";

const ribbon = pose(8, 186.3, -0.108);
const tile = [0xb3664c, 0x9f5a45, 0x98523b, 0xb27a61, 0x96533e];
const shop: Paint = 0xc2baa7;

// Every fourth bay has a translucent roof panel above a strip of
// covered pavement. Step the second wing up the grade towards the field.
function shops(m: Model, bays: number, y: number) {
  const w = bays * 5.12;
  m.box(0, y + 3.85, 11, w + 0.12, 7.71, 19.2, shop);
  m.box(0, y + 7.82, 15, w + 1.02, 0.38, 30.7, 0x776f72, F.Steel);
  m.box(0, y + 7.6, -0.2, w + 1.12, 0.37, 0.44, ivory);
  m.box(0, y + 3.94, 0.77, w + 0.97, 0.34, 5.2, edge);
  m.box(0, y + 3.92, -1.75, w + 0.97, 0.44, 0.21, ivory);
  m.box(0, y + 1.73, 1.32, w + 0.1, 3.15, 0.17, frames, F.Glass);
  m.box(0, y + 5.82, 1.28, w + 0.1, 2.68, 0.28, pane, F.Glass);
  m.box(0, y + 0.12, -7.2, w, 0.13, 6.6, 0x666369, F.Slate);
  for (let i = 0; i <= bays; i++) {
    const x = 5.12 * i - w / 2;
    m.box(x, y + 3.84, 1.15, 0.36, 7.61, 0.53, ivory, F.Granite);
    m.box(x, y + 1.95, -1.43, 0.33, 3.82, 0.34, palePost, F.Granite);
    if (i % 4 === 2) m.box(x, y + 8.062, 18.1, 5.97, 0.11, 23.1, 0x8fbeb7, F.Steel);
    if (i === bays) continue;
    m.box(x + 2.56, y + 0.208, -5.18, 0.1, 0.08, 1.97, ivory, F.Granite);
    m.box(
      x + 2.56,
      y + 3.31,
      0.986,
      4.69,
      0.67,
      0.23,
      i % 3 === 0 ? 0x475960 : i % 3 === 1 ? 0x705048 : 0x636360,
      F.Steel,
    );
    if (i % 2 !== 1) m.box(x + 2.56, y + 3.71, -0.31, 2.13, 0.064, 0.16, 0xfff8e5, F.Light);
  }
}
function arcade(m: Model) {
  const terrace = offset(ribbon, 0, -10);
  m.frame(offset(terrace, 64, 0));
  m.box(1, -rise + 0.016, 0, 145, 0.09, 32.8, concrete, F.Granite);
  shops(m, 24, -rise);
  const wing = offset(terrace, 132, 1.4, -0.049);
  for (const [first, bays, y] of [
    [0, 4, -2.05],
    [4, 4, -0.16],
    [8, 16, 0],
  ] as const) {
    m.frame(offset(wing, 5.12 * (first + bays * 0.5), 0));
    m.box(0, y - 1.05, 6.3, 5.12 * bays, 2.23, 36, concrete, F.Granite);
    shops(m, bays, y);
  }
  // The access road bends towards the taller block by the roundabout.
  const stop = local(wing, 122.88, -7.2),
    turn = local(pose(307, 246, -0.146), -37, -25.6);
  m.frame(along(stop, turn));
  m.box(0, 0.11, 0, distance(stop, turn) + 2, 0.16, 6.6, 0x666369, F.Slate);
  const rand = random(3775);
  for (let j = 0; j < 3; j++) {
    m.frame(offset(ribbon, -74, 46 + j * 22));
    for (let i = 0; i < 5; i++) {
      const x = 50 * i + rand() * 2;
      const centre = local(ribbon, x - 74, 46 + j * 22);
      const floor = land(centre.x, centre.z);
      m.box(x, floor + 3.18, 0, 43.93, 7.26, 12.87, 0xdabca1);
      m.box(x, floor + 5.28, -6.57, 43.35, 1.73, 0.31, 0x4a5453, F.Glass);
      for (let b = 0; b < 7; b++) {
        const cx = x + 6.3 * (b - 3);
        m.box(cx + 3.01, floor + 4.09, -6.62, 0.66, 5.69, 0.57, 0xe5daca);
        const colour = tile[Math.floor(rand() * tile.length)]!;
        for (const end of [-1, 1])
          m.box(cx, floor + 7.84, end * 3.41, 6.314, 0.29, 7.49, colour, F.Tile, 0, end * 0.343);
      }
    }
  }
}
const palePost = 0xeadccc;

// Simple clustered crowns and a variably broken treeline behind the
// terraces. Reuse the trees' low mesh, texture, wind, light and fog.
export function surroundings(
  parts: Kit,
  material: T.Material,
  plants: { rain: T.BufferGeometry; shader: T.ShaderMaterial },
  small: boolean,
) {
  const m = new Model();
  arcade(m);
  const woods = housing(m, small);
  const { root } = m.build(parts, material);
  root.add(lowlands(plants.shader.uniforms, small));
  const rand = random(6325);
  const q = new T.Quaternion(),
    matrix = new T.Matrix4(),
    up = new T.Vector3(0, 1, 0);
  function grove(points: OutlyingTree[]) {
    if (!points.length) return;
    const mesh = new T.InstancedMesh(plants.rain, plants.shader, points.length);
    const c = new T.Color(),
      scale = new T.Vector3(),
      base = new T.Vector3();
    mesh.name = "Perimeter trees";
    for (const [i, { p, w, h, y }] of points.entries()) {
      q.setFromAxisAngle(up, rand() * Math.PI * 2);
      base.set(p.x, (y ?? land(p.x, p.z)) - 0.3, p.z);
      scale.set(w, h, w);
      matrix.compose(base, q, scale);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, c.setRGB(0.68 + rand() * 0.35, 1, 1));
    }
    mesh.computeBoundingSphere();
    root.add(mesh);
  }
  const street = [];
  for (let j = -17; j <= 17; j++) {
    if (j === 1 || j === 0 || j === -1 || j === -3) continue;
    street.push({
      p: local(ribbon, 5.86 * j + rand() * 2, -25.76 + rand() * 1.43),
      w: 2.35 + rand() * 1.35,
      h: 5.12 + rand() * 2.23,
    });
  }
  grove(street);
  for (const side of ring) {
    const group = [];
    let next = 0;
    for (let i = 1; i < side.length; i++) {
      const a = side[i - 1]!,
        b = side[i]!,
        d = distance(a, b);
      const f = along(a, b);
      while (next < d) {
        const near = local(f, next - d / 2, 27 + rand() * 27);
        const terrace = near.z > 110 && near.x > -128 && near.x < 354;
        const block = near.x > -278 && near.x < -193 && near.z > 108;
        if (!terrace && !block && !onExit(near))
          group.push({ p: near, w: 5.8 + rand() * 4.24, h: 7.6 + rand() * 7.42 });
        next += (small ? 13 : 9.4) + rand() * 4;
      }
      next -= d;
    }
    grove(group);
  }
  for (const group of woods) grove(group);
  root.name = "Beyond the campus boundary";
  return { root };
}
