import * as T from "three";

export type XYZ = [number, number, number];
type Ring = [...XYZ, radius: number, width?: number];
const tau = Math.PI * 2;
const plumage = new T.MeshLambertMaterial({ vertexColors: true });
const foliage = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });

// Small details in each composition share one local vertex-coloured mesh. Keeping
// these coordinates near the origin also preserves the millimetre-sized eye rings.
export class Form {
  private points: number[] = [];
  private colors: number[] = [];
  private faces: number[] = [];
  private motion: number[] = [];
  constructor(private readonly high: boolean) {}

  get end() {
    return this.points.length / 3;
  }

  private vertex(p: T.Vector3, color: T.Color, light = 1) {
    this.points.push(p.x, p.y, p.z);
    this.colors.push(color.r * light, color.g * light, color.b * light);
  }

  // Form elliptical sections normal to the spine. A zero-radius end is a
  // single vertex, so bill, feather and leaf tips have no collapsed faces.
  sweep(color: string, path: Ring[], sides = this.high ? 10 : 7) {
    const tint = new T.Color(color);
    const axis = new T.Vector3(),
      u = new T.Vector3(),
      v = new T.Vector3(0, 0, 1);
    const p = new T.Vector3();
    for (let i = 0; i < path.length; i++) {
      const [x, y, z, r, w = r] = path[i]!;
      const a = path[Math.max(0, i - 1)]!,
        b = path[Math.min(i + 1, path.length - 1)]!;
      axis.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      if ((!i && Math.abs(axis.z) > 0.72) || Math.abs(axis.dot(v)) > 0.98) {
        if (Math.abs(axis.x) < 0.8) v.set(1, 0, 0);
        else v.set(0, 0, 1);
      }
      u.crossVectors(v, axis).normalize();
      v.crossVectors(axis, u);
      const index = this.end;
      for (let j = 0; j < (r ? sides : 1); j++) {
        const phase = (tau * j) / sides;
        p.set(x, y, z)
          .addScaledVector(u, r * Math.cos(phase))
          .addScaledVector(v, w * Math.sin(phase));
        this.vertex(p, tint);
      }
      if (!i) continue;
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides;
        if (!a[3]) this.faces.push(index - 1, index + k, index + j);
        else if (!r) this.faces.push(index - sides + j, index - sides + k, index);
        else
          this.faces.push(
            index - sides + j,
            index - sides + k,
            index + j,
            index - sides + k,
            index + k,
            index + j,
          );
      }
    }
  }

  oval(
    color: string,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    tilt = 0,
  ) {
    const rings: Ring[] = [];
    const count = this.high ? 8 : 5;
    for (let j = 0; j <= count; j++) {
      const a = (j * Math.PI) / count,
        d = -rx * Math.cos(a),
        k = j === 0 || j === count ? 0 : Math.sin(a);
      rings.push([x + d * Math.cos(tilt), y + d * Math.sin(tilt), z, ry * k, rz * k]);
    }
    this.sweep(color, rings);
  }

  twig(color: string, a: XYZ, b: XYZ, r: number, end = r * 0.68) {
    this.sweep(
      color,
      [
        [...a, r],
        [...b, end],
      ],
      this.high ? 7 : 5,
    );
  }

  leaf(color: string, a: XYZ, b: XYZ, width: number, roll = 0) {
    const base = new T.Vector3(...a),
      axis = new T.Vector3(...b).sub(base);
    const unit = axis.clone().normalize(),
      side = new T.Vector3();
    side.crossVectors(
      unit,
      Math.abs(unit.y) > 0.94 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0),
    );
    side.normalize().applyAxisAngle(unit, roll);
    const up = side.clone().cross(unit);
    const c = new T.Color(color),
      index = this.end;
    this.vertex(base, c, 0.72);
    for (const t of [0.28, 0.63]) {
      const mid = base
        .clone()
        .addScaledVector(axis, t)
        .addScaledVector(up, width * 0.31);
      for (const s of [-1, 0, 1]) {
        this.vertex(
          mid
            .clone()
            .addScaledVector(side, width * s * (t < 0.5 ? 0.91 : 1))
            .addScaledVector(up, s ? 0 : width * 0.24),
          c,
          s < 0 ? 0.75 : s ? 0.91 : 1,
        );
      }
    }
    this.vertex(base.add(axis), c, 1.06);
    for (let j = index + 1; j < index + 3; j++) {
      this.faces.push(
        index,
        j,
        j + 1,
        j,
        j + 3,
        j + 1,
        j + 1,
        j + 3,
        j + 4,
        j + 3,
        index + 7,
        j + 4,
      );
    }
  }

  // The one relative morph target moves both sides of a joint together.
  pose(from: number, transform: (p: T.Vector3) => void) {
    const p = new T.Vector3();
    for (let i = from * 3; i < this.points.length; i += 3) {
      p.fromArray(this.points, i);
      transform(p);
      this.motion[i] = p.x - this.points[i]!;
      this.motion[i + 1] = p.y - this.points[i + 1]!;
      this.motion[i + 2] = p.z - this.points[i + 2]!;
    }
  }

  mesh(name: string, at: XYZ, yaw = 0, animate?: (seconds: number) => number) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(this.points, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.faces);
    geometry.computeVertexNormals();
    if (animate) {
      geometry.morphTargetsRelative = true;
      geometry.morphAttributes.position = [
        new T.Float32BufferAttribute(
          this.points.map((_, i) => this.motion[i] ?? 0),
          3,
        ),
      ];
    }
    const mesh = new T.Mesh(geometry, animate ? plumage : foliage);
    mesh.name = name;
    mesh.position.set(...at);
    mesh.rotation.y = yaw;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (animate)
      mesh.onBeforeRender = () => {
        mesh.morphTargetInfluences![0] = animate(performance.now() * 0.001);
      };
    return mesh;
  }
}

// Stop drawing the sub-centimetre feathers and petal meshes beyond their
// visible range. The bright clusters keep a lightweight distant silhouette.
export function detailRange(near: T.Mesh, distance: number, far: T.Object3D = new T.Object3D()) {
  const lod = new T.LOD();
  lod.name = near.name;
  lod.position.copy(near.position);
  near.position.set(0, 0, 0);
  lod.addLevel(near, 0);
  lod.addLevel(far, distance, 0.11);
  return lod;
}
