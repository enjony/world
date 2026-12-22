import * as T from "three";
import { transform, type Vec, type Point } from "./geography";
const palette = new Map<number, T.Color>();
function pigment(tint: number) {
  let c = palette.get(tint);
  if (!c) {
    c = new T.Color(tint);
    palette.set(tint, c);
  }
  return c;
}
export function tone(tint: number, value: number) {
  return pigment(tint).clone().multiplyScalar(value).getHex();
}
export class Batch {
  // A single material handles metre-scale finishes. The scalar selects a surface,
  // never a screen-space pattern. Positions are already in the local world frame.
  surface = 0;
  private finishes: number[] = [];
  private pos: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private vertex(p: Vec, tint: number) {
    this.pos.push(...p);
    this.finishes.push(this.surface);
    const c = pigment(tint);
    this.colors.push(c.r, c.g, c.b);
  }
  tri(a: Vec, b: Vec, c: Vec, tint: number) {
    const i = this.pos.length / 3;
    this.vertex(a, tint);
    this.vertex(b, tint);
    this.vertex(c, tint);
    this.indices.push(i, i + 1, i + 2);
  }
  quad(a: Vec, b: Vec, c: Vec, d: Vec, tint: number, bottom = tint) {
    const i = this.pos.length / 3;
    this.vertex(a, bottom);
    this.vertex(b, bottom);
    this.vertex(c, tint);
    this.vertex(d, tint);
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  // The long axis is local X. Positive Z is the front of a shop.
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, angle = 0) {
    const si = Math.sin(angle),
      co = Math.cos(angle),
      u = w * 0.5,
      v = d * 0.5;
    const p = (a: number, b: number, c: number): Vec => [
      x + co * a - si * c,
      y + b,
      z + si * a + co * c,
    ];
    const a = p(-u, -h / 2, v),
      b = p(u, -h / 2, v),
      c = p(u, h / 2, v),
      e = p(-u, h / 2, v),
      f = p(-u, -h / 2, -v),
      g = p(u, -h / 2, -v),
      j = p(u, h / 2, -v),
      k = p(-u, h / 2, -v);
    this.quad(a, b, c, e, color);
    this.quad(g, f, k, j, color);
    this.quad(f, a, e, k, color);
    this.quad(b, g, j, c, color);
    this.quad(e, c, j, k, color);
    this.quad(f, g, b, a, color);
  }
  beam(a: Vec, b: Vec, w: number, h: number, tint: number) {
    const dir = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const u = new T.Vector3(-dir.z, 0, dir.x);
    if (u.lengthSq() < 1e-7) u.set(1, 0, 0);
    u.normalize();
    const v = new T.Vector3().crossVectors(u, dir).multiplyScalar(0.5 * h);
    u.multiplyScalar(0.5 * w);
    const p = (q: Vec, i: number, j: number): Vec => [
      q[0] + i * u.x + j * v.x,
      q[1] + i * u.y + j * v.y,
      q[2] + i * u.z + j * v.z,
    ];
    const start = [p(a, -1, -1), p(a, 1, -1), p(a, 1, 1), p(a, -1, 1)];
    const end = [p(b, -1, -1), p(b, 1, -1), p(b, 1, 1), p(b, -1, 1)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(start[i]!, end[i]!, end[j]!, start[j]!, tint);
    }
    this.quad(start[0]!, start[1]!, start[2]!, start[3]!, tint);
    this.quad(end[3]!, end[2]!, end[1]!, end[0]!, tint);
  }
  pole(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    color: number,
    sides = 10,
    top = r,
    angle = 0,
  ) {
    for (let i = 0; i < sides; i++) {
      const p = (j: number, u: number, k: number): Vec => [
        x + Math.cos(angle + (2 * Math.PI * j) / sides) * u,
        y + k,
        z + Math.sin(angle + (2 * Math.PI * j) / sides) * u,
      ];
      this.quad(p(i + 1, r, 0), p(i, r, 0), p(i, top, h), p(i + 1, top, h), color);
      if (top) this.tri([x, y + h, z], p(i + 1, top, h), p(i, top, h), color);
    }
  }
  patch(ring: Point[], holes: Point[][], y: number, color: number) {
    const open = (path: Point[]) =>
      path.length > 2 && distance(path[0]!, path.at(-1)!) < 1e-6 ? path.slice(0, -1) : path;
    ring = open(ring);
    holes = holes.map(open);
    const vec = (path: Point[]) => path.map(([x, z]) => new T.Vector2(x, z));
    const vertices = [...ring, ...holes.flat()].map(([x, z]): Vec => [x, y, z]);
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(vec(ring), holes.map(vec)))
      this.tri(vertices[c!]!, vertices[b!]!, vertices[a!]!, color);
  }
  get count() {
    return this.indices.length / 3;
  }
  finish(name: string, material?: T.Material) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute("finish", new T.Uint8BufferAttribute(this.finishes, 1));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new T.Mesh(
      geo,
      material ?? new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}
export function frame(b: Batch, x: number, z: number, a: number) {
  const at = (u: number, y: number, v: number): Vec => {
    const [e, s] = transform(x, z, a, u, v);
    return [e, y, s];
  };
  const box = (
    u: number,
    y: number,
    v: number,
    w: number,
    h: number,
    d: number,
    c: number,
    rot = 0,
  ) => {
    const [e, , s] = at(u, y, v);
    b.box(e, y, s, w, h, d, c, a + rot);
  };
  return { at, box };
}
export const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
