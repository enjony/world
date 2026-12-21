import * as T from "three";
export type Point = [number, number, number];
export type Surfaces = Record<
  "red" | "glass" | "black" | "carbon" | "metal" | "white" | "rear" | "brake",
  Panels
>;

// Assemble a single indexed mesh per finish for both phone and desktop.
export class Panels {
  private positions: number[] = [];
  private indices: number[] = [];

  grid(rows: Point[][], reverse = false) {
    const start = this.positions.length / 3;
    const width = rows[0]!.length;
    for (const row of rows) for (const p of row) this.positions.push(...p);
    for (let j = 1; j < rows.length; j++)
      for (let i = 1; i < width; i++) {
        const a = start + (j - 1) * width + i - 1,
          b = a + width;
        if (reverse) this.indices.push(a, a + 1, b, b, a + 1, b + 1);
        else this.indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
  }

  // Project the outline along the dominant normal for concave trim pieces.
  face(path: Point[]) {
    const v = path.map((p) => new T.Vector3(...p));
    const normal = new T.Vector3();
    for (let i = 0; i < v.length; i++)
      normal.add(new T.Vector3().crossVectors(v[i]!, v[(i + 1) % v.length]!));
    const axis = normal.toArray().map(Math.abs);
    const drop = axis.indexOf(Math.max(...axis));
    const contour = path.map((p) => new T.Vector2(p[(drop + 1) % 3]!, p[(drop + 2) % 3]!));
    const start = this.positions.length / 3;
    for (const p of path) this.positions.push(...p);
    for (const tri of T.ShapeUtils.triangulateShape(contour, []))
      for (const i of tri) this.indices.push(start + i);
  }

  solid(path: Point[], offset: Point) {
    const far = path.map(([x, y, z]): Point => [x + offset[0], y + offset[1], z + offset[2]]);
    this.face(path);
    this.face(far);
    for (let i = 0; i < path.length; i++) {
      const j = (i + 1) % path.length;
      this.grid([
        [path[i]!, path[j]!],
        [far[i]!, far[j]!],
      ]);
    }
  }

  finish(group: T.Group, name: string, mat: T.Material) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    mat.side = T.DoubleSide;
    const mesh = new T.Mesh(geometry, mat);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = !("isMeshBasicMaterial" in mat);
    group.add(mesh);
    return mesh;
  }
}
