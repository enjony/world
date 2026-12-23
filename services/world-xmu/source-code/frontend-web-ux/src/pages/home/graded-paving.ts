import * as T from "three";
import { pathFinish } from "./path-finish";
import { noise } from "./noise";
import type { Campus } from "./campus";
import { grid, terrainHeight } from "./relief";

type Point = { x: number; z: number; edges: number };
type Polygon = Point[];

// The heightfield has vertical, horizontal and NE–SW edges. Slice a footprint
// along all three families, so even a long, oblique stripe follows exactly
// the same terrain triangles as a pedestrian. Only split at crossed lines.
function split(points: Polygon, axis: (p: Point) => number, origin: number): Polygon[] {
  const values = points.map(axis);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const result: Polygon[] = [];
  const start = origin + (Math.floor((min - origin) / grid.step) + 1) * grid.step;
  for (let plane = start; plane < max - 1e-7; plane += grid.step) {
    const left: Polygon = [],
      right: Polygon = [];
    let a = points.at(-1)!;
    for (const b of points) {
      const u = axis(a) - plane,
        v = axis(b) - plane;
      if (u * v < 0) {
        const t = u / (u - v);
        const crossing = {
          edges: a.edges & b.edges,
          x: a.x + t * (b.x - a.x),
          z: a.z + t * (b.z - a.z),
        };
        left.push(crossing);
        right.push(crossing);
      }
      if (v <= 0) left.push(b);
      if (v >= 0) right.push(b);
      a = b;
    }
    if (left.length >= 3) result.push(left);
    points = right;
  }
  if (points.length >= 3) result.push(points);
  return result;
}

const alongX = (p: Point) => p.x;
const alongZ = (p: Point) => p.z;
const diagonal = (p: Point) => p.x + p.z;

