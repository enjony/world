import * as T from "three";
import type { Campus } from "./campus";
import { terrainHeight } from "./relief";

type Point = [x: number, y: number, z: number];

// One indexed mesh per court. Radial stone joints, curved seat inlays and
// stair treads follow the survey axes without a separate draw for each tile.
export class Paving {
  private vertices: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private tint = new T.Color();

  quad(a: Point, b: Point, c: Point, d: Point, color: string) {
    const i = this.vertices.length / 3;
    this.vertices.push(...a, ...b, ...c, ...d);
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    const { r, g, b: blue } = this.tint.set(color);
    for (let k = 0; k < 4; k++) this.colors.push(r, g, blue);
  }

  slab(x0: number, x1: number, z0: number, z1: number, y: number, color: string) {
    this.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], color);
  }

  ring(
    x: number,
    z: number,
    inner: number,
    outer: number,
    y: number,
    color: string,
    start = 0,
    end = 2 * Math.PI,
    edge = y,
  ) {
    const n = Math.max(1, Math.ceil((end - start) * Math.max(10, Math.ceil(outer / 5) * 5)));
    const point = (a: number, r: number, h: number): Point => [
      x + r * Math.sin(a),
      h,
      z + r * Math.cos(a),
    ];
    for (let i = 0; i < n; i++) {
      const a = start + ((end - start) * i) / n;
      const b = start + ((end - start) * (i + 1)) / n;
      this.quad(
        point(a, inner, y),
        point(a, outer, edge),
        point(b, outer, edge),
        point(b, inner, y),
        color,
      );
    }
  }

  finish(c: Campus) {
    // Follow the road at each stone corner, even on a cross slope. Seats,
    // podiums and other level structures instead carry their own datum.
    if (c.base === undefined) {
      for (let i = 0; i < this.vertices.length; i += 3) {
        const at = c.project(this.vertices[i]!, this.vertices[i + 2]!);
        this.vertices[i + 1] = this.vertices[i + 1]! + terrainHeight(at.x, at.z);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(this.vertices, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(
      geometry,
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
    mesh.position.set(c.ox, c.base ?? 0, c.oz);
    mesh.rotation.y = c.axis;
    mesh.receiveShadow = true;
    mesh.userData.ground = true;
    c.scene.add(mesh);
  }
}
