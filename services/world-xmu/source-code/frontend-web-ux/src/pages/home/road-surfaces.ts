import * as T from "three";
import { inGateApproach } from "./gate-clearance";
import { type Outline } from "./geography";
import { crossesRoad, surfaceRoads } from "./paving";
import { grid } from "./relief";

// Main drives around Furong Lake and Shangxian, plus Daxue Road on the
// inland side of the coast. Side streets, promenades and stairs stay intact.
const drives = new Set([
  151338226, 152570675, 152570698, 152570699, 155906971, 167145465, 183328694,
]);

// Paint directly into the existing ground atlas in metres. This is called
// once before its first upload, only while assembling the full district.
export function roadFinish(scene: T.Scene, high: boolean) {
  if (typeof HTMLCanvasElement === "undefined") return;
  const px = high ? 1 : 0.5;
  const terrain = scene.children.find(
    (item) =>
      item instanceof T.Mesh &&
      item.userData.ground &&
      item.material instanceof T.MeshLambertMaterial &&
      item.material.userData.surface === "grass" &&
      item.material.map instanceof T.CanvasTexture &&
      item.material.map.image?.width === grid.cols * grid.step * px &&
      item.material.map.image?.height === grid.rows * grid.step * px,
  ) as T.Mesh<T.BufferGeometry, T.MeshLambertMaterial> | undefined;
  const texture = terrain?.material.map;
  if (!texture || !(texture.image instanceof HTMLCanvasElement)) return;
  const ctx = texture.image.getContext("2d")!;
  ctx.save();
  ctx.setTransform(px, 0, 0, px, -grid.x * px, -grid.z * px);
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  for (const [id, width, raised, line] of surfaceRoads) {
    if (!drives.has(id) || raised || width < 8) continue;
    let length = 0,
      start = 0;
    let piece: Path2D | undefined;
    function end() {
      if (piece && length - start >= 12) {
        function stroke(w: number, color: string) {
          ctx.lineWidth = w;
          ctx.strokeStyle = color;
          ctx.stroke(piece!);
        }
        // A dark gutter and an inset pale shoulder, both inside the
        // surveyed width. First cover the old low-contrast centre line.
        ctx.setLineDash([]);
        stroke(width - 0.46, "#414a50");
        stroke(width - 1.07, "#ebe8d9");
        stroke(width - (high ? 2.48 : 2.7), "#4f5966");
        ctx.lineDashOffset = start;
        ctx.setLineDash([3.5, 4.5]);
        stroke(high ? 0.69 : 0.84, "#f9cf76");
      }
      piece = undefined;
    }
    for (let k = 1; k < line.length; k++) {
      const [x, z] = line[k - 1]!,
        [u, v] = line[k]!;
      const dx = u - x,
        dz = v - z,
        d = Math.hypot(dx, dz);
      const steps = Math.ceil(d / 1.75);
      for (let j = 0; j < steps; j++) {
        const t = (j + 0.5) / steps;
        const a = x + t * dx,
          b = z + t * dz;
        if (
          crossesRoad(a, b, id, width / 2 + 0.95) ||
          inGateApproach({ x: a, z: b }, width / 2 + 11) ||
          Math.hypot(a + 283.3, b - 155) < 64 ||
          Math.hypot(a + 810.2, b + 106.2) < 17
        )
          end();
        else {
          if (!piece) {
            start = length;
            piece = new Path2D();
            piece.moveTo(x + (dx * j) / steps, z + (dz * j) / steps);
          }
          if (j === steps - 1) piece.lineTo(u, v);
          else piece.lineTo(x + (dx * (j + 1)) / steps, z + (dz * (j + 1)) / steps);
        }
        length += d / steps;
      }
    }
    end();
  }
  ctx.restore();
  texture.needsUpdate = true;
}

// Surveyed one-way carriageways of Huandao Road and Yanwu Bridge. The deck
// outline passed in here already includes the Baicheng headwall correction.
const viaduct = new Set([
  152446094, 152446096, 1551188283, 177861871, 1551188281, 1551188286, 1551188288, 127162288,
  177433002, 1551188289, 127162259, 1551188280,
]);

function asphalt() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  for (const edge of [0, 256]) {
    const base = ctx.createLinearGradient(edge, 0, edge + 256, 0);
    base.addColorStop(0, "#383f49");
    base.addColorStop(0.08, "#505864");
    base.addColorStop(0.25, "#46505e");
    base.addColorStop(0.5, "#545d69");
    base.addColorStop(0.75, "#46505e");
    base.addColorStop(0.92, "#505864");
    base.addColorStop(1, "#383f49");
    ctx.fillStyle = base;
    ctx.fillRect(edge, 0, 256, 256);
    ctx.fillStyle = "#f4bc57";
    ctx.fillRect(edge + 10, 0, 6, 256);
    ctx.fillStyle = "#f0efe2";
    ctx.fillRect(edge + 240, 0, 6, 256);
    if (!edge) ctx.fillRect(edge + 125, 54, 6, 105);
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// A single two-triangle strip per span, with shared mitred joints and
// continuous dash spacing along each carriageway. No collision or shadows
// are cast by this thin wearing surface.
export class CoastalAsphalt {
  private xyz: number[] = [];
  private uv: number[] = [];
  private triangles: number[] = [];
  add(id: number, width: number, line: Outline, deck: number) {
    if (!viaduct.has(id) || line.length < 2) return;
    const r = width * 0.5 - 0.31;
    const off = id === 1551188289 ? 0.5 : 0;
    const start = this.xyz.length / 3;
    let s = 0;
    const normals = line.slice(1).map(([x, z], i) => {
      const dx = x - line[i]![0],
        dz = z - line[i]![1];
      const length = Math.hypot(dx, dz);
      return { x: -dz / length, z: dx / length, length };
    });
    for (let k = 0; k < line.length; k++) {
      const [x, z] = line[k]!;
      const a = normals[Math.max(0, k - 1)]!,
        b = normals[Math.min(k, normals.length - 1)]!;
      const scale = r / (1 + a.x * b.x + a.z * b.z);
      if (k) s += a.length;
      for (const side of [-1, 1]) {
        this.xyz.push(x + (a.x + b.x) * scale * side, deck + 0.686, z + (a.z + b.z) * scale * side);
        this.uv.push(off + (side < 0 ? 0.003 : 0.497), s / 9);
      }
      if (!k) continue;
      const v = start + 2 * k;
      this.triangles.push(v - 2, v - 1, v, v, v - 1, v + 1);
    }
  }
  finish(scene: T.Scene) {
    if (!this.triangles.length) return;
    const g = new T.BufferGeometry();
    g.setIndex(this.triangles);
    g.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    const mesh = new T.Mesh(
      g,
      new T.MeshLambertMaterial({
        map: asphalt(),
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    mesh.receiveShadow = mesh.userData.ground = true;
    scene.add(mesh);
    return mesh;
  }
}
