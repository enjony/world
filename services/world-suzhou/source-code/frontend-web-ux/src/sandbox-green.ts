import * as T from "three";
import { Bark } from "./finishes";
import { Leaves } from "./foliage";
import { sample, type Vec } from "./geography";
import { Batch, tone } from "./mesh";
import { Work } from "./workshop";

const palette = [0x467660, 0x6b924d, 0x779544, 0x47704c, 0x96a64b, 0x54864c];

// The museum builder emits bark in the same batch as the architecture.
// Route those limbs into the vegetation layer so the tree switch hides whole trees.
export class Section extends Work {
  readonly trunks = new Batch();
  override tri(...args: Parameters<Work["tri"]>) {
    if (this.surface === Bark) this.trunks.tri(...args);
    else super.tri(...args);
  }
  override quad(...args: Parameters<Work["quad"]>) {
    if (this.surface === Bark) this.trunks.quad(...args);
    else super.quad(...args);
  }
}

export function crownGeometry() {
  const g = new T.IcosahedronGeometry(1);
  const p = g.getAttribute("position");
  const tint: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const v = 0.8 + 0.27 * p.getY(i) + sample(Math.floor(i / 3)) * 0.14;
    tint.push(v, v, v * 0.96);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  return g;
}

// Solid, faceted crowns keep their volume when viewed directly from above.
// Reuse a single 20-triangle shell for broadleaf clusters, willows and shrubs.
export class Crowns extends Leaves {
  private clusters: [number, number, number, number, number, number, number][] = [];
  private previous?: Vec;
  private trailing = false;

  // A spray fan from the walking scene is one cluster here. The individual
  // blades in a fan share a twig and would vanish edge-on at high elevation.
  override spray(
    p: Vec,
    _yaw: number,
    _pitch: number,
    w: number,
    h: number,
    color: number,
    willow = false,
  ) {
    if (p === this.previous && this.trailing === willow) return;
    this.previous = p;
    this.trailing = willow;
    this.clusters.push([
      p[0],
      p[1] + h * (willow ? -0.37 : 0.28),
      p[2],
      w * 0.46,
      h * 0.58,
      w * 0.44,
      color,
    ]);
  }

  tree(
    trunks: Batch,
    x: number,
    z: number,
    id: number,
    size: number,
    willow = false,
    lean = 0,
    distant = false,
  ) {
    const s = size;
    const green = willow ? 0x94b754 : palette[Math.floor(sample(id * 7) * palette.length)]!;
    trunks.pole(x, 0, z, 0.236 * s, 4.8 * s, 0x634834, 5, 0.077 * s);
    const top = 4.95 + sample(id + 6);
    this.clusters.push([x + lean * s, top * s, z, 2.87 * s, 2.67 * s, 2.64 * s, green]);
    const n = distant ? 2 : willow ? 8 : 5;
    for (let k = 0; k < n; k++) {
      const a = id + k * 2.39996;
      const r = (1.49 + 0.65 * sample(id + k)) * s;
      const u = x + lean * s + Math.cos(a) * r,
        v = z + Math.sin(a) * r;
      const y = (top - (willow ? 1.34 : 0.88) + sample(id * 5 + k) - 0.51) * s;
      const w = (willow ? 1.29 : 1.97) * s;
      this.clusters.push([
        u,
        y,
        v,
        w,
        (willow ? 2.71 : 1.82) * s,
        w * 0.921,
        tone(green, 0.67 + sample(id * 3 + k) * 0.45),
      ]);
    }
  }

  bush(x: number, z: number, size: number, shade: number) {
    this.clusters.push([x, 0.39 * size, z, size, 0.86 * size, size * 0.79, shade]);
  }

  mesh(geometry: T.BufferGeometry, material: T.Material) {
    const mesh = new T.InstancedMesh(geometry, material, this.clusters.length);
    const matrix = new T.Matrix4(),
      scale = new T.Vector3(),
      color = new T.Color();
    this.clusters.forEach(([x, y, z, rx, ry, rz, tint], i) => {
      matrix
        .makeRotationY(i * 2.39996)
        .scale(scale.set(rx, ry, rz))
        .setPosition(x, y, z);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.setHex(tint));
    });
    mesh.name = "树冠与灌木";
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    return mesh;
  }
}