// Share one material across the batches and use the same fine grain as the
// adjacent ground. World coordinates keep the texture continuous at joints.
const finish = new T.MeshLambertMaterial({ vertexColors: true });
finish.onBeforeCompile = (shader) => {
  shader.uniforms.grain = { value: noise };
  shader.vertexShader =
    "varying vec2 pavingUV;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n pavingUV=position.xz;",
    );
  shader.fragmentShader =
    "varying vec2 pavingUV; uniform sampler2D grain;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
      #include <color_fragment>
      diffuseColor.rgb*=.82+.2*texture2D(grain,pavingUV*.12).r+.12*texture2D(grain,pavingUV*.011).r;
    `,
    );
};

export class GradedPaving {
  private vertices: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private color = new T.Color();
  private course?: number[];

  // Tag just the new vertices, after slicing the quad at every change of
  // gradient. Other shapes sharing this draw retain their own stonework.
  private survey(
    from: number,
    x: number,
    z: number,
    yaw: number,
    width: number,
    offset: number,
    style: number,
  ) {
    const data = (this.course ??= new Array((from / 3) * 4).fill(0));
    while (data.length < (from / 3) * 4) data.push(0, 0, 0, 0);
    const co = Math.cos(yaw),
      si = Math.sin(yaw);
    for (let i = from; i < this.vertices.length; i += 3) {
      const dx = this.vertices[i]! - x,
        dz = this.vertices[i + 2]! - z;
      data.push(offset + dx * co - dz * si, dx * si + dz * co, width / 2, style);
    }
  }
  strip(
    corners: [number, number][],
    x: number,
    z: number,
    yaw: number,
    width: number,
    offset: number,
    style: 1 | 2 | 3,
  ) {
    const first = this.vertices.length;
    this.quad(
      corners,
      style === 1 ? 0.019 : 0.0035,
      0,
      style === 1 ? "#b9afa0" : style === 2 ? "#53595e" : "#66696a",
    );
    this.survey(first, x, z, yaw, width, offset, style);
    if (this.c.high && style === 1) (this.c.scene.userData.pavedAreas ??= []).push(corners);
  }

  constructor(private c: Campus) {}

  // Keep the original flat schedule for the independent Blender export.
  box(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    color: string,
    stone = false,
  ) {
    const c = this.c;
    if (c.scene.userData.recordLot) {
      c.box(x, y, z, width, height, depth, color);
      return;
    }
    const top = y + height / 2;
    // A bit for each outer edge survives clipping only on that boundary.
    const point = (i: number, j: number, edges: number) => ({
      ...c.project(x + (i * width) / 2, z + (j * depth) / 2),
      edges,
    });
    const ring = [point(-1, -1, 9), point(-1, 1, 3), point(1, 1, 6), point(1, -1, 12)];
    // Clip the desktop grass to the actual paving. Paint and thin curbs
    // already lie inside the mask, so avoid widening it at those seams.
    if (c.high && width > 0.8 && depth > 0.8) {
      const areas = (c.scene.userData.pavedAreas ??= []);
      areas.push(ring.map(({ x, z }) => [x, z]));
    }
    const first = this.vertices.length;
    this.draw(ring, top, height, color);
    if (stone) {
      const mid = c.project(x, z);
      this.survey(first, mid.x, mid.z, c.axis + Math.PI / 2, width, depth / 2, 1);
    }
  }

  // Mitred paths share their corner positions, so a bend leaves no wedge of
  // grass. Accept world-space corners in the same winding as a box above.
  quad(corners: [number, number][], top: number, height: number, color: string) {
    const ring = corners.map(([x, z], i) => ({ x, z, edges: (1 << i) | (1 << (i + 3) % 4) }));
    this.draw(ring, top, height, color);
  }

  // Triangulate a concave site before clipping. A single plane cut through
  // its neck can otherwise join two disconnected strips of lawn.
  polygon(
    points: [number, number][],
    top: number,
    color: string,
    tint?: (x: number, z: number) => number,
  ) {
    const start = this.vertices.length;
    const path = points.map(([x, z]) => new T.Vector2(x, z));
    for (const face of T.ShapeUtils.triangulateShape(path, [])) {
      const ring = face.map((i) => ({ x: path[i]!.x, z: path[i]!.y, edges: 0 })).reverse();
      this.draw(ring, top, 0, color);
    }
    if (tint)
      for (let i = start; i < this.vertices.length; i += 3) {
        const factor = tint(this.vertices[i]!, this.vertices[i + 2]!);
        for (let k = i; k < i + 3; k++)
          this.colors[k] = Math.min(255, Math.round(this.colors[k]! * factor));
      }
  }

  private draw(ring: Polygon, top: number, height: number, color: string) {
    this.color.set(color).multiplyScalar(255);
    for (const strip of split(ring, alongX, grid.x)) {
      for (const cell of split(strip, alongZ, grid.z)) {
        for (const face of split(cell, diagonal, grid.x + grid.z)) {
          // A crossing next to a grid corner may collapse in the GPU buffer.
          // Join its boundary flags without changing neighboring polygons.
          for (let j = face.length - 1; j >= 0 && face.length >= 3; j--) {
            const next = (j + 1) % face.length;
            const a = face[j]!,
              b = face[next]!;
            if (Math.fround(a.x) === Math.fround(b.x) && Math.fround(a.z) === Math.fround(b.z)) {
              face[next] = { ...b, edges: a.edges | b.edges };
              face.splice(j, 1);
            }
          }
          if (face.length < 3) continue;
          const i = this.vertices.length / 3;
          for (const p of face) this.vertex(p, top);
          for (let j = 2; j < face.length; j++) this.indices.push(i, i + j - 1, i + j);
          if (height < 0.03) continue;
          // Downstand only at exposed edges, never along a terrain seam.
          let a = face.at(-1)!;
          for (const b of face) {
            if (a.edges & b.edges) {
              const k = this.vertices.length / 3;
              this.vertex(a, top);
              this.vertex(a, -0.06);
              this.vertex(b, top);
              this.vertex(b, -0.06);
              this.indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
            }
            a = b;
          }
        }
      }
    }
  }

  private vertex(p: Point, offset: number) {
    this.vertices.push(p.x, terrainHeight(p.x, p.z) + offset, p.z);
    this.colors.push(Math.round(this.color.r), Math.round(this.color.g), Math.round(this.color.b));
  }

  finish() {
    if (!this.vertices.length) return;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(this.vertices, 3));
    geometry.setAttribute("color", new T.Uint8BufferAttribute(this.colors, 3, true));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    if (this.course) {
      while (this.course.length < (this.vertices.length / 3) * 4) this.course.push(0, 0, 0, 0);
      geometry.setAttribute("survey", new T.Float32BufferAttribute(this.course, 4));
    }
    const mesh = new T.Mesh(geometry, this.course ? pathFinish : finish);
    mesh.receiveShadow = mesh.userData.ground = true;
    this.c.scene.add(mesh);
  }
}

// A level building shell needs a plinth out to its downhill edge, including
// between corners. Keep the floor and all openings at their registered level.
export function footing(c: Campus, w: number, d: number, floor: number, depth = 0) {
  if (c.scene.userData.recordLot) return;
  let low = floor;
  for (const sign of [-1, 1]) {
    const sample = (u: number, v: number) => {
      const p = c.project(u, v);
      low = Math.min(low, terrainHeight(p.x, p.z));
    };
    const nx = Math.ceil(w),
      nz = Math.ceil(d);
    for (let i = 0; i <= nx; i++) sample((i / nx - 0.5) * w, (sign * d) / 2);
    for (let j = 1; j < nz; j++) sample((sign * w) / 2, (j / nz - 0.5) * d);
  }
  if (floor - low <= depth) return;
  const { lot, base } = c;
  const bottom = low - 0.45,
    top = floor - depth + 0.045;
  c.lot = "";
  c.base = (top + bottom) / 2;
  c.box(0, 0, 0, w + 0.06, top - bottom, d + 0.06, "#9e9486");
  c.lot = lot;
  c.base = base;
}
